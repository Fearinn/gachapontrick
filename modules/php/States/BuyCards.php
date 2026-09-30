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
        $mustBuy = $this->game->globals->get(gMustBuy, true);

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

        $this->game->globals->set(gMustBuy, false);
        $this->game->moneyCounter->inc($activePlayerId, -$value);
        $this->bga->playerStats->inc(sMoneySpent, $value, $activePlayerId);

        $this->bga->notify->all(
            "buyCard",
            clienttranslate('${player_name} buys a ${colorLabel} ${value}'),
            [
                "playerId" => $activePlayerId,
                "card" => $card,
                "colorLabel" => $TOY["colorLabel"],
                "value" => $value,
                "preserve" => ["card"],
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

        $this->game->moneyCounter->inc($activePlayerId, -500);
        $this->bga->playerStats->inc(sMoneySpent, 500, $activePlayerId);
        $this->game->globals->set(gMustBuy, false);

        $card = $this->Toys->pickCardForLocation("deck", "collection", $activePlayerId);
        $toyId = (int) $card["type_arg"];
        $ITEM = $this->game->ITEMS[$toyId];

        $message = $card["type"] === "refund"
            ? clienttranslate('${player_name} buys the Refund card from the pile')
            : clienttranslate('${player_name} buys the top ${colorLabel} ${value} of the pile');

        $this->bga->notify->all(
            "drawCard",
            $message,
            [
                "playerId" => $activePlayerId,
                "card" => $card,
                "colorLabel" => $ITEM["colorLabel"],
                "value" => $ITEM["value"],
                "preserve" => ["card"],
            ]
        );

        return $this->actFinish($activePlayerId, $args);
    }

    #[PossibleAction]
    public function actFinish(int $activePlayerId, array $args): string
    {
        if ($args["mustBuy"]) {
            throw new VisibleSystemException(ErrorMessage . "(code 5)");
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
