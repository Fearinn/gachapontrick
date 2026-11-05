<?php

namespace Bga\Games\GachaponTrick\components;

use Bga\Games\GachaponTrick\components\Cards;
use Bga\Games\GachaponTrick\Game;
use Override;

class Toys extends Cards
{
    protected readonly array $TOYS;
    protected readonly array $REFUND;

    public function __construct(Game $game)
    {
        parent::__construct($game, $game->toyCards, "toy");
        $this->cardFields .= ", `trickOrder`";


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

        $players = $this->game->loadPlayersBasicInfos();
        $playerCount = count($players);
        $cardNbr = $playerCount === 3 ? 12 : 10;

        foreach ($players as $playerId => $player) {
            $this->pickCardsForLocation($cardNbr, "deck", "hand", $playerId);

            if ($playerCount === 2) {
                $this->pickCardsForLocation(10, "deck", "personalDeck_{$playerId}");
                $this->deck->shuffle("personalDeck_{$playerId}");
            }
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

    #[Override]
    protected function castCard(?array &$card): void
    {
        parent::castCard($card);
        $card["trickOrder"] = isset($card["trickOrder"]) ? (int) $card["trickOrder"] : null;
    }

    public function getTOY(array $card): array
    {
        $toyId = (int) $card["type_arg"];
        return $this->TOYS[$toyId];
    }

    public function getPlayableCards(int $playerId): array
    {
        $hand = $this->getHand($playerId);
        $playedSuits = $this->getPlayedSuits();

        $cards = array_filter($hand, function ($card) use ($playedSuits) {
            $TOY = $this->getTOY($card);

            if (!$playedSuits) {
                return true;
            }

            $suit = (int) $TOY["suit"];
            return in_array($suit, $playedSuits);
        });

        if (!$cards) {
            return $hand;
        }

        return array_values($cards);
    }

    public function playCard(int $playerId, int $cardId): void
    {
        $card = $this->moveCard($cardId, "board", $playerId);
        $trickOrder = $this->countCardsInLocation("board");

        $sql = "UPDATE `{$this->dbTable}` SET `trickOrder`={$trickOrder} WHERE `card_id`={$cardId}";
        $this->game->DbQuery($sql);
        $TOY = $this->getTOY($card);
        $value = (int) $TOY["value"];

        $this->bga->notify->all(
            "playCard",
            clienttranslate('${player_name} plays a ${colorLabel} ${value}'),
            [
                "playerId" => $playerId,
                "card" => $card,
                "colorLabel" => $TOY["colorLabel"],
                "value" => $value,
                "preserve" => ["card"],
            ],
        );
    }

    public function getPlayedSuits(): array
    {
        $board = $this->getCardsInLocation("board");

        $suits = array_map(function ($card) {
            $TOY = $this->getTOY($card);
            $suit = (int) $TOY["suit"];
            return $suit;
        }, $board);

        return $suits;
    }

    public function getBuyableCards(
        int $playerId,
        string $location = "board",
    ): array {
        $cards = $this->getCardsInLocation($location, $location === "hand" ? $playerId : null);
        $money = $this->game->moneyCounter->get($playerId);

        $cards = array_filter($cards, function ($card) use ($money) {
            $TOY = $this->getTOY($card);
            $value = (int) $TOY["value"];
            return $value <= $money;
        });

        return array_values($cards);
    }

    public function getRefundPlayer(): ?int
    {
        $playerId = (int) $this->game->getUniqueValueFromDB("SELECT `card_location_arg`
        FROM {$this->dbTable} WHERE `card_type`='refund' AND `card_location`='collection'");

        return $playerId;
    }

    public function moveRefund(string $toLocation): array
    {
        $cardId = (int) $this->game->getUniqueValueFromDB("SELECT `card_id`FROM {$this->dbTable} 
        WHERE `card_type`='refund'");

        return $this->moveCard($cardId, $toLocation);
    }

    public function discardRefund(): void
    {
        $refundCard = $this->moveRefund("discard");

        $this->bga->notify->all(
            "discardRefund",
            "",
            [
                "card" => $refundCard,
                "preserve" => ["card"],
            ]
        );
    }

    public function reshuffleCards(): void
    {
        $players = $this->game->loadPlayersBasicInfos();
        $refundCard = $this->moveRefund("refund");

        $this->bga->notify->all(
            "reshuffleRefund",
            "",
            [
                "card" => $refundCard,
                "preserve" => ["card"],
            ]
        );

        $cards = array_merge(
            $this->moveAllCardsInLocation("collection", "deck"),
            $this->moveAllCardsInLocation("discard", "deck"),
            $this->moveAllCardsInLocation("hand", "deck"),
            $this->moveAllCardsInLocation("board", "deck"),
        );

        foreach ($players as $playerId => $player) {
            $cards = array_merge(
                $cards,
                $this->moveAllCardsInLocation("personalDeck_{$playerId}", "deck")
            );
        }

        $this->bga->notify->all(
            "reshuffleCards",
            "",
            [
                "cards" => $cards
            ]
        );

        $this->deck->shuffle("deck");
        $playerCount = count($players);

        foreach ($players as $playerId => $player) {
            $handCount = $playerCount === 3 ? 12 : 10;
            $cards = $this->pickCardsForLocation($handCount, "deck", "hand", $playerId);

            if ($playerCount === 2) {
                $this->pickCardsForLocation(10, "deck", "personalDeck_{$playerId}");
                $this->deck->shuffle("personalDeck_{$playerId}");
            }

            $this->bga->notify->player(
                $playerId,
                "newHand",
                "",
                [
                    "cards" => $cards,
                    "deckCount" => $this->countCardsInLocation("deck"),
                    "personalDeckCount" => $playerCount === 2 ? 10 : 0,
                ]
            );
        }

        $this->moveRefund("deck");
        $this->deck->shuffle("deck");
    }

    private function getPersonalDeckCounts(): array
    {
        $counts = [];
        $players = $this->game->loadPlayersBasicInfos();

        foreach ($players as $playerId => $player) {
            $counts[$playerId] = $this->countCardsInLocation("personalDeck_{$playerId}");
        }

        return $counts;
    }

    #[Override]
    public function getPublicCards(array $locations = ["board", "discard", "collection"]): array
    {
        return parent::getPublicCards($locations);
    }

    public function getGamedatas(int $currentPlayerId): array
    {
        return [
            "publicToyCards" => $this->getPublicCards(),
            "hand" => $this->getHand($currentPlayerId),
            "deckCount" => $this->countCardsInLocation("deck"),
            "personalDeckCounts" => $this->getPersonalDeckCounts(),
            "TOYS" => $this->TOYS,
        ];
    }
}
