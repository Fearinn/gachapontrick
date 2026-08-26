<?php

declare(strict_types=1);

namespace Bga\Games\GachaponTrick\States;

use Bga\GameFramework\Actions\Types\IntParam;
use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\GameFramework\States\PossibleAction;
use Bga\GameFramework\VisibleSystemException;
use Bga\Games\GachaponTrick\components\Toys;
use Bga\Games\GachaponTrick\Game;

class PlayerTurn extends GameState
{
    protected readonly Toys $Toys;

    function __construct(
        protected Game $game,
    ) {
        parent::__construct(
            $game,
            id: 10,
            type: StateType::ACTIVE_PLAYER,
            description: clienttranslate('${actplayer} must play a card'),
            descriptionMyTurn: clienttranslate('${you} must play a card'),
        );

        $this->Toys = new Toys($this->game);
    }

    public function onEnteringState(int $activePlayerId, array $args)
    {
        if ($args["_no_notify"]) {
            if ($args["isOnlyAlive"]) {
                return BuyFromHand::class;
            }

            $this->game->incPlayedTrick($activePlayerId);
            $this->game->activeNextPlayer();
            return PlayerTurn::class;
        }
    }

    public function getArgs(int $activePlayerId): array
    {
        $isEliminatedFromRound = $this->game->isEliminatedFromRound($activePlayerId);
        $isOnlyAlive = $this->game->isOnlyAlive($activePlayerId);

        $_no_notify = $isOnlyAlive || $isEliminatedFromRound;
        $playableCards = $this->Toys->getPlayableCards($activePlayerId);

        return [
            "isOnlyAlive" => $isOnlyAlive,
            "_no_notify" => $_no_notify,
            "_private" => [
                $activePlayerId => [
                    "playableCards" => $playableCards,
                ]
            ],
        ];
    }

    #[PossibleAction]
    public function actPlayCard(
        #[IntParam(min: 1, max: 49)] int $cardId,
        int $activePlayerId,
        array $args
    ): string {
        $playableCards = $args["_private"][$activePlayerId]["playableCards"];
        $cardIds = array_column($playableCards, "id");

        if (!in_array($cardId, $cardIds)) {
            throw new VisibleSystemException(ErrorMessage . "(code 2)");
        }

        $this->game->incPlayedTrick($activePlayerId);
        $card = $this->Toys->moveCard($cardId, "board", $activePlayerId);

        $this->bga->notify->all(
            "playCard",
            clienttranslate('${player_name} plays a ${cardName}'),
            [
                "playerId" => $activePlayerId,
                "card" => $card,
                "cardName" => clienttranslate('card'),
            ],
        );

        if ($this->game->hasEveryonePlayedTrick()) {
            return ResolveTrick::class;
        }

        $this->game->activeNextPlayer();
        return PlayerTurn::class;
    }

    public function zombie(int $playerId, array $args): string
    {
        $playableCards = $args["_private"][$playerId]["playableCards"];
        $cardIds = array_column($playableCards, "id");

        $cardId = $this->getRandomZombieChoice($cardIds);
        return $this->actPlayCard($cardId, $playerId, $args);
    }
}
