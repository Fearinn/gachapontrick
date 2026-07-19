import { ToyCard, ToyStocks } from "../components/toys/Toys";
import { Game } from "../Game";
import { State } from "./State";

export class PlayerTurn extends State {
  constructor(game: Game) {
    super(game);
  }

  protected onEnteringState(args: Args, isCurrentPlayerActive: boolean): void {
    super.onEnteringState(args, isCurrentPlayerActive);

    if (!this.bga.players.isCurrentPlayerActive()) {
      return;
    }

    if (!this.game.stocks.toys) {
      console.error("Toy stocks missing");
      return;
    }

    const { playableCards } = args;

    const { hand } = this.game.stocks.toys;
    hand.setSelectionMode("single", playableCards);

    hand.onSelectionChange = (selection, card) => {
      this.bga.statusBar.removeActionButtons();

      if (selection.length === 0 || !card) {
        this.restoreButtons(args);
        return;
      }

      this.bga.statusBar.addActionButton(_("confirm"), () => {
        this.bga.actions.performAction("actPlayCard", { cardId: card.id });
      });
    };
  }

  protected onLeavingState(args: Args, isCurrentPlayerActive: boolean): void {
    super.onLeavingState(args, isCurrentPlayerActive);
  }

  protected restoreButtons(args: Args): void {
    super.restoreButtons(args);
  }

  public async notif_playCard(notif: { card: ToyCard }): Promise<void> {
    const { card } = notif;
    await this.game.managers.toys.placeCard(card);
  }
}

interface Args {
  playableCards: ToyCard[];
}
