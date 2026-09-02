<?php

declare(strict_types=1);

namespace Bga\Games\GachaponTrick\States;

use Bga\GameFramework\Actions\Types\IntParam;
use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\GameFramework\States\PossibleAction;
use Bga\GameFramework\VisibleSystemException;
use Bga\Games\GachaponTrick\components\Toys;
use Bga\Games\GachaponTrick\Game;

class BuyCards extends GameState
{
    protected readonly Toys $Toys;

    function __construct(
        protected Game $game,
    ) {
        parent::__construct(
            $game,
            id: 12,
            type: StateType::ACTIVE_PLAYER,
            description: clienttranslate('${actplayer} must buy a card from the trick'),
            descriptionMyTurn: clienttranslate('${you} must buy a card from the trick'),
        );

        $this->Toys = new Toys($this->game);
    }

    public function onEnteringState(int $activePlayerId, array $args)
    {
        if ($args["_no_notify"]) {
            $this->actFinish($activePlayerId, $args);
            return NextTrick::class;
        }
    }

    public function getArgs(int $activePlayerId): array
    {
        $playerCount = $this->game->getPlayerCount();

        $maxCards = $playerCount === 2 ? 4 : $playerCount;
        $mustBuy = $this->Toys->countCardsInLocation("board") === $maxCards;

        $buyableCards = $this->Toys->getBuyableCards($activePlayerId);
        $canDrawCard = !$mustBuy && $this->game->moneyCounter->get($activePlayerId) >= 500
            && $this->Toys->countCardsInLocation("deck") > 0;

        return [
            "mustBuy" => $mustBuy,
            "buyableCards" => $buyableCards,
            "canDrawCard" => $canDrawCard,
            "_no_notify" => !$buyableCards && !$canDrawCard,
        ];
    }

    #[PossibleAction]
    public function actBuyCard(
        int $activePlayerId,
        array $args,
        #[IntParam(min: 1, max: 49)] int $cardId,
    ): string {
        $buyableCards = $args["buyableCards"];
        $cardIds = array_column($buyableCards, "id");

        if (!in_array($cardId, $cardIds)) {
            throw new VisibleSystemException(ErrorMessage . "(code 3)");
        }

        $card = $this->Toys->moveCard($cardId, "collection", $activePlayerId);
        $TOY = $this->Toys->getTOY($card);
        $value = (int) $TOY["value"];

        $this->game->moneyCounter->inc($activePlayerId, -$value);
        $this->bga->playerStats->inc(sMoneySpent, $value, $activePlayerId);

        $this->bga->notify->all(
            "buyCard",
            clienttranslate('${player_name} buys a ${cardName}'),
            [
                "playerId" => $activePlayerId,
                "card" => $card,
                "cardName" => clienttranslate('card'),
            ]
        );

        return BuyCards::class;
    }

    #[PossibleAction]
    public function actDrawCard(int $activePlayerId, array $args): string
    {
        if (!$args["canDrawCard"]) {
            throw new VisibleSystemException(ErrorMessage . "(code 4)");
        }

        $value = 500;
        $this->game->moneyCounter->inc($activePlayerId, -$value);
        $this->bga->playerStats->inc(sMoneySpent, $value, $activePlayerId);

        $card = $this->Toys->pickCardForLocation("deck", "collection", $activePlayerId);

        $this->bga->notify->all(
            "drawCard",
            clienttranslate('${player_name} buys the top card of the pile '),
            [
                "playerId" => $activePlayerId,
                "card" => $card,
                "cardName" => clienttranslate('card'),
            ]
        );

        return $this->actFinish($activePlayerId, $args);
    }

    #[PossibleAction]
    public function actFinish(int $activePlayerId, array $args): string
    {
        if ($args["mustBuy"]) {
            throw new VisibleSystemException(ErrorMessage . "code 5");
        }

        $this->bga->notify->all(
            "message",
            clienttranslate('${player_name} finishes buying cards'),
            [
                "playerId" => $activePlayerId
            ]
        );

        return NextTrick::class;
    }

    public function zombie(int $playerId, array $args): string
    {
        $buyableCards = $args["buyableCards"];
        $cardIds = array_column($buyableCards, "id");

        $cardId = $this->getRandomZombieChoice($cardIds);
        return $this->actBuyCard($playerId, $args, $cardId);
    }
}
