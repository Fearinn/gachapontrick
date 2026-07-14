/// <reference path="../bga-framework.d.ts" />
import type { Manager as AnimationManager } from "../bga-animations";
import { Bga, Gamedatas, Player } from "../bga-framework";
import { CardManagers, CardStocks } from "./components/Cards";
import { ToyDatas, Toys } from "./components/toys/Toys";
import { BgaAnimations } from "./libs";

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

    this.managers = {
      animation: new BgaAnimations.Manager({
        animationsActive: () => this.bga.gameui.bgaAnimationsActive(),
      }),
    };

    this.stocks = {};

    this.bga.gameArea.getElement().insertAdjacentHTML(
      "beforeend",
      `<div id="gch_gameArea" class="gch_gameArea">
        <div id="gch_main" class="gch_main"></div>
        <div id="gch_hand" class="gch_hand"></div>
      </div>`,
    );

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
}

export interface Stocks extends CardStocks {}
