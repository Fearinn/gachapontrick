<?php

declare(strict_types=1);

namespace Bga\Games\GachaponTrick\States;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\GachaponTrick\components\Toys;
use Bga\Games\GachaponTrick\Game;

class NextTrick extends GameState
{
    protected readonly Toys $Toys;
    protected readonly array $TOYS;

    function __construct(
        protected Game $game,
    ) {
        parent::__construct(
            $game,
            id: 13,
            type: StateType::GAME,
            description: clienttranslate('Ending trick...'),
            updateGameProgression: true,
        );

        $this->Toys = new Toys($this->game);
        $this->TOYS = $this->game->TOYS;
    }

    public function onEnteringState(): string
    {
        $players = $this->game->loadPlayersBasicInfos();

        foreach ($players as $playerId => $player) {
            $this->game->giveExtraTime($playerId);
        }

        $cards = $this->Toys->moveAllCardsInLocation("board", "discard");

        $this->bga->notify->all(
            "nextTrick",
            "",
            [
                "cards" => $cards,
            ]
        );

        if ($this->Toys->countCardsInLocation("hand") === 0) {
            return NextRound::class;
        }

        $this->bga->notify->all(
            "message",
            clienttranslate('A new trick starts'),
        );

        return PlayerTurn::class;
    }
}
