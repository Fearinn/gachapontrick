import { ToyCard } from "../components/toys/Toys";
import { Game } from "../Game";
import { State } from "./State";

export class BuyCards extends State {
  constructor(game: Game) {
    super(game);
  }

  protected onEnteringState(args: Args, isCurrentPlayerActive: boolean): void {
    super.onEnteringState(args, isCurrentPlayerActive);
    const { buyableCards, canDrawCard, mustBuy } = args;

    if (!mustBuy) {
      this.bga.statusBar.setTitle(
        isCurrentPlayerActive
          ? _("${you} may buy more cards")
          : _("${actplayer} may buy more cards"),
      );
    }

    if (!isCurrentPlayerActive) {
      return;
    }

    this.restoreButtons(args);
    const { byPlayer, deck } = this.game.stocks.toys;

    this.game.keysToNumbers(byPlayer).forEach((playerId) => {
      const { board } = byPlayer[playerId];
      board.setSelectionMode("single", buyableCards);

      board.onSelectionChange = (selection, card) => {
        this.bga.statusBar.removeActionButtons();

        if (selection.length === 0) {
          this.restoreButtons(args);
          return;
        }

        this.game.unselectAllStocks([board]);

        this.bga.statusBar.addActionButton(
          _("buy"),
          () => {
            this.bga.actions.performAction("actBuyCard", { cardId: card.id });
          },
          {
            autoclick: true,
          },
        );
      };
    });

    if (canDrawCard) {
      deck.setSelectionMode("single");
      deck.onSelectionChange = (selection) => {
        this.bga.statusBar.removeActionButtons();

        if (selection.length === 0) {
          this.restoreButtons(args);
          return;
        }

        this.game.unselectAllStocks([deck]);

        this.bga.statusBar.addActionButton(_("buy and pass"), () => {
          this.bga.actions.performAction("actDrawCard");
        });
      };
    }
  }

  protected onLeavingState(args: Args, isCurrentPlayerActive: boolean): void {
    super.onLeavingState(args, isCurrentPlayerActive);
  }

  protected restoreButtons(args: Args): void {
    super.restoreButtons(args);
    const { mustBuy } = args;

    if (!mustBuy) {
      this.bga.statusBar.addActionButton(
        _("pass"),
        () => {
          this.bga.actions.performAction("actFinish");
        },
        { color: "secondary" },
      );
    }
  }

  public async notif_buyCard(notif: { card: ToyCard }): Promise<void> {
    const { card } = notif;
    await this.game.managers.toys.placeCard(card);
  }

  public async notif_drawCard(notif: {
    playerId: number;
    card: ToyCard;
  }): Promise<void> {
    const { playerId, card } = notif;
    const { byPlayer, deck } = this.game.stocks.toys;

    const { collection } = byPlayer[playerId];
    await collection.addCard(card, { fromStock: deck });
  }
}

interface Args {
  mustBuy: boolean;
  buyableCards: ToyCard[];
  canDrawCard: boolean;
}
