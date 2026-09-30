/// <reference path="../bga-framework.d.ts" />
import type { Manager as AnimationManager } from "../bga-animations";
import { CardStock } from "../bga-cards";
import type { Manager as ZoomManager } from "../bga-zoom";
import { Card, CardManagers, CardStocks } from "./components/Cards";
import { ToyCard, ToyDatas, Toys } from "./components/toys/Toys";
import { BgaAnimations, BgaZoom } from "./libs";
import { BuyCards } from "./States/BuyCards";
import { PlayerTurn } from "./States/PlayerTurn";
import { RefundCard } from "./States/RefundCard";
import { BuyFromHand } from "./States/BuyFromHand";
import { State } from "./States/State";

export class Game {
  public readonly bga: Bga<GachaPlayer, GachaGamedatas>;
  private _registeredCustomTooltips: Record<string, string>;
  private _attachedCustomTooltips: Record<string, string>;
  private _isLoadingLogsComplete: boolean;

  public gamedatas: GachaGamedatas;
  public managers: Managers;
  public stocks: Stocks;
  public counters: Counters;

  constructor(bga: Bga<GachaPlayer, GachaGamedatas>) {
    this.bga = bga;
    this._registeredCustomTooltips = {};
    this._attachedCustomTooltips = {};
    this._isLoadingLogsComplete = false;
  }

  public setup(gamedatas: GachaGamedatas) {
    const originalSetLoader = this.bga.gameui.setLoader.bind(this.bga.gameui);

    this.bga.gameui.setLoader = (imgProgress, logProgress) => {
      originalSetLoader(imgProgress, logProgress);

      if (!this._isLoadingLogsComplete && logProgress >= 100) {
        this._isLoadingLogsComplete = true;
        this.onLoadingLogsComplete();
      }
    };

    this.gamedatas = gamedatas;
    this.stocks = {};

    this.bga.gameArea.getElement().insertAdjacentHTML(
      "beforeend",
      `<div id="gch_gameArea" class="gch_gameArea">
        <h2 id="gch_roundWrap" class="gch_roundWrap">
          ${this.bga.gameui.format_string(_("Round ${round}/3"), {
            round: `<span id="gch_roundCounter"></span>`,
          })}
          &nbsp;&middot;&nbsp;
          ${this.bga.gameui.format_string(_("Trick ${trick}"), {
            trick: `<span id="gch_trickCounter"></span>`,
          })}
        </h2>
        <div id="gch_hand" class="gch_hand"></div>
        <div id="gch_main" class="gch_main">
          <div id="gch_boards" class="gch_boards"></div>
          <div id="gch_decks" class="gch_decks">
            <div id="gch_machine" class="gch_machine"></div>
            <div id="gch_deck" class="gch_deck"></div>
            <div id="gch_discard" class="gch_discard"></div>
          </div>
        </div>
        <div id="gch_collections" class="gch_collections"></div>
      </div>`,
    );

    this.bga.gameui.addTooltip("gch_machine", _("gachapon machine"), "");
    this.bga.gameui.addTooltip("gch_deck", _("draw pile"), "");
    this.bga.gameui.addTooltip("gch_discard", _("discard pile"), "");

    const { players, round, trick, playerCount, personalDeckCounts } =
      this.gamedatas;

    const roundCounter = new ebg.counter();
    roundCounter.create("gch_roundCounter", {
      value: round,
      tableCounter: "round",
    });

    const trickCounter = new ebg.counter();
    trickCounter.create("gch_trickCounter", {
      value: trick,
      tableCounter: "trick",
    });

    this.counters = {
      round: roundCounter,
      trick: trickCounter,
    };

    this.keysToNumbers(players).forEach((playerId) => {
      const isCurrentPlayer = playerId === this.bga.players.getActivePlayerId();
      const playerName = this.bga.players.getFormattedPlayerName(playerId);
      const { eliminatedFromRound } = this.bga.players.getPlayerById(playerId);

      if (eliminatedFromRound) {
        this.bga.gameui.disablePlayerPanel(playerId);
      }

      document.getElementById("gch_boards").insertAdjacentHTML(
        "beforeend",
        `<div class="gch_boardContainer">
            <h3 class="gch_boardTitle">${playerName}</h3>
            <div id="gch_board-${playerId}" class="gch_board"></div>
          </div>`,
      );

      if (playerCount === 2) {
        document
          .getElementById(`gch_board-${playerId}`)
          .classList.add("gch_board-expanded");
      }

      document.getElementById("gch_collections").insertAdjacentHTML(
        isCurrentPlayer ? "afterbegin" : "beforeend",
        `<div class="gch_collectionContainer">
          <h3 class="gch_collectionTitle">${playerName}</h3>
          <div id="gch_collection-${playerId}" class="gch_collection"></div>
        </div>`,
      );

      const { money } = this.bga.players.getPlayerById(playerId);

      const panelElement = this.bga.playerPanels.getElement(playerId);
      panelElement.insertAdjacentHTML(
        "beforeend",
        `<div id="gch_customPanel-${playerId}" class="gch_customPanel">
          <div id="gch_moneyWrap-${playerId}" class="gch_moneyWrap">
            <span id="gch_moneyCounter-${playerId}" class="gch_moneyCounter"></span>
          </div>
        </div>`,
      );

      this.bga.gameui.addTooltip(`gch_moneyWrap-${playerId}`, _("money"), "");
      const moneyCounter = new ebg.counter();

      moneyCounter.create(`gch_moneyCounter-${playerId}`, {
        value: money,
        playerCounter: "money",
        playerId,
      });

      let personalDeckCounter = null;

      if (playerCount === 2) {
        document
          .getElementById(`gch_customPanel-${playerId}`)
          .insertAdjacentHTML(
            "afterbegin",
            `<div id="gch_personalDeckWrap-${playerId}" class="gch_personalDeckWrap">
            <i id="gch_personalDeckIcon-${playerId}" class="gch_card"></i>
            <span id="gch_personalDeckCounter-${playerId}"></span>
            </div>`,
          );

        this.bga.gameui.addTooltip(
          `gch_personalDeckWrap-${playerId}`,
          _("personal pile"),
          "",
        );

        personalDeckCounter = new ebg.counter();
        personalDeckCounter.create(`gch_personalDeckCounter-${playerId}`, {
          value: personalDeckCounts[playerId],
          playerId,
        });
      }

      this.counters[playerId] = {
        money: moneyCounter,
        personalDeck: personalDeckCounter,
      };
    });

    this.managers = {
      animation: new BgaAnimations.Manager({
        animationsActive: () => this.bga.gameui.bgaAnimationsActive(),
      }),
      zoom: new BgaZoom.Manager({
        element: document.getElementById("gch_gameArea"),
        localStorageZoomKey: "bga-zoom_gachapontrick",
        defaultZoom: window.innerWidth <= 400 ? 0.5 : 1,
      }),
    };

    const _Toys = new Toys(this);
    _Toys.setup();

    this.registerStates();
    this.setupNotifications();
  }

  private setupNotifications() {
    this.bga.notifications.setupPromiseNotifications({
      handlers: [new State(this), ...this.bga.states.getStateClasses()],
    });
  }

  private registerStates(): void {
    const states = {
      PlayerTurn: new PlayerTurn(this),
      BuyCards: new BuyCards(this),
      RefundCard: new RefundCard(this),
      BuyFromHand: new BuyFromHand(this),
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

  public disableAllStocks(): void {
    Object.keys(this.stocks).forEach((component) => {
      const stocks = this.stocks[component];

      Object.keys(stocks).forEach((key) => {
        if (key === "byPlayer") {
          return;
        }

        const stock: CardStock<Card> = stocks[key];
        stock.setSelectionMode("none");
      });

      this.keysToNumbers(stocks.byPlayer).forEach((playerId) => {
        const playerStocks = stocks.byPlayer[playerId];

        Object.keys(playerStocks).forEach((key) => {
          const stock: CardStock<Card> = playerStocks[key];
          stock.setSelectionMode("none");
        });
      });
    });
  }

  public unselectAllStocks(excludedStocks?: CardStock<Card>[]): void {
    Object.keys(this.stocks).forEach((component) => {
      const stocks = this.stocks[component];

      Object.keys(stocks).forEach((key) => {
        if (key === "byPlayer") {
          return;
        }

        const stock: CardStock<Card> = stocks[key];

        if (excludedStocks.includes(stock)) {
          return;
        }

        stock.unselectAll(true);
      });

      this.keysToNumbers(stocks.byPlayer).forEach((playerId) => {
        const playerStocks = stocks.byPlayer[playerId];

        Object.keys(playerStocks).forEach((key) => {
          const stock: CardStock<Card> = playerStocks[key];

          if (excludedStocks.includes(stock)) {
            return;
          }

          stock.unselectAll(true);
        });
      });
    });
  }

  public bgaFormatText(
    log: string,
    args: Record<string, any>,
  ): { log: string; args: Record<string, any> } {
    try {
      Object.keys(args).forEach((key) => {
        if (key === "value" && args.card) {
          const { type_arg: toyId } = args.card as ToyCard;

          const backgroundImage = `url(${this.bga.images.getImgUrl(`toys/toy_${toyId}.jpg`)})`;
          const tooltip = `<div class="gch_toyIcon gch_card" style="background-image: ${backgroundImage};"></div>`;

          const uid = crypto.randomUUID();
          args.value = `<span id="gch_${uid}" class="gch_tooltipAnchor">¥${args.value}</span>`;

          this.registerCustomTooltip(`gch_${uid}`, tooltip);
        }

        if (key === "colorLabel") {
          args.colorLabel = `<span class="gch_colorLog" style="color: ${args.colorLabel};">${_(args.colorLabel)}</span>`;
        }
      });
    } catch (error) {
      console.error(error);
    }

    return { log, args };
  }

  public onLoadingLogsComplete(): void {
    this.attachRegisteredTooltips();
  }

  private registerCustomTooltip(id: string, html: string) {
    this._registeredCustomTooltips[id] = html;
    return id;
  }

  public attachRegisteredTooltips() {
    for (const id in this._registeredCustomTooltips) {
      let tooltip = this._registeredCustomTooltips[id];

      this.bga.gameui.addTooltipHtml(id, tooltip, 1000);
      this._attachedCustomTooltips[id] = tooltip;
    }

    this._registeredCustomTooltips = {};
  }
}

export interface GachaGamedatas extends Gamedatas<GachaPlayer>, ToyDatas {
  round: 1 | 2 | 3;
  trick: number;
  playerCount: number;
}

export interface GachaPlayer extends Player {
  money: number;
  eliminatedFromRound: number;
}

export interface Managers extends CardManagers {
  animation: AnimationManager;
  zoom: ZoomManager;
}

export interface Counters {
  round: Counter;
  trick: Counter;
  [playerId: number]: {
    money: Counter;
    personalDeck?: Counter;
  };
}

export interface Stocks extends CardStocks {}
