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
            description: clienttranslate('${player_name} must buy a card'),
            descriptionMyTurn: clienttranslate('${you} must buy a card'),
        );

        $this->Toys = new Toys($this->game);
    }

    public function getArgs(int $activePlayerId): array
    {
        $buyableCards = $this->Toys->getBuyableCards($activePlayerId);

        return [
            "buyableCards" => $buyableCards,
        ];
    }

    #[PossibleAction]
    public function actBuyCard(
        #[IntParam(min: 1, max: 49)] int $cardId,
        int $activePlayerId,
        array $args,
    ): string {
        $buyableCards = $args["buyableCards"];
        $cardIds = array_column($buyableCards, "id");

        if (!in_array($cardId, $cardIds)) {
            throw new VisibleSystemException(cErrorMessage . "(code 3)");
        }

        $card = $this->Toys->moveCard($cardId, "collection", $activePlayerId);
        $TOY = $this->Toys->getMaterial($card);

        $value = (int) $TOY["value"];
        $this->game->moneyCounter->inc($activePlayerId, -$value);

        $this->bga->notify->all(
            "buyCard",
            clienttranslate('${player_name} buys a card'),
            [
                "playerId" => $activePlayerId,
                "card" => $card,
            ]
        );

        return NextTrick::class;
    }

    public function zombie(int $playerId, array $args): string
    {
        $buyableCards = $args["buyableCards"];
        $cardIds = array_column($buyableCards, "id");

        $cardId = $this->getRandomZombieChoice($cardIds);
        return $this->actBuyCard($cardId, $playerId, $args);
    }
}
