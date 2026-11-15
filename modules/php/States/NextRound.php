<?php

declare(strict_types=1);

namespace Bga\Games\GachaponTrick\States;

use Bga\GameFramework\NotificationMessage;
use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\GachaponTrick\components\Toys;
use Bga\Games\GachaponTrick\Game;

class NextRound extends GameState
{
    protected readonly Toys $Toys;

    function __construct(
        protected Game $game,
    ) {
        parent::__construct(
            $game,
            id: 14,
            type: StateType::GAME,
            description: clienttranslate('Ending the round...'),
        );

        $this->Toys = new Toys($this->game);
    }

    public function onEnteringState(): string
    {
        $players = $this->game->loadPlayersBasicInfos();

        foreach ($players as $playerId => $player) {
            $this->game->resetPlayedTrick($playerId);
        }

        $playerId = $this->Toys->getRefundPlayer();
        $cardNbr = $this->Toys->countCardsInLocation("collection", $playerId);

        if ($playerId && $cardNbr > 1) {
            $this->gamestate->changeActivePlayer($playerId);
            return RefundCard::class;
        }

        $scores = [];

        foreach ($players as $playerId => $player) {
            $scores[$playerId] = $this->scoreToys($playerId) + $this->scoreMoney($playerId);
            $this->game->reintegrateToRound($playerId);
        }

        if ($this->game->roundCounter->get() === 3) {
            return EndScore::class;
        }

        $this->Toys->reshuffleCards();
        $this->defineNewLeader($scores);

        foreach ($players as $playerId => $player) {
            $this->game->moneyCounter->set($playerId, count($players) === 2 ? 8000 : 5000);
        }

        $this->game->globals->set(gMustBuy, true);
        $this->game->trickCounter->set(1);
        $this->game->roundCounter->inc(1, new NotificationMessage(clienttranslate('A new round (${value}/3) starts')));

        return PlayerTurn::class;
    }

    public function scoreToys(int $playerId): int
    {
        $cards = $this->Toys->getCardsInLocation("collection", $playerId);
        $initialMoney = $this->game->getPlayerCount() === 2  ? 8000 : 5000;

        if ($this->game->moneyCounter->get($playerId) === $initialMoney) {
            $points = 5;

            $this->game->playerScore->inc(
                $playerId,
                $points,
                new NotificationMessage(
                    clienttranslate('${player_name} resists the temptation of gachapon and scores ${absInc} bonus point(s)'),
                )
            );

            return $points;
        }

        $sets = [];

        foreach ($cards as $card) {
            $type = (string) $card["type"];

            if ($type === "refund") {
                continue;
            }

            if (!isset($sets[$type])) {
                $sets[$type] = 0;
            }

            $sets[$type]++;
        }

        $points = 0;

        foreach ($sets as $type => $count) {
            $points += $count ** 2;
        }

        $this->game->playerScore->inc(
            $playerId,
            $points,
        );

        $this->bga->notify->all(
            "scoreToys",
            clienttranslate('${player_name} scores ${points} point(s) from Toy Sets'),
            [
                "playerId" => $playerId,
                "points" => $points,
            ]
        );

        return $points;
    }

    public function scoreMoney(int $playerId): int
    {
        $money = $this->game->moneyCounter->get($playerId);
        $points = (int) floor($money / 200);

        $this->game->playerScore->inc($playerId, $points);

        $this->bga->notify->all(
            "scoreMoney",
            clienttranslate('${player_name} scores ${points} point(s) from his remaining money'),
            [
                "playerId" => $playerId,
                "points" => $points,
            ]
        );

        return $points;
    }

    public function defineNewLeader(array $scores): void
    {
        $maxScore = max($scores);
        $leaders = [];

        foreach ($scores as $playerId => $score) {
            if ($score === $maxScore) {
                $leaders[] = $playerId;
            }
        }

        shuffle($leaders);
        $playerId = reset($leaders);

        $this->bga->notify->all(
            "message",
            clienttranslate('${player_name} leads the next round'),
            [
                "playerId" => $playerId,
            ]
        );

        $this->game->globals->set(gTrickLeader, $playerId);
        $this->gamestate->changeActivePlayer($playerId);
    }
}
