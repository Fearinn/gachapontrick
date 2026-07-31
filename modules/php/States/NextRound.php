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
        $refundPlayerId = $this->Toys->getRefundPlayer();

        if ($refundPlayerId) {
            $this->gamestate->changeActivePlayer($refundPlayerId);
            return RefundCard::class;
        }

        $players = $this->game->loadPlayersBasicInfos();

        foreach ($players as $playerId => $player) {
            $this->scoreToys($playerId);
            $this->scoreMoney($playerId);
        }

        $this->Toys->reshuffleCards();
        $this->defineNewLeader();

        $this->bga->notify->all(
            "message",
            clienttranslate('A new round starts'),
        );

        return PlayerTurn::class;
    }

    public function scoreToys(int $playerId): void
    {
        $cards = $this->Toys->getCardsInLocation("collection", $playerId);

        if (count($cards) === 0) {
            $this->game->playerScore->inc(
                $playerId,
                5,
                new NotificationMessage('${player_name} resists the temptation of gachapon and scores 5 bonus points')
            );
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
            new NotificationMessage('${player_name} scores ${absInc} points from Toy Sets'),
        );
    }

    public function scoreMoney(int $playerId): void
    {
        $money = $this->game->moneyCounter->get($playerId);
        $points = (int) floor($money / 200);

        $this->game->playerScore->inc(
            $playerId,
            $points,
            new NotificationMessage('${player_name} scores ${absInc} points from his remaining money'),
        );
    }

    public function defineNewLeader(): void
    {
        $players = $this->game->loadPlayersBasicInfos();

        $maxMoney = $this->game->moneyCounter->getMax();
        $leaders = [];

        foreach ($players as $playerId => $player) {
            $money = $this->game->moneyCounter->get($playerId);

            if ($money === $maxMoney) {
                $leaders[] = $playerId;
            }
        }

        shuffle($leaders);
        $playerId = reset($leaders);
        $this->gamestate->changeActivePlayer($playerId);
    }
}
