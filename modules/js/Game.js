const BgaAnimations = await globalThis.importEsmLib("bga-animations", "1.x");
const BgaCards = await globalThis.importEsmLib("bga-cards", "1.x");
const BgaZoom = await globalThis.importEsmLib("bga-zoom", "1.x");

class Cards {
    constructor(game) {
        this.game = game;
        this.bga = this.game.bga;
    }
}

class Toys extends Cards {
    constructor(game) {
        super(game);
    }
    build() {
        const manager = new BgaCards.Manager({
            animationManager: this.game.managers.animation,
            type: "gch_toy",
            cardHeight: 247,
            cardWidth: 159,
            cardBorderRadius: "12px",
            isCardVisible: ({ type_arg: toyId }) => {
                return !!toyId;
            },
            setupDiv: ({}, element) => {
                element.classList.add("gch_card");
            },
            setupFrontDiv: ({ type_arg: toyId }, element) => {
                element.style.backgroundImage = `url(${this.bga.images.getImgUrl(`toys/toy_${toyId}.jpg`)})`;
            },
        });
        const stocks = {
            hand: new BgaCards.LineStock(manager, document.getElementById("gch_hand"), {
                sort: BgaCards.sort("type_arg"),
                autoPlace: ({ location, location_arg }) => {
                    return (location === "hand" &&
                        location_arg === this.bga.players.getCurrentPlayerId());
                },
            }),
        };
        this.game.managers.toy = manager;
        this.game.stocks.toy = stocks;
    }
    async setup() {
        this.build();
        const { managers, gamedatas } = this.game;
        const { hand } = gamedatas;
        managers.toy.placeCards(hand);
    }
}

class Game {
    constructor(bga) {
        this.bga = bga;
    }
    setup(gamedatas) {
        this.gamedatas = gamedatas;
        this.stocks = {};
        this.bga.gameArea.getElement().insertAdjacentHTML("beforeend", `<div id="gch_gameArea" class="gch_gameArea">
        <div id="gch_main" class="gch_main"></div>
        <div id="gch_hand" class="gch_hand"></div>
      </div>`);
        this.managers = {
            animation: new BgaAnimations.Manager({
                animationsActive: () => this.bga.gameui.bgaAnimationsActive(),
            }),
            zoom: new BgaZoom.Manager({
                element: document.getElementById("gch_gameArea"),
                localStorageZoomKey: "bga-zoom_gachapontrick",
            }),
        };
        const _Toys = new Toys(this);
        _Toys.setup();
    }
    setupNotifications() {
        this.bga.notifications.setupPromiseNotifications({});
    }
}

export { Game };
