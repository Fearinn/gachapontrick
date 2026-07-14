import { Bga } from "../../bga-framework";
import type { GachaGamedatas, GachaPlayer } from "../Game";
import { Game } from "../Game";
import { ToyManager, ToyStocks } from "./toys/Toys";

export class Cards {
  protected readonly game: Game;
  protected readonly bga: Bga<GachaPlayer, GachaGamedatas>;

  constructor(game: Game) {
    this.game = game;
    this.bga = this.game.bga;
  }
}

export interface Card {
  id: number;
  type?: string;
  type_arg?: number;
  location?: string;
  location_arg?: number;
}

export interface CardManagers {
  toy?: ToyManager;
}

export interface CardStocks {
  toy?: ToyStocks;
}
