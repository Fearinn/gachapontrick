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
    this.game.disableAllStocks();
  }

  protected restoreButtons(args: T): void {}

  public async notif_nextTrick(notif: { cards: ToyCard[] }): Promise<void> {
    const { cards } = notif;
    const { discard } = this.game.stocks.toys;

    await discard.addCards(cards, null, true);
  }
}
