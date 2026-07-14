class Game {
    constructor(bga) {
        this.bga = bga;
    }
    setup(gamedatas) {
        this.setupNotifications();
    }
    setupNotifications() {
        this.bga.notifications.setupPromiseNotifications({});
    }
}

export { Game };
