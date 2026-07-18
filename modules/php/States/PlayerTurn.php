<?php

declare(strict_types=1);

namespace Bga\Games\GachaponTrick\States;

use Bga\GameFramework\Actions\Types\IntParam;
use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\GachaponTrick\components\Toys;
use Bga\Games\GachaponTrick\Game;

class PlayerTurn extends GameState
{
    protected readonly Toys $Toys;

    function __construct(
        protected Game $game,
    ) {
        parent::__construct(
            $game,
            id: 10,
            type: StateType::ACTIVE_PLAYER,
            description: clienttranslate('${actplayer} must play a card'),
            descriptionMyTurn: clienttranslate('${you} must play a card'),
        );

        $this->Toys = new Toys($this->game);
    }

    public function getArgs(int $activePlayerId): array
    {
        $playableCards = $this->Toys->getPlayableCards($activePlayerId);

        return [
            "_private" => [
                $activePlayerId => [
                    "playableCards" => $playableCards,
                ]
            ]
        ];
    }

    public function actPlayCard(
        #[IntParam(min: 1, max: 49)] int $cardId,
        int $activePlayerId
    ): string {
        $this->Toys->validateHand($activePlayerId, $cardId);
        return PlayerTurn::class;
    }

    public function zombie(int $playerId, array $args): string
    {
        $playableCards = $args["playableCards"];
        $cardIds = array_column($playableCards, "id");

        $cardId = $this->getRandomZombieChoice($cardIds);
        return $this->actPlayCard($cardId, $playerId);
    }
}
