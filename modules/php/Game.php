<?php

/**
 *------
 * BGA framework: Gregory Isabelli & Emmanuel Colin & BoardGameArena
 * GachaponTrick implementation : © Matheus Gomes matheusgomesforwork@gmail.com
 *
 * This code has been produced on the BGA studio platform for use on http://boardgamearena.com.
 * See http://en.boardgamearena.com/#!doc/Studio for more information.
 * -----
 *
 * Game.php
 *
 * This is the main file for your game logic.
 *
 * In this PHP file, you are going to defines the rules of the game.
 */

declare(strict_types=1);

namespace Bga\Games\GachaponTrick;

use Bga\GameFramework\Components\Counters\PlayerCounter;
use Bga\GameFramework\Components\Counters\TableCounter;
use Bga\GameFramework\Components\Deck;
use Bga\Games\GachaponTrick\components\Toys;
use Bga\Games\GachaponTrick\States\NextRound;
use Bga\Games\GachaponTrick\States\PlayerTurn;

define("ErrorMessage", "Unexpected error. Please open a bug report ");
define("gTrickLeader", "gTrickLeader");
define("gMustBuy", "gMustBuy");
define("sTricksWon", "sTricksWon");
define("sMoneySpent", "sMoneySpent");
define("sEliminations", "sEliminations");

class Game extends \Bga\GameFramework\Table
{
    public readonly array $TOYS;
    public readonly array $REFUND;
    public readonly array $ITEMS;
    public readonly Deck $toyCards;
    public readonly PlayerCounter $moneyCounter;
    public readonly TableCounter $roundCounter;
    public readonly TableCounter $trickCounter;

    public function __construct()
    {
        require "_material/material.inc.php";
        parent::__construct();

        $this->toyCards = $this->bga->deckFactory->createDeck("toy");
        $this->moneyCounter = $this->bga->counterFactory->createPlayerCounter("money", strict: true);
        $this->roundCounter = $this->bga->counterFactory->createTableCounter("round", min: 1, max: 3);
        $this->trickCounter = $this->bga->counterFactory->createTableCounter("trick", min: 1, max: 12);

        $this->notify->addDecorator(function (string $message, array $args): array {
            if (isset($args["playerId"])) {
                $playerId = (int) $args["playerId"];
                $args["player_name"] = $this->getPlayerNameById($playerId);
                $args["player_id"] = $playerId;

                if (!isset($args["preserve"])) {
                    $args["preserve"] = [];
                }

                $args["preserve"][] = "playerId";
            }

            if (isset($args["playerId2"])) {
                $playerId = (int) $args["playerId2"];
                $args["player_name2"] = $this->getPlayerNameById($playerId);
                $args["player_id2"] = $playerId;
            }

            return $args;
        });

        $this->bga->notify->alwaysMergePrivate();
    }

    public function getGameProgression()
    {
        $maxTricksPerRound = $this->getMaxTricks();
        $maxTricks = $maxTricksPerRound * 3;

        $trick = ($this->roundCounter->get() - 1) * $maxTricksPerRound
            + $this->trickCounter->get();

        $progression = 99 / $maxTricks * ($trick - 1);
        return floor($progression);
    }

    public function upgradeTableDb($fromVersion): void
    {
        if ($fromVersion <= 2608300221) {
            $sql = "ALTER TABLE DBPREFIX_toy ADD `trickOrder` tinyint unsigned DEFAULT 0 NOT NULL";
            $this->applyDbUpgradeToAllDB($sql);
        }

        if ($fromVersion <= 2609021730) {
            $trick = $this->trickCounter->get();
            $maxTricks = $this->getMaxTricks();

            if ($trick > $maxTricks) {
                $trick = $trick % $maxTricks;
            }

            $this->trickCounter->set($trick);
        }
    }

    protected function getAllDatas(int $currentPlayerId): array
    {
        $Toys = new Toys($this);

        $gamedatas = [
            "players" => $this->getPlayersData(),
            "playerCount" => $this->getPlayerCount(),
        ];

        $this->moneyCounter->fillResult($gamedatas, "money");
        $this->roundCounter->fillResult($gamedatas, "round");
        $this->trickCounter->fillResult($gamedatas, "trick");

        $gamedatas = array_merge(
            $gamedatas,
            $Toys->getGamedatas($currentPlayerId)
        );

        return $gamedatas;
    }

    protected function setupNewGame($players, $options = [])
    {
        $gameinfos = $this->getGameinfos();
        $defaultColors = $gameinfos["player_colors"];

        $query_values = [];
        foreach ($players as $playerId => $player) {
            $query_values[] = vsprintf("(%s, '%s', '%s')", [
                $playerId,
                array_shift($defaultColors),
                addslashes($player["player_name"]),
            ]);
        }

        static::DbQuery(
            sprintf(
                "INSERT INTO `player` (`player_id`, `player_color`, `player_name`) VALUES %s",
                implode(",", $query_values)
            )
        );

        $this->reattributeColorsBasedOnPreferences($players, $gameinfos["player_colors"]);
        $this->reloadPlayersBasicInfos();

        $this->moneyCounter->initDb(array_keys($players), count($players) === 2 ? 8000 : 5000);
        $this->roundCounter->initDb(1);
        $this->trickCounter->initDb(1);

        $this->bga->playerStats->init([sTricksWon, sMoneySpent, sEliminations], 0);

        $Toys = new Toys($this);
        $Toys->setup();

        $playerId = $this->activeNextPlayer();
        $this->globals->set(gTrickLeader, $playerId);
        $this->globals->set(gMustBuy, true);

        return PlayerTurn::class;
    }

    private function getPlayersData(): array
    {
        $players = $this->getCollectionFromDb("SELECT `player_id` AS `id`, `player_score` AS `score`, 
        `eliminatedFromRound`, `playedTrick` FROM `player`");

        return array_map(function ($player) {
            $player["eliminatedFromRound"] = (int) $player["eliminatedFromRound"];
            $player["playedTrick"] = (int) $player["playedTrick"];
            return $player;
        }, $players);
    }

    public function isPlayerZombie(int $playerId): bool
    {
        $isZombie = (int) $this->getUniqueValueFromDB("SELECT `player_zombie` FROM `player` WHERE `player_id`={$playerId}");
        return !!$isZombie;
    }

    public function getMaxTricks(): int
    {
        return $this->getPlayerCount() === 3 ? 12 : 10;
    }

    public function eliminateFromRound(int $playerId): void
    {
        if ($this->isEliminatedFromRound($playerId)) {
            return;
        }

        $this->DbQuery("UPDATE `player` SET `eliminatedFromRound`=1 WHERE `player_id`={$playerId}");

        $Toys = new Toys($this);
        $cards = $Toys->moveAllCardsInLocation("hand", "discard", $playerId);

        $this->bga->notify->all(
            "eliminateFromRound",
            clienttranslate('${player_name} is eliminated from this round'),
            [
                "playerId" => $playerId,
                "cards" => $cards,
            ],
        );

        $this->bga->playerStats->inc(sEliminations, 1, $playerId);
    }

    public function reintegrateToRound(int $playerId): void
    {
        if (!$this->isEliminatedFromRound($playerId)) {
            return;
        }

        $this->DbQuery("UPDATE `player` SET `eliminatedFromRound`=0 WHERE `player_id`={$playerId}");

        $this->bga->notify->all(
            "reintegrateToRound",
            "",
            [
                "playerId" => $playerId,
            ]
        );
    }

    public function isEliminatedFromRound(int $playerId): bool
    {
        $sql = "SELECT `eliminatedFromRound` FROM `player` WHERE `player_id`={$playerId}";
        $eliminatedFromRound = (int) $this->getUniqueValueFromDB($sql);
        return !!$eliminatedFromRound;
    }

    public function isOnlyAlive(int $playerId): bool
    {
        $players = $this->loadPlayersBasicInfos();
        unset($players[$playerId]);

        return array_all($players, function ($player, $pId) {
            return $this->isEliminatedFromRound($pId);
        });
    }

    public function hasPlayedTrick(int $playerId): bool
    {
        $sql = "SELECT `playedTrick` FROM `player` WHERE `player_id`={$playerId}";
        $playedTrick = (int) $this->getUniqueValueFromDB($sql);

        if ($this->getPlayerCount() === 2) {
            return $playedTrick === 2;
        }

        return $playedTrick > 0;
    }

    public function hasEveryonePlayedTrick(): bool
    {
        $players = $this->loadPlayersBasicInfos();

        return array_all($players, function ($player, $playerId) {
            return $this->hasPlayedTrick($playerId) ||
                $this->isEliminatedFromRound($playerId) ||
                $this->isPlayerZombie($playerId);
        });
    }

    public function resetPlayedTrick(int $playerId): void
    {
        $this->DbQuery("UPDATE `player` SET `playedTrick`=0 WHERE `player_id`={$playerId}");
    }

    public function incPlayedTrick(int $playerId): void
    {
        $this->DbQuery("UPDATE `player` SET `playedTrick`=`playedTrick`+1 WHERE `player_id`={$playerId}");
    }


    public function debug_goToState(int $state): void
    {
        $this->gamestate->jumpToState($state);
    }

    public function debug_playOneMove(): void
    {
        $this->bga->debug->playUntil(fn(int $count) => $count == 1);
    }

    public function debug_score(int $playerId): void
    {
        $NextRound = new NextRound($this);
        $NextRound->scoreMoney($playerId);
        $NextRound->scoreToys($playerId);
    }

    public function debug_spendMoney(int $playerId): void
    {
        $this->moneyCounter->inc($playerId, -100);
    }
}
