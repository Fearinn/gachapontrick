/// <reference path="../bga-framework.d.ts" />
import type { Manager as AnimationManager } from "../bga-animations";
import type { Manager as ZoomManager } from "../bga-zoom";
import { CardManagers, CardStocks } from "./components/Cards";
import { ToyDatas, Toys } from "./components/toys/Toys";
import { BgaAnimations, BgaZoom } from "./libs";
import { PlayerTurn } from "./States/PlayerTurn";

export class Game {
  public readonly bga: Bga<GachaPlayer, GachaGamedatas>;
  public gamedatas: GachaGamedatas;
  public managers: Managers;
  public stocks: Stocks;
  public counters: Counters;

  constructor(bga: Bga<GachaPlayer, GachaGamedatas>) {
    this.bga = bga;
  }

  public setup(gamedatas: GachaGamedatas) {
    this.gamedatas = gamedatas;
    this.stocks = {};
    this.counters = {};

    this.bga.gameArea.getElement().insertAdjacentHTML(
      "beforeend",
      `<div id="gch_gameArea" class="gch_gameArea">
        <div id="gch_hand" class="gch_hand"></div>
        <div id="gch_main" class="gch_main">
          <div id="gch_boards" class="gch_boards"></div>
          <div id="gch_decks" class="gch_decks">
            <div id="gch_box" class="gch_box"></div>
            <div id="gch_deck" class="gch_deck"></div>
            <div id="gch_discard" class="gch_discard"></div>
          </div>
        </div>
      </div>`,
    );

    const { players } = this.gamedatas;

    this.keysToNumbers(players).forEach((playerId) => {
      const playerName = this.bga.players.getFormattedPlayerName(playerId);
      document.getElementById("gch_boards").insertAdjacentHTML(
        "beforeend",
        `<div class="gch_boardContainer">
            <h3 class="gch_boardTitle">${playerName}</h3>
            <div id="gch_board-${playerId}" class="gch_board"></div>
          </div>`,
      );

      const { money } = this.bga.players.getPlayerById(playerId);

      const panelElement = this.bga.playerPanels.getElement(playerId);
      panelElement.insertAdjacentHTML(
        "beforeend",
        `<div id="gch_playerPanel-${playerId}" class="gch_playerPanel">
          <div id="gch_moneyCounter-${playerId}" class="gch_moneyCounter">
            <span id="gch_moneyCount-${playerId}" class="gch_moneyCount"></span>
          </div>
        </div>`,
      );

      this.bga.gameui.addTooltip(
        `gch_moneyCounter-${playerId}`,
        _("money"),
        "",
      );

      const moneyCounter = new ebg.counter();
      moneyCounter.create(`gch_moneyCount-${playerId}`, {
        value: money,
        playerCounter: "money",
        playerId,
      });

      this.counters[playerId] = { money: moneyCounter };
    });

    this.managers = {
      animation: new BgaAnimations.Manager({
        animationsActive: () => this.bga.gameui.bgaAnimationsActive(),
      }),
      zoom: new BgaZoom.Manager({
        element: document.getElementById("gch_gameArea"),
        localStorageZoomKey: "bga-zoom_gachapontrick",
      }),
    };

    const _Toys = new Toys(this);
    _Toys.setup();

    this.registerStates();
    this.setupNotifications();
  }

  private setupNotifications() {
    this.bga.notifications.setupPromiseNotifications({
      handlers: this.bga.states.getStateClasses(),
    });
  }

  private registerStates(): void {
    const states = {
      PlayerTurn: new PlayerTurn(this),
    };

    for (const stateName in states) {
      this.bga.states.register(stateName, states[stateName]);
    }
  }

  public keysToNumbers(object: Record<string, any>): number[] {
    return Object.keys(object).map((key) => {
      return Number(key);
    });
  }
}

export interface GachaGamedatas extends Gamedatas<GachaPlayer>, ToyDatas {}

export interface GachaPlayer extends Player {
  money: number;
}

export interface Managers extends CardManagers {
  animation: AnimationManager;
  zoom: ZoomManager;
}

export interface Counters {
  [playerId: number]: {
    money: Counter;
  };
}

export interface Stocks extends CardStocks {}
