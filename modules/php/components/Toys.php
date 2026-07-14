<?php

namespace Bga\Games\GachaponTrick\components;

use Bga\Games\GachaponTrick\components\Cards;
use Bga\Games\GachaponTrick\Game;

class Toys extends Cards
{
    protected readonly array $TOYS;

    public function __construct(Game $game)
    {
        parent::__construct($game, $game->toy_cards, "toy");
        $this->TOYS = $this->game->TOYS;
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
    }

    public function getGamedatas(int $currentPlayerId): array
    {
        return [
            "publicToyCards" => $this->getPublicCards(),
            "hand" => $this->getHand($currentPlayerId),
        ];
    }
}
