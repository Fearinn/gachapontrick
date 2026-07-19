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

        $this->bga->notify->all(
            "resolveTrick",
            clienttranslate('${player_name} wins the trick'),
            [
                "playerId" => $playerId,
            ]
        );

        $this->gamestate->changeActivePlayer($playerId);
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

    private function getTrickWinnerId(): int
    {
        $mostPlayedSuits = $this->getMostPlayedSuits();
        $board = $this->Toys->getCardsInLocation("board");

        $validCards = array_filter($board, function ($card) use ($mostPlayedSuits) {
            $toyId = (int) $card["type_arg"];
            $suit = (int) $this->TOYS[$toyId]["suit"];
            return in_array($suit, $mostPlayedSuits);
        });

        $values = array_map(function ($card) {
            $toyId = (int) $card["type_arg"];
            $value = (int) $this->TOYS[$toyId]["value"];
            return $value;
        }, $validCards);

        $maxValue = max($values);

        $validCards = array_filter($validCards, function ($card) use ($maxValue) {
            $toyId = (int) $card["type_arg"];
            $value = (int) $this->TOYS[$toyId]["value"];
            return $value === $maxValue;
        });

        $winnerCard = end($validCards);
        $winnerId = (int) $winnerCard["location_arg"];

        return $winnerId;
    }
}
