import { ToyCard } from "../components/toys/Toys";
import { Game } from "../Game";
import { State } from "./State";

export class RefundCard extends State {
  constructor(game: Game) {
    super(game);
  }

  protected onEnteringState(args: Args, isCurrentPlayerActive: boolean): void {
    super.onEnteringState(args, isCurrentPlayerActive);
    const playerId = this.bga.players.getCurrentPlayerId();

    if (!isCurrentPlayerActive) {
      return;
    }

    this.restoreButtons(args);

    const { byPlayer } = this.game.stocks.toys;
    const { collection } = byPlayer[playerId];

    collection.setSelectionMode(
      "single",
      collection.getCards().filter(({ type }) => {
        return type !== "refund";
      }),
    );

    collection.onSelectionChange = (selection, { id: cardId }) => {
      this.bga.statusBar.removeActionButtons();

      if (selection.length === 0) {
        this.restoreButtons(args);
        return;
      }

      this.bga.statusBar.addActionButton(_("refund"), () => {
        this.bga.actions.performAction("actRefundCard", { cardId });
      });
    };
  }

  protected onLeavingState(args: Args, isCurrentPlayerActive: boolean): void {
    super.onLeavingState(args, isCurrentPlayerActive);
  }

  protected restoreButtons(args: Args): void {
    super.restoreButtons(args);

    this.bga.statusBar.addActionButton(
      _("skip"),
      () => {
        this.bga.actions.performAction("actSkip");
      },
      { color: "alert" },
    );
  }

  public async notif_refundCard(notif: { card: ToyCard }): Promise<void> {
    const { card } = notif;
    const { discard } = this.game.stocks.toys;

    await discard.addCard(card);
  }

  public async notif_discardRefund(notif: { card: ToyCard }): Promise<void> {
    const { card } = notif;
    const { discard } = this.game.stocks.toys;

    await discard.addCard(card);
  }

  public async notif_reshuffleRefund(notif: { card: ToyCard }): Promise<void> {
    const { card } = notif;
    const { discard } = this.game.stocks.toys;

    await discard.removeCard(card, {
      slideTo: document.getElementById("gch_deck"),
    });
  }
}

interface Args {}
