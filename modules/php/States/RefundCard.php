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

class RefundCard extends GameState
{
    protected readonly Toys $Toys;

    function __construct(
        protected Game $game,
    ) {
        parent::__construct(
            $game,
            id: 15,
            type: StateType::ACTIVE_PLAYER,
            description: clienttranslate('${actplayer} may refund a card'),
            descriptionMyTurn: clienttranslate('${you} may refund a card'),
        );

        $this->Toys = new Toys($this->game);
    }

    #[PossibleAction]
    public function actRefundCard(
        int $activePlayerId,
        #[IntParam(min: 1, max: 49)] int $cardId,
    ): string {
        $this->Toys->validateInLocation($cardId, "collection", $activePlayerId);

        $this->Toys->discardRefund();
        $card = $this->Toys->moveCard($cardId, "discard");
        $TOY = $this->Toys->getTOY($card);
        $value = (int) $TOY["value"];

        $this->bga->notify->all(
            "refundCard",
            clienttranslate('${player_name} refunds a ${colorLabel} ${value}'),
            [
                "playerId" => $activePlayerId,
                "card" => $card,
                "colorLabel" => $TOY["colorLabel"],
                "value" => $value,
                "preserve" => ["card"],
            ]
        );

        $this->game->moneyCounter->inc($activePlayerId, $value);

        return NextRound::class;
    }

    #[PossibleAction]
    public function actSkip(int $activePlayerId): string
    {
        $this->Toys->discardRefund();

        $this->bga->notify->all(
            "message",
            clienttranslate('${player_name} does not use the Refund card'),
            [
                "playerId" => $activePlayerId,
            ]
        );

        return NextRound::class;
    }

    public function zombie(int $playerId): string
    {
        $hand = $this->Toys->getHand($playerId);
        $cardIds = array_column($hand, "id");
        return $this->actRefundCard($playerId, $this->getRandomZombieChoice($cardIds));
    }
}
