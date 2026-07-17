/// <reference path="../bga-framework.d.ts" />
import type { Manager as AnimationManager } from "../bga-animations";
import type { Manager as ZoomManager } from "../bga-zoom";
import { Bga, Gamedatas, Player } from "../bga-framework";
import { CardManagers, CardStocks } from "./components/Cards";
import { ToyDatas, Toys } from "./components/toys/Toys";
import { BgaAnimations, BgaZoom } from "./libs";

export class Game {
  public readonly bga: Bga<GachaPlayer, GachaGamedatas>;
  public gamedatas: GachaGamedatas;
  public managers: Managers;
  public stocks: Stocks;

  constructor(bga: Bga<GachaPlayer, GachaGamedatas>) {
    this.bga = bga;
  }

  setup(gamedatas: GachaGamedatas) {
    this.gamedatas = gamedatas;
    this.stocks = {};

    this.bga.gameArea.getElement().insertAdjacentHTML(
      "beforeend",
      `<div id="gch_gameArea" class="gch_gameArea">
        <div id="gch_main" class="gch_main">
          <div id="gch_box" class="gch_box"></div>
          <div id="gch_deck" class="gch_deck"></div>
          <div id="gch_discard" class="gch_discard"></div>
        </div>
        <div id="gch_hand" class="gch_hand"></div>
      </div>`,
    );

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
  }

  setupNotifications() {
    this.bga.notifications.setupPromiseNotifications({});
  }
}

export interface GachaGamedatas extends Gamedatas<GachaPlayer>, ToyDatas {}

export interface GachaPlayer extends Player {}

export interface Managers extends CardManagers {
  animation: AnimationManager;
  zoom: ZoomManager;
}

export interface Stocks extends CardStocks {}
