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

  protected onEnteringState(args: T, isCurrentPlayerActive: boolean): void {
    this.game.attachRegisteredTooltips();
  }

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

  public async notif_drawPersonal(notif: {
    playerId: number;
    nbr: number;
    cards: ToyCard[];
  }): Promise<void> {
    const { playerId, nbr, cards } = notif;

    const personalDeckCounter = this.game.counters[playerId].personalDeck;
    personalDeckCounter.incValue(-nbr);

    if (this.bga.players.getCurrentPlayerId() !== playerId) {
      return;
    }

    const { hand } = this.game.stocks.toys;
    await hand.addCards(cards, {
      fromElement: this.bga.playerPanels.getElement(playerId),
    });
  }

  public async notif_reshuffleCards(notif: {
    cards: ToyCard[];
  }): Promise<void> {
    const { cards } = notif;
    const { deck } = this.game.stocks.toys;

    const promises = [];

    cards.forEach((card) => {
      promises.push(
        this.game.managers.toys.removeCard(card, {
          slideTo: document.getElementById("gch_deck"),
        }),
      );
    });

    await Promise.all(promises);
    await deck.shuffle();
    await this.bga.gameui.wait(1000);
  }

  public async notif_newHand(notif: {
    cards: ToyCard[];
    deckCount: number;
    personalDeckCount: number;
  }): Promise<void> {
    const { cards, deckCount, personalDeckCount } = notif;
    const { hand, deck, byPlayer } = this.game.stocks.toys;

    await deck.setCardNumber(deckCount);

    await hand.addCards(cards, {
      fromElement: document.getElementById("gch_deck"),
    });

    if (personalDeckCount > 0) {
      this.game.keysToNumbers(byPlayer).forEach((playerId) => {
        const { personalDeck } = this.game.counters[playerId];
        personalDeck.setValue(personalDeckCount);
      });
    }
  }

  public async notif_eliminateFromRound(notif: {
    playerId: number;
    cards: ToyCard[];
  }): Promise<void> {
    const { playerId, cards } = notif;
    const { discard } = this.game.stocks.toys;

    this.bga.gameui.disablePlayerPanel(playerId);

    await discard.addCards(
      cards,
      {
        fromElement:
          playerId === this.bga.players.getCurrentPlayerId()
            ? this.bga.playerPanels.getElement(playerId)
            : null,
      },
      true,
    );
  }

  public async notif_reintegrateToRound(notif: {
    playerId: number;
  }): Promise<void> {
    const { playerId } = notif;
    this.bga.gameui.enablePlayerPanel(playerId);
  }

  public async notif_scoreToys(): Promise<void> {
    await this.bga.gameui.wait(1000);
  }

  public async notif_scoreMoney(): Promise<void> {
    await this.bga.gameui.wait(1000);
  }

  public async notif_setPlayerCounter(args: {
    playerId: number;
    name: "money";
    inc: number;
  }) {
    const { playerId, name, inc } = args;

    if (name === "money" && inc < 0) {
      const { animation } = this.game.managers;
      const panelElement = this.bga.playerPanels.getElement(playerId);

      panelElement.insertAdjacentHTML(
        "beforeend",
        `<div id="gch_coin" class="gch_coin"></div>`,
      );

      const coinElement = document.getElementById("gch_coin");

      await animation.slideFloatingElement(
        coinElement,
        panelElement,
        document.getElementById("gch_machine"),
      );

      coinElement?.remove();
      this.bga.sounds.play("coin");
    }
  }
}
