import { ToyCard } from "../components/toys/Toys";
import { Game } from "../Game";
import { State } from "./State";

export class BuyFromHand extends State {
  constructor(game: Game) {
    super(game);
  }

  protected onEnteringState(args: Args, isCurrentPlayerActive: boolean): void {
    super.onEnteringState(args, isCurrentPlayerActive);
    const { buyableCards, canDrawCard } = args;

    if (!isCurrentPlayerActive) {
      return;
    }

    this.restoreButtons(args);

    const { hand, deck } = this.game.stocks.toys;
    hand.setSelectionMode("single", buyableCards);

    hand.onSelectionChange = (selection, card) => {
      this.bga.statusBar.removeActionButtons();

      if (selection.length === 0) {
        this.restoreButtons(args);
        return;
      }

      this.game.unselectAllStocks([hand]);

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

    this.bga.statusBar.addActionButton(
      _("pass"),
      () => {
        this.bga.actions.performAction("actFinish");
      },
      { color: "secondary" },
    );
  }
}

interface Args {
  buyableCards: ToyCard[];
  canDrawCard: boolean;
}
