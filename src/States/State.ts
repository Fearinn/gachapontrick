import { CardStock } from "../../bga-cards";
import { ToyCard } from "../components/toys/Toys";
import { Game } from "../Game";

export class State<T = Record<string, any>> {
  protected readonly game: Game;
  protected readonly bga: Bga;

  constructor(game: Game) {
    this.game = game;
    this.bga = this.game.bga;
  }

  protected onEnteringState(args: T, isCurrentPlayerActive: boolean): void {}

  protected onPlayerActivationChange(
    args: T,
    isCurrentPlayerActive: boolean,
  ): void {}

  protected onLeavingState(args: T, isCurrentPlayerActive: boolean): void {
    this.disableAllStocks();
  }

  protected restoreButtons(args: T): void {}

  protected disableAllStocks(): void {
    Object.keys(this.game.stocks).forEach((component) => {
      const stocks = this.game.stocks[component];

      Object.keys(stocks).forEach((key) => {
        if (key === "byPlayer") {
          return;
        }

        (stocks[key] as CardStock<ToyCard>).setSelectionMode("none");
      });

      this.game.keysToNumbers(stocks.byPlayer).forEach((playerId) => {
        const playerStocks = stocks.byPlayer[playerId];

        Object.keys(playerStocks).forEach((key) => {
          (playerStocks[key] as CardStock<ToyCard>).setSelectionMode("none");
        });
      });
    });
  }
}
