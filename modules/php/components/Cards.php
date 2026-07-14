<?php

namespace Bga\Games\GachaponTrick\components;

use Bga\GameFramework\Bga;
use Bga\GameFramework\Components\Deck;
use Bga\GameFramework\VisibleSystemException;
use Bga\Games\GachaponTrick\Game;

class Cards
{
    protected readonly Game $game;
    protected readonly Bga $bga;
    protected readonly Deck $deck;
    protected readonly string $dbTable;
    protected string $cardFields;

    public function __construct(Game $game, Deck $deck, string $dbTable)
    {
        $this->game = $game;
        $this->bga = $game->bga;
        $this->deck = $deck;
        $this->dbTable = $dbTable;
        $this->cardFields = "card_id id, card_type type, card_type_arg type_arg, 
        card_location location, card_location_arg location_arg";
    }

    protected function castCard(?array &$card): void
    {
        if (!$card) {
            return;
        }

        $card["id"] = isset($card["id"]) ? (int) $card["id"] : null;
        $card["type_arg"] = isset($card["type_arg"]) ? (int) $card["type_arg"] : null;
        $card["location_arg"] = isset($card["location_arg"]) ? (int) $card["location_arg"] : null;
    }

    protected function castCards(array &$cards): array
    {
        $cards = array_map(
            function ($card) {
                $this->castCard($card);
                return $card;
            },
            $cards,
        );

        return $cards;
    }

    public function getCard(int $cardId): ?array
    {
        $sql = "SELECT {$this->cardFields} FROM `{$this->dbTable}` WHERE card_id={$cardId}";
        $card = $this->game->getObjectFromDB($sql);
        $this->castCard($card);
        return $card;
    }

    public function getCards(array $cardIds, ?bool $includeKeys = false): array
    {
        if (!$cardIds) {
            return [];
        }

        $cardIds = implode(",", $cardIds);
        $sql = "SELECT {$this->cardFields} FROM `{$this->dbTable}` WHERE card_id IN ($cardIds)";

        if ($includeKeys) {
            $cards = $this->game->getCollectionFromDB($sql);
        } else {
            $cards = $this->game->getObjectListFromDB($sql);
        }

        $this->castCards($cards);
        return $cards;
    }

    public function moveCard(int $cardId, string $location, ?int $locationArg = 0): ?array
    {
        $this->deck->moveCard($cardId, $location, $locationArg);
        $card = $this->getCard($cardId);
        return $card;
    }

    public function moveCards(array $cardIds, string $location, ?int $locationArg = 0): array
    {
        $this->deck->moveCards($cardIds, $location, $locationArg);
        $cards = $this->getCards($cardIds);
        return $cards;
    }

    public function getStrayCard(string $location, ?int $locationArg = 0): ?array
    {
        $sql = "SELECT {$this->cardFields} FROM `{$this->dbTable}` WHERE card_location='{$location}' LIMIT 1";
        if ($locationArg) {
            $sql = str_replace("LIMIT 1", " AND card_location_arg={$locationArg} LIMIT 1", $sql);
        }

        $card = $this->game->getObjectFromDB($sql);
        $this->castCard($card);
        return $card;
    }

    protected function getStrayCardId(string $location, ?int $locationArg = 0): int
    {
        $sql = "SELECT card_id FROM `{$this->dbTable}` WHERE card_location='{$location}' LIMIT 1";
        if ($locationArg) {
            $sql = str_replace("LIMIT 1", " AND card_location_arg={$locationArg} LIMIT 1", $sql);
        }

        $cardId = (int) $this->game->getUniqueValueFromDB($sql);
        return $cardId;
    }

    public function moveStrayCard(
        string $fromLocation,
        string $toLocation,
        ?int $fromLocationArg = 0,
        ?int $toLocationArg = 0
    ): ?array {
        $cardId = $this->getStrayCardId($fromLocation, $fromLocationArg);
        $card = $this->moveCard($cardId, $toLocation, $toLocationArg);
        return $card;
    }

    protected function getStrayCardIds(int $nbr, string $location, ?int $locationArg = 0): array
    {
        $sql = "SELECT card_id FROM `{$this->dbTable}` WHERE card_location='{$location}' LIMIT {$nbr}";
        if ($locationArg) {
            $sql = str_replace("LIMIT {$nbr}", " AND card_location_arg={$locationArg} LIMIT {$nbr}", $sql);
        }

        $cardIds = $this->game->getObjectListFromDB($sql, true);
        return $cardIds;
    }

    public function moveStrayCards(
        int $nbr,
        string $fromLocation,
        string $toLocation,
        ?int $fromLocationArg = 0,
        ?int $toLocationArg = 0
    ): array {
        $cardIds = $this->getStrayCardIds($nbr, $fromLocation, $fromLocationArg);
        $cards = $this->moveCards($cardIds, $toLocation, $toLocationArg);
        return $cards;
    }

    public function getCardsInLocation(
        string $location,
        ?int $locationArg = 0,
        ?bool $includeKeys = false
    ): array {
        $sql = "SELECT {$this->cardFields} FROM `{$this->dbTable}` WHERE card_location='{$location}'";
        if ($locationArg) {
            $sql .= " AND card_location_arg={$locationArg}";
        }

        $cards = $includeKeys ? $this->game->getCollectionFromDB($sql) : $this->game->getObjectListFromDB($sql);
        $this->castCards($cards);
        return $cards;
    }

    public function moveAllCardsInLocation(
        string $fromLocation,
        string $toLocation,
        ?int $fromLocationArg = null,
        ?int $toLocationArg = 0
    ): array {
        $cards = $this->getCardsInLocation($fromLocation, $fromLocationArg, true);

        if (!$cards) {
            return [];
        }

        $cardIds = array_keys($cards);
        return $this->moveCards($cardIds, $toLocation, $toLocationArg);
    }

    public function getPublicCards(bool $includeKeys = false, array $locations = ["board", "discard", "hand"]): array
    {
        $locations = implode("', '", $locations);
        $sql = "SELECT {$this->cardFields} FROM `{$this->dbTable}` WHERE `card_location` IN ('{$locations}')";

        $cards = $includeKeys ? $this->game->getCollectionFromDB($sql) : $this->game->getObjectListFromDB($sql);
        $this->castCards($cards);
        return $cards;
    }

    public function getHand(int $playerId, ?bool $includeKeys = false): array
    {
        return $this->getCardsInLocation("hand", $playerId, $includeKeys);
    }

    public function countCardsInHand(int $playerId): int
    {
        return $this->countCardsInLocation("hand", $playerId);
    }

    public function countCardsInLocation(string $location, ?int $locationArg = null): int
    {
        return (int) $this->deck->countCardsInLocation($location, $locationArg);
    }

    public function pickCardForLocation(string $fromLocation, string $toLocation, ?int $locationArg = 0): array
    {
        $card = $this->deck->pickCardForLocation($fromLocation, $toLocation, $locationArg);
        $this->castCard($card);
        return $card;
    }

    public function pickCardsForLocation(
        int $nbr,
        string $fromLocation,
        string $toLocation,
        ?int $locationArg = 0
    ): array {
        $cards = $this->deck->pickCardsForLocation($nbr, $fromLocation, $toLocation, $locationArg);
        $this->castCards($cards);
        return array_values($cards);
    }

    public function validateHand(int $playerId, int $cardId): void
    {
        $card = $this->getCard($cardId);

        if ($card["location"] !== "hand" || $card["location_arg"] !== $playerId) {
            throw new VisibleSystemException(cErrorMessage . "(code 2)");
        }
    }
}
