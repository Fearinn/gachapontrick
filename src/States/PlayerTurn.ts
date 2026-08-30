import { ToyCard } from "../components/toys/Toys";
import { Game } from "../Game";
import { State } from "./State";

export class PlayerTurn extends State {
  constructor(game: Game) {
    super(game);
  }

  protected onEnteringState(args: Args, isCurrentPlayerActive: boolean): void {
    super.onEnteringState(args, isCurrentPlayerActive);

    if (!isCurrentPlayerActive) {
      return;
    }

    const { playableCards } = args;

    const { hand } = this.game.stocks.toys;
    hand.setSelectionMode("single", playableCards);

    hand.onSelectionChange = (selection, card) => {
      this.bga.statusBar.removeActionButtons();

      if (selection.length === 0) {
        this.restoreButtons(args);
        return;
      }

      this.bga.statusBar.addActionButton(
        _("confirm"),
        () => {
          this.bga.actions.performAction("actPlayCard", { cardId: card.id });
        },
        {
          autoclick: true,
        },
      );
    };
  }

  protected onLeavingState(args: Args, isCurrentPlayerActive: boolean): void {
    super.onLeavingState(args, isCurrentPlayerActive);
  }

  protected restoreButtons(args: Args): void {
    super.restoreButtons(args);
  }

  public async notif_playCard(notif: {
    playerId: number;
    card: ToyCard;
  }): Promise<void> {
    const { playerId, card } = notif;
    const { toys } = this.game.stocks;
    const { board } = toys.byPlayer[playerId];

    await board.addCard(card, {
      fromElement: this.bga.playerPanels.getElement(playerId),
    });
  }
}

interface Args {
  playableCards: ToyCard[];
}
