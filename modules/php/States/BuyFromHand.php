<?php

declare(strict_types=1);

namespace Bga\Games\GachaponTrick\States;

use Bga\GameFramework\Actions\Types\IntParam;
use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\GameFramework\States\PossibleAction;
use Bga\Games\GachaponTrick\components\Toys;
use Bga\Games\GachaponTrick\Game;

class BuyFromHand extends GameState
{
    protected readonly Toys $Toys;

    function __construct(
        protected Game $game,
    ) {
        parent::__construct(
            $game,
            id: 16,
            type: StateType::ACTIVE_PLAYER,
            description: clienttranslate('${actplayer} may buy cards from his hand or the pile'),
            descriptionMyTurn: clienttranslate('${you} may buy cards from your hand or the pile'),
        );

        $this->Toys = new Toys($this->game);
    }

    public function onEnteringState(int $activePlayerId, array $args)
    {
        if ($args["_no_notify"]) {
            return $this->actFinish($activePlayerId);
        }
    }

    public function getArgs(int $activePlayerId): array
    {
        $buyableCards = $this->Toys->getBuyableCards($activePlayerId, "hand");
        $canDrawCard = $this->game->moneyCounter->get($activePlayerId) >= 500
            && $this->Toys->countCardsInLocation("deck") > 0;

        return [
            "buyableCards" => $buyableCards,
            "canDrawCard" => $canDrawCard,
            "mustBuy" => false,
            "_no_notify" => !$buyableCards && !$canDrawCard,
        ];
    }

    #[PossibleAction]
    public function actBuyCard(
        #[IntParam(min: 1, max: 49)] int $cardId,
        int $activePlayerId,
        array $args,
    ): string {
        $BuyCards = new BuyCards($this->game);
        $BuyCards->actBuyCard($activePlayerId, $args, $cardId);
        return BuyFromHand::class;
    }

    #[PossibleAction]
    public function actDrawCard(int $activePlayerId, array $args): string
    {
        $BuyCards = new BuyCards($this->game);
        $BuyCards->actDrawCard($activePlayerId, $args);
        return $this->actFinish($activePlayerId);
    }

    #[PossibleAction]
    public function actFinish(int $activePlayerId): string
    {
        $this->bga->notify->all(
            "message",
            clienttranslate('${player_name} finishes buying cards'),
            [
                "playerId" => $activePlayerId
            ]
        );

        return NextRound::class;
    }

    public function zombie(int $playerId, array $args): string
    {
        $buyableCards = $args["buyableCards"];
        $cardIds = array_column($buyableCards, "id");

        $cardId = $this->getRandomZombieChoice($cardIds);
        return $this->actBuyCard($cardId, $playerId, $args);
    }
}
