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
        this.TOYS = this.game.gamedatas.TOYS;
    }
    build() {
        const { players, deckCount } = this.game.gamedatas;
        const manager = new BgaCards.Manager({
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
                this.bga.gameui.addTooltip(element.id, this.bga.gameui.format_string(_("${colorLabel} ¥${value}"), {
                    colorLabel: _(colorLabel),
                    value: value.toString(),
                }), "");
            },
            setupBackDiv: ({}, element) => {
                element.style.backgroundImage = `url(${this.bga.images.getImgUrl(`toys/toy_0.jpg`)})`;
            },
        });
        const stocks = {
            hand: new BgaCards.LineStock(manager, document.getElementById("gch_hand"), {
                gap: "12px",
                sort: BgaCards.sort("type_arg"),
                autoPlace: ({ location, location_arg }) => {
                    return (location === "hand" &&
                        location_arg === this.bga.players.getCurrentPlayerId());
                },
            }),
            discard: new BgaCards.DiscardDeck(manager, document.getElementById("gch_discard"), {
                autoPlace: ({ location }) => {
                    return location === "discard";
                },
            }),
            deck: new BgaCards.Deck(manager, document.getElementById("gch_deck"), {
                selectableCardStyle: { outlineSize: 4 },
                cardNumber: deckCount,
            }),
            byPlayer: {},
        };
        this.game.keysToNumbers(players).forEach((playerId) => {
            stocks.byPlayer[playerId] = {
                board: new BgaCards.LineStock(manager, document.getElementById(`gch_board-${playerId}`), {
                    center: false,
                    gap: "16px",
                    selectableCardStyle: {
                        outlineSize: 4,
                    },
                    autoPlace: ({ location, location_arg }) => {
                        return location === "board" && location_arg === playerId;
                    },
                }),
                collection: new BgaCards.LineStock(manager, document.getElementById(`gch_collection-${playerId}`), {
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
                }),
            };
        });
        this.game.managers.toys = manager;
        this.game.stocks.toys = stocks;
    }
    async setup() {
        this.build();
        const { managers, gamedatas } = this.game;
        const { hand, publicToyCards } = gamedatas;
        managers.toys.placeCards(hand);
        managers.toys.placeCards(publicToyCards);
    }
}

class State {
    constructor(game) {
        this.game = game;
        this.bga = this.game.bga;
    }
    onEnteringState(args, isCurrentPlayerActive) {
        this.game.attachRegisteredTooltips();
    }
    onPlayerActivationChange(args, isCurrentPlayerActive) { }
    onLeavingState(args, isCurrentPlayerActive) {
        this.game.disableAllStocks();
    }
    restoreButtons(args) { }
    async notif_nextTrick(notif) {
        const { cards } = notif;
        const { discard } = this.game.stocks.toys;
        await discard.addCards(cards, null, true);
    }
    async notif_drawPersonal(notif) {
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
    async notif_reshuffleCards(notif) {
        const { cards } = notif;
        const { deck } = this.game.stocks.toys;
        const promises = [];
        cards.forEach((card) => {
            promises.push(this.game.managers.toys.removeCard(card, {
                slideTo: document.getElementById("gch_deck"),
            }));
        });
        await Promise.all(promises);
        await deck.shuffle();
        await this.bga.gameui.wait(1000);
    }
    async notif_newHand(notif) {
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
    async notif_eliminateFromRound(notif) {
        const { playerId, cards } = notif;
        const { discard } = this.game.stocks.toys;
        this.bga.gameui.disablePlayerPanel(playerId);
        await discard.addCards(cards, {
            fromElement: playerId === this.bga.players.getCurrentPlayerId()
                ? this.bga.playerPanels.getElement(playerId)
                : null,
        }, true);
    }
    async notif_reintegrateToRound(notif) {
        const { playerId } = notif;
        this.bga.gameui.enablePlayerPanel(playerId);
    }
    async notif_scoreToys() {
        await this.bga.gameui.wait(1000);
    }
    async notif_scoreMoney() {
        await this.bga.gameui.wait(1000);
    }
    async notif_setPlayerCounter(args) {
        const { playerId, name, inc } = args;
        if (name === "money" && inc < 0) {
            const { animation } = this.game.managers;
            const panelElement = this.bga.playerPanels.getElement(playerId);
            panelElement.insertAdjacentHTML("beforeend", `<div id="gch_coin" class="gch_coin"></div>`);
            const coinElement = document.getElementById("gch_coin");
            await animation.slideFloatingElement(coinElement, panelElement, document.getElementById("gch_machine"));
            coinElement?.remove();
            this.bga.sounds.play("coin");
        }
    }
}

class BuyCards extends State {
    constructor(game) {
        super(game);
    }
    onEnteringState(args, isCurrentPlayerActive) {
        super.onEnteringState(args, isCurrentPlayerActive);
        const { buyableCards, canDrawCard, mustBuy } = args;
        if (!mustBuy) {
            this.bga.statusBar.setTitle(isCurrentPlayerActive
                ? _("${you} may buy more cards")
                : _("${actplayer} may buy more cards"));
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
                this.bga.statusBar.addActionButton(_("buy"), () => {
                    this.bga.actions.performAction("actBuyCard", { cardId: card.id });
                }, {
                    autoclick: true,
                });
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
    onLeavingState(args, isCurrentPlayerActive) {
        super.onLeavingState(args, isCurrentPlayerActive);
    }
    restoreButtons(args) {
        super.restoreButtons(args);
        const { mustBuy } = args;
        if (!mustBuy) {
            this.bga.statusBar.addActionButton(_("pass"), () => {
                this.bga.actions.performAction("actFinish");
            }, { color: "secondary" });
        }
    }
    async notif_buyCard(notif) {
        const { card } = notif;
        await this.game.managers.toys.placeCard(card);
    }
    async notif_drawCard(notif) {
        const { playerId, card } = notif;
        const { byPlayer, deck } = this.game.stocks.toys;
        const { collection } = byPlayer[playerId];
        await collection.addCard(card, { fromStock: deck });
    }
}

class PlayerTurn extends State {
    constructor(game) {
        super(game);
    }
    onEnteringState(args, isCurrentPlayerActive) {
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
            this.bga.statusBar.addActionButton(_("confirm"), () => {
                this.bga.actions.performAction("actPlayCard", { cardId: card.id });
            }, {
                autoclick: true,
            });
        };
    }
    onLeavingState(args, isCurrentPlayerActive) {
        super.onLeavingState(args, isCurrentPlayerActive);
    }
    restoreButtons(args) {
        super.restoreButtons(args);
    }
    async notif_playCard(notif) {
        const { playerId, card } = notif;
        const { toys } = this.game.stocks;
        const { board } = toys.byPlayer[playerId];
        await board.addCard(card, {
            fromElement: this.bga.playerPanels.getElement(playerId),
        });
    }
}

class RefundCard extends State {
    constructor(game) {
        super(game);
    }
    onEnteringState(args, isCurrentPlayerActive) {
        super.onEnteringState(args, isCurrentPlayerActive);
        const playerId = this.bga.players.getCurrentPlayerId();
        if (!isCurrentPlayerActive) {
            return;
        }
        this.restoreButtons(args);
        const { byPlayer } = this.game.stocks.toys;
        const { collection } = byPlayer[playerId];
        collection.setSelectionMode("single", collection.getCards().filter(({ type }) => {
            return type !== "refund";
        }));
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
    onLeavingState(args, isCurrentPlayerActive) {
        super.onLeavingState(args, isCurrentPlayerActive);
    }
    restoreButtons(args) {
        super.restoreButtons(args);
        this.bga.statusBar.addActionButton(_("skip"), () => {
            this.bga.actions.performAction("actSkip");
        }, { color: "alert" });
    }
    async notif_refundCard(notif) {
        const { card } = notif;
        const { discard } = this.game.stocks.toys;
        await discard.addCard(card);
    }
    async notif_discardRefund(notif) {
        const { card } = notif;
        const { discard } = this.game.stocks.toys;
        await discard.addCard(card);
    }
    async notif_reshuffleRefund(notif) {
        const { card } = notif;
        const { discard } = this.game.stocks.toys;
        await discard.removeCard(card, {
            slideTo: document.getElementById("gch_deck"),
        });
    }
}

class BuyFromHand extends State {
    constructor(game) {
        super(game);
    }
    onEnteringState(args, isCurrentPlayerActive) {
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
            this.bga.statusBar.addActionButton(_("buy"), () => {
                this.bga.actions.performAction("actBuyCard", { cardId: card.id });
            }, {
                autoclick: true,
            });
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
    onLeavingState(args, isCurrentPlayerActive) {
        super.onLeavingState(args, isCurrentPlayerActive);
    }
    restoreButtons(args) {
        super.restoreButtons(args);
        this.bga.statusBar.addActionButton(_("pass"), () => {
            this.bga.actions.performAction("actFinish");
        }, { color: "secondary" });
    }
}

class Game {
    constructor(bga) {
        this.bga = bga;
        this._registeredCustomTooltips = {};
        this._attachedCustomTooltips = {};
        this._isLoadingLogsComplete = false;
    }
    setup(gamedatas) {
        const originalSetLoader = this.bga.gameui.setLoader.bind(this.bga.gameui);
        this.bga.gameui.setLoader = (imgProgress, logProgress) => {
            originalSetLoader(imgProgress, logProgress);
            if (!this._isLoadingLogsComplete && logProgress >= 100) {
                this._isLoadingLogsComplete = true;
                this.onLoadingLogsComplete();
            }
        };
        this.gamedatas = gamedatas;
        this.stocks = {};
        this.bga.gameArea.getElement().insertAdjacentHTML("beforeend", `<div id="gch_gameArea" class="gch_gameArea">
        <h2 id="gch_roundWrap" class="gch_roundWrap">
          ${this.bga.gameui.format_string(_("Round ${round}/3"), {
            round: `<span id="gch_roundCounter"></span>`,
        })}
          &nbsp;&middot;&nbsp;
          ${this.bga.gameui.format_string(_("Trick ${trick}"), {
            trick: `<span id="gch_trickCounter"></span>`,
        })}
        </h2>
        <div id="gch_hand" class="gch_hand"></div>
        <div id="gch_main" class="gch_main">
          <div id="gch_boards" class="gch_boards"></div>
          <div id="gch_decks" class="gch_decks">
            <div id="gch_machine" class="gch_machine"></div>
            <div id="gch_deck" class="gch_deck"></div>
            <div id="gch_discard" class="gch_discard"></div>
          </div>
        </div>
        <div id="gch_collections" class="gch_collections"></div>
      </div>`);
        this.bga.gameui.addTooltip("gch_machine", _("gachapon machine"), "");
        this.bga.gameui.addTooltip("gch_deck", _("draw pile"), "");
        this.bga.gameui.addTooltip("gch_discard", _("discard pile"), "");
        const { players, round, trick, playerCount, personalDeckCounts } = this.gamedatas;
        const roundCounter = new ebg.counter();
        roundCounter.create("gch_roundCounter", {
            value: round,
            tableCounter: "round",
        });
        const trickCounter = new ebg.counter();
        trickCounter.create("gch_trickCounter", {
            value: trick,
            tableCounter: "trick",
        });
        this.counters = {
            round: roundCounter,
            trick: trickCounter,
        };
        this.keysToNumbers(players).forEach((playerId) => {
            const isCurrentPlayer = playerId === this.bga.players.getActivePlayerId();
            const playerName = this.bga.players.getFormattedPlayerName(playerId);
            const { eliminatedFromRound } = this.bga.players.getPlayerById(playerId);
            if (eliminatedFromRound) {
                this.bga.gameui.disablePlayerPanel(playerId);
            }
            document.getElementById("gch_boards").insertAdjacentHTML("beforeend", `<div class="gch_boardContainer">
            <h3 class="gch_boardTitle">${playerName}</h3>
            <div id="gch_board-${playerId}" class="gch_board"></div>
          </div>`);
            if (playerCount === 2) {
                document
                    .getElementById(`gch_board-${playerId}`)
                    .classList.add("gch_board-expanded");
            }
            document.getElementById("gch_collections").insertAdjacentHTML(isCurrentPlayer ? "afterbegin" : "beforeend", `<div class="gch_collectionContainer">
          <h3 class="gch_collectionTitle">${playerName}</h3>
          <div id="gch_collection-${playerId}" class="gch_collection"></div>
        </div>`);
            const { money } = this.bga.players.getPlayerById(playerId);
            const panelElement = this.bga.playerPanels.getElement(playerId);
            panelElement.insertAdjacentHTML("beforeend", `<div id="gch_customPanel-${playerId}" class="gch_customPanel">
          <div id="gch_moneyWrap-${playerId}" class="gch_moneyWrap">
            <span id="gch_moneyCounter-${playerId}" class="gch_moneyCounter"></span>
          </div>
        </div>`);
            this.bga.gameui.addTooltip(`gch_moneyWrap-${playerId}`, _("money"), "");
            const moneyCounter = new ebg.counter();
            moneyCounter.create(`gch_moneyCounter-${playerId}`, {
                value: money,
                playerCounter: "money",
                playerId,
            });
            let personalDeckCounter = null;
            if (playerCount === 2) {
                document
                    .getElementById(`gch_customPanel-${playerId}`)
                    .insertAdjacentHTML("afterbegin", `<div id="gch_personalDeckWrap-${playerId}" class="gch_personalDeckWrap">
            <i id="gch_personalDeckIcon-${playerId}" class="gch_card"></i>
            <span id="gch_personalDeckCounter-${playerId}"></span>
            </div>`);
                this.bga.gameui.addTooltip(`gch_personalDeckWrap-${playerId}`, _("personal pile"), "");
                personalDeckCounter = new ebg.counter();
                personalDeckCounter.create(`gch_personalDeckCounter-${playerId}`, {
                    value: personalDeckCounts[playerId],
                    playerId,
                });
            }
            this.counters[playerId] = {
                money: moneyCounter,
                personalDeck: personalDeckCounter,
            };
        });
        this.managers = {
            animation: new BgaAnimations.Manager({
                animationsActive: () => this.bga.gameui.bgaAnimationsActive(),
            }),
            zoom: new BgaZoom.Manager({
                element: document.getElementById("gch_gameArea"),
                localStorageZoomKey: "bga-zoom_gachapontrick",
                defaultZoom: window.innerWidth <= 400 ? 0.5 : 1,
            }),
        };
        const _Toys = new Toys(this);
        _Toys.setup();
        this.registerStates();
        this.setupNotifications();
    }
    setupNotifications() {
        this.bga.notifications.setupPromiseNotifications({
            handlers: [new State(this), ...this.bga.states.getStateClasses()],
        });
    }
    registerStates() {
        const states = {
            PlayerTurn: new PlayerTurn(this),
            BuyCards: new BuyCards(this),
            RefundCard: new RefundCard(this),
            BuyFromHand: new BuyFromHand(this),
        };
        for (const stateName in states) {
            this.bga.states.register(stateName, states[stateName]);
        }
    }
    keysToNumbers(object) {
        return Object.keys(object).map((key) => {
            return Number(key);
        });
    }
    disableAllStocks() {
        Object.keys(this.stocks).forEach((component) => {
            const stocks = this.stocks[component];
            Object.keys(stocks).forEach((key) => {
                if (key === "byPlayer") {
                    return;
                }
                const stock = stocks[key];
                stock.setSelectionMode("none");
            });
            this.keysToNumbers(stocks.byPlayer).forEach((playerId) => {
                const playerStocks = stocks.byPlayer[playerId];
                Object.keys(playerStocks).forEach((key) => {
                    const stock = playerStocks[key];
                    stock.setSelectionMode("none");
                });
            });
        });
    }
    unselectAllStocks(excludedStocks) {
        Object.keys(this.stocks).forEach((component) => {
            const stocks = this.stocks[component];
            Object.keys(stocks).forEach((key) => {
                if (key === "byPlayer") {
                    return;
                }
                const stock = stocks[key];
                if (excludedStocks.includes(stock)) {
                    return;
                }
                stock.unselectAll(true);
            });
            this.keysToNumbers(stocks.byPlayer).forEach((playerId) => {
                const playerStocks = stocks.byPlayer[playerId];
                Object.keys(playerStocks).forEach((key) => {
                    const stock = playerStocks[key];
                    if (excludedStocks.includes(stock)) {
                        return;
                    }
                    stock.unselectAll(true);
                });
            });
        });
    }
    bgaFormatText(log, args) {
        try {
            Object.keys(args).forEach((key) => {
                if (key === "value" && args.card) {
                    const { type_arg: toyId } = args.card;
                    const backgroundImage = `url(${this.bga.images.getImgUrl(`toys/toy_${toyId}.jpg`)})`;
                    const tooltip = `<div class="gch_toyIcon gch_card" style="background-image: ${backgroundImage};"></div>`;
                    const uid = crypto.randomUUID();
                    args.value = `<span id="gch_${uid}" class="gch_tooltipAnchor">¥${args.value}</span>`;
                    this.registerCustomTooltip(`gch_${uid}`, tooltip);
                }
                if (key === "colorLabel") {
                    args.colorLabel = `<span class="gch_colorLog" style="color: ${args.colorLabel};">${_(args.colorLabel)}</span>`;
                }
            });
        }
        catch (error) {
            console.error(error);
        }
        return { log, args };
    }
    onLoadingLogsComplete() {
        this.attachRegisteredTooltips();
    }
    registerCustomTooltip(id, html) {
        this._registeredCustomTooltips[id] = html;
        return id;
    }
    attachRegisteredTooltips() {
        for (const id in this._registeredCustomTooltips) {
            let tooltip = this._registeredCustomTooltips[id];
            this.bga.gameui.addTooltipHtml(id, tooltip, 1000);
            this._attachedCustomTooltips[id] = tooltip;
        }
        this._registeredCustomTooltips = {};
    }
}

export { Game };
