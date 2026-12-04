import { Game } from "../../Game";
import { BgaCards } from "../../libs";
import { Card, Cards } from "../Cards";
import {
  Manager as CardManager,
  Deck,
  DiscardDeck,
  LineStock,
} from "../../../bga-cards";

export class Toys extends Cards {
  protected readonly TOYS: ToyDatas["TOYS"];

  constructor(game: Game) {
    super(game);
    this.TOYS = this.game.gamedatas.TOYS;
  }

  private build(): void {
    const { players, deckCount } = this.game.gamedatas;

    const manager = new BgaCards.Manager<ToyCard>({
      animationManager: this.game.managers.animation,
      type: "gch_toy",
      cardHeight: 247,
      cardWidth: 159,
      cardBorderRadius: "12px",
      selectableCardStyle: {
        outlineSize: 0,
        outlineColor: "darkorchid",
      },
      isCardVisible: ({ type_arg: toyId }) => {
        return !!toyId;
      },
      setupDiv: ({}, element) => {
        element.classList.add("gch_card");
      },
      setupFrontDiv: ({ type_arg: toyId }, element) => {
        if (!toyId) {
          return;
        }

        element.style.backgroundImage = `url(${this.bga.images.getImgUrl(`toys/toy_${toyId}.jpg`)})`;

        if (toyId === 50) {
          this.bga.gameui.addTooltip(element.id, _("Refund card"), "");
          return;
        }

        const { colorLabel, value } = this.TOYS[toyId];

        this.bga.gameui.addTooltip(
          element.id,
          this.bga.gameui.format_string(_("${colorLabel} ¥${value}"), {
            colorLabel: _(colorLabel),
            value: value.toString(),
          }),
          "",
        );
      },
      setupBackDiv: ({}, element) => {
        element.style.backgroundImage = `url(${this.bga.images.getImgUrl(`toys/toy_0.jpg`)})`;
      },
    });

    const stocks: ToyStocks = {
      hand: new BgaCards.LineStock(
        manager,
        document.getElementById("gch_hand"),
        {
          gap: "12px",
          sort: BgaCards.sort("type_arg"),
          autoPlace: ({ location, location_arg }) => {
            return (
              location === "hand" &&
              location_arg === this.bga.players.getCurrentPlayerId()
            );
          },
        },
      ),
      discard: new BgaCards.DiscardDeck(
        manager,
        document.getElementById("gch_discard"),
        {
          autoPlace: ({ location }) => {
            return location === "discard";
          },
        },
      ),
      deck: new BgaCards.Deck(manager, document.getElementById("gch_deck"), {
        selectableCardStyle: { outlineSize: 4 },
        cardNumber: deckCount,
      }),
      byPlayer: {},
    };

    this.game.keysToNumbers(players).forEach((playerId) => {
      stocks.byPlayer[playerId] = {
        board: new BgaCards.LineStock(
          manager,
          document.getElementById(`gch_board-${playerId}`),
          {
            center: false,
            gap: "16px",
            selectableCardStyle: {
              outlineSize: 4,
            },
            autoPlace: ({ location, location_arg }) => {
              return location === "board" && location_arg === playerId;
            },
          },
        ),
        collection: new BgaCards.LineStock(
          manager,
          document.getElementById(`gch_collection-${playerId}`),
          {
            center: false,
            autoPlace: ({ location, location_arg }) => {
              return location === "collection" && location_arg === playerId;
            },
            sort: (a, b) => {
              if (a.type === "refund") {
                return 1;
              }

              if (b.type === "refund") {
                return -1;
              }

              return a.type.localeCompare(b.type);
            },
          },
        ),
      };
    });

    this.game.managers.toys = manager;
    this.game.stocks.toys = stocks;
  }

  public async setup(): Promise<void> {
    this.build();

    const { managers, gamedatas } = this.game;
    const { hand, publicToyCards } = gamedatas;

    managers.toys.placeCards(hand);
    managers.toys.placeCards(publicToyCards);
  }
}

export interface ToyCard extends Card {
  type: TOY["figure"];
  type_arg: number;
  location: "deck" | "hand" | "discard" | "board" | "collection" | "refund";
}

export interface TOY {
  id: number;
  suit: number;
  figure:
    | "robot"
    | "ghost"
    | "moto"
    | "hipo"
    | "cat"
    | "statue"
    | "frog"
    | "refund";
  colorLabel: string;
  value: number;
}

export interface ToyDatas {
  publicToyCards: ToyCard[];
  hand: ToyCard[];
  deckCount: number;
  personalDeckCounts: Record<number, number>;
  TOYS: Record<number, TOY>;
}

export interface ToyManager extends CardManager<ToyCard> {}

export interface ToyStocks {
  hand: LineStock<ToyCard>;
  discard: DiscardDeck<ToyCard>;
  deck: Deck<ToyCard>;
  byPlayer: {
    [playerId: number]: {
      board: LineStock<ToyCard>;
      collection: LineStock<ToyCard>;
    };
  };
}
