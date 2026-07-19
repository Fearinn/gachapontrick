<?php

declare(strict_types=1);

namespace Bga\Games\GachaponTrick\States;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\GachaponTrick\components\Toys;
use Bga\Games\GachaponTrick\Game;

class BuyCards extends GameState
{
    protected readonly Toys $Toys;

    function __construct(
        protected Game $game,
    ) {
        parent::__construct(
            $game,
            id: 12,
            type: StateType::ACTIVE_PLAYER,
            description: clienttranslate('${player_name} may buy a card (at least 1)'),
            descriptionMyTurn: clienttranslate('${you} may buy a card (at least 1)'),
        );

        $this->Toys = new Toys($this->game);
    }

    public function zombie(): string
    {
        return PlayerTurn::class;
    }
}
