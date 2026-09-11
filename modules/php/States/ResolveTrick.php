<?php

declare(strict_types=1);

namespace Bga\Games\GachaponTrick\States;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\GachaponTrick\components\Toys;
use Bga\Games\GachaponTrick\Game;

class ResolveTrick extends GameState
{
    protected readonly Toys $Toys;
    protected readonly array $TOYS;

    function __construct(
        protected Game $game,
    ) {
        parent::__construct(
            $game,
            id: 11,
            type: StateType::GAME,
            description: clienttranslate('Resolving the trick...'),
        );

        $this->Toys = new Toys($this->game);
        $this->TOYS = $this->game->TOYS;
    }

    public function onEnteringState(): string
    {
        $playerId = $this->getTrickWinnerId();

        if ($playerId === null) {
            $this->bga->notify->all(
                "message",
                clienttranslate("Nobody could buy any card"),
            );

            return NextRound::class;
        }

        $this->bga->notify->all(
            "resolveTrick",
            clienttranslate('${player_name} wins the trick'),
            [
                "playerId" => $playerId,
            ]
        );

        $this->bga->playerStats->inc(sTricksWon, 1, $playerId);
        $this->gamestate->changeActivePlayer($playerId);

        if ($this->game->getPlayerCount() === 2) {
            $prevLeaderId = $this->game->globals->get(gTrickLeader, $playerId);
            $playerId = $this->game->getPlayerAfter($prevLeaderId);
        }

        $this->bga->globals->set(gTrickLeader, $playerId);
        return BuyCards::class;
    }

    private function getMostPlayedSuits(): array
    {
        $mostPlayedSuits = [];
        $playedSuits = $this->Toys->getPlayedSuits();

        $counts = array_count_values($playedSuits);
        $max = max($counts);

        foreach ($counts as $suit => $count) {
            if ($count === $max) {
                $mostPlayedSuits[] = $suit;
            }
        }

        return $mostPlayedSuits;
    }

    private function getTrickWinnerId(): ?int
    {
        $mostPlayedSuits = $this->getMostPlayedSuits();
        $cards = $this->Toys->getCardsInLocation("board");

        usort($cards, function ($a, $b) {
            return $b["trickOrder"] <=> $a["trickOrder"];
        });

        $suitCards = array_filter(
            $cards,
            function ($card) use ($mostPlayedSuits) {
                $TOY = $this->Toys->getTOY($card);
                $suit = (int) $TOY["suit"];
                return in_array($suit, $mostPlayedSuits);
            }
        );

        $winnerId = null;
        $maxValue = 0;

        foreach ($suitCards as $card) {
            $playerId = (int) $card["location_arg"];

            if (!$this->Toys->getBuyableCards($playerId)) {
                continue;
            }

            $TOY = $this->Toys->getTOY($card);
            $value = (int) $TOY["value"];

            if ($value > $maxValue) {
                $winnerId = $playerId;
                $maxValue = $value;
            }
        }

        return $winnerId;
    }
}
