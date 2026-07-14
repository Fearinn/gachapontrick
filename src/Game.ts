export class Game {
  public bga: Bga<GachaponTrickPlayer, GachaponTrickGamedatas>;
  private gamedatas: GachaponTrickGamedatas;

  constructor(bga: Bga<GachaponTrickPlayer, GachaponTrickGamedatas>) {
    this.bga = bga;
  }

  setup(gamedatas: GachaponTrickGamedatas) {
    this.setupNotifications();
  }

  setupNotifications() {
    this.bga.notifications.setupPromiseNotifications({});
  }
}

export interface GachaponTrickGamedatas extends Gamedatas<GachaponTrickPlayer> {}

export interface GachaponTrickPlayer extends Player {}
