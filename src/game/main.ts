import Phaser from "phaser";
import { BootScene } from "./scenes/BootScene";
import { SpaceScene } from "./scenes/SpaceScene";
import { HomeScene } from "./scenes/HomeScene";

export function startGame() {
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: "app",
    backgroundColor: "#000000",
    scale: {
      mode: Phaser.Scale.FIT,          // good for mobile + desktop landscape
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 1280,
      height: 720,
    },
    fps: {
      target: 60,
      forceSetTimeOut: true,
    },
    scene: [BootScene, SpaceScene, HomeScene],
  };

  new Phaser.Game(config);
}
