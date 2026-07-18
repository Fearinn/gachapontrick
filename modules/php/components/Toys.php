<?php

namespace Bga\Games\GachaponTrick\components;

use Bga\GameFramework\UserException;
use Bga\Games\GachaponTrick\components\Cards;
use Bga\Games\GachaponTrick\Game;

class Toys extends Cards
{
    protected readonly array $TOYS;
    protected readonly array $REFUND;

    public function __construct(Game $game)
    {
        parent::__construct($game, $game->toyCards, "toy");
        $this->TOYS = $this->game->TOYS;
        $this->REFUND = $this->game->REFUND;
    }

    public function setup(): void
    {
        $cards = [];

        foreach ($this->TOYS as $toyId => $TOY) {
            $cards[] = [
                "type" => $TOY["figure"],
                "type_arg" => $toyId,
                "nbr" => 1
            ];
        }

        $this->deck->createCards($cards);
        $this->deck->shuffle("deck");

        $cardNbr = $this->game->getPlayerCount() === 3 ? 12 : 10;
        $players = $this->game->loadPlayersBasicInfos();

        foreach ($players as $playerId => $player) {
            $this->deck->pickCards($cardNbr, "deck", $playerId);
        }

        foreach ($this->REFUND as $toyId => $REFUND) {
            $card = [
                "type" => $REFUND["figure"],
                "type_arg" => $toyId,
                "nbr" => 1,
            ];

            $this->deck->createCards([$card]);
        }

        $this->deck->shuffle("deck");
    }

    public function getPlayableCards(int $playerId): array
    {
        $hand = $this->getHand($playerId);
        $playedSuits = $this->getPlayedSuits();

        $cards = array_filter($hand, function ($card) use ($playedSuits) {
            $toyId = (int) $card["type_arg"];
            $TOY = $this->TOYS[$toyId];

            if (!$playedSuits) {
                return true;
            }

            $colorId = (int) $TOY["colorId"];
            return in_array($colorId, $playedSuits);
        });

        if (!$cards) {
            return $hand;
        }

        return array_values($cards);
    }

    private function getPlayedSuits(): array
    {
        $board = $this->getCardsInLocation("board");

        $suits = array_map(function ($card) {
            $toyId = (int) $card["type_arg"];
            $TOY = $this->TOYS[$toyId];

            $colorId = (int) $TOY["colorId"];
            return $colorId;
        }, $board);

        return $suits;
    }

    public function getGamedatas(int $currentPlayerId): array
    {
        return [
            "publicToyCards" => $this->getPublicCards(),
            "hand" => $this->getHand($currentPlayerId),
            "deckCount" => $this->countCardsInLocation("deck"),
        ];
    }
}
