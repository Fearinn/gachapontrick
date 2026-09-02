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
            $this->game->resetPlayedTrick($playerId);
        }

        $cards = $this->Toys->moveAllCardsInLocation("board", "discard");

        $this->bga->notify->all(
            "nextTrick",
            "",
            [
                "cards" => $cards,
            ]
        );

        if ($this->game->trickCounter->get() % $this->game->getTricksPerRound() === 0) {
            return NextRound::class;
        }

        foreach ($players as $playerId => $player) {
            if ($this->game->moneyCounter->get($playerId) <= 100) {
                $this->game->eliminateFromRound($playerId, true);
                continue;
            }

            $cards = $this->Toys->pickCardsForLocation(
                2,
                "personalDeck_{$playerId}",
                "hand",
                $playerId
            );

            if (count($cards) === 0) {
                continue;
            }

            $this->bga->notify->all(
                "drawPersonal",
                clienttranslate('${player_name} draws ${nbr} card(s) from his personal pile'),
                [
                    "playerId" => $playerId,
                    "nbr" => count($cards),
                    "_private" => [
                        $playerId => [
                            "cards" => $cards,
                        ]
                    ]
                ]
            );
        }

        $this->bga->notify->all(
            "message",
            clienttranslate('A new trick starts'),
        );

        $this->game->trickCounter->inc(1);
        $this->game->globals->set(gMustBuy, true);

        $playerId = $this->game->globals->get(gTrickLeader, reset($players));
        $this->gamestate->changeActivePlayer($playerId);
        return PlayerTurn::class;
    }
}
