import Phaser from "phaser";

type Mode = "auto" | "tap";

export class HomeScene extends Phaser.Scene {
  private bgRect?: Phaser.GameObjects.Rectangle;

  private rotateOverlay?: Phaser.GameObjects.Container;
  private rotateBg?: Phaser.GameObjects.Rectangle;
  private rotateText?: Phaser.GameObjects.Text;

  constructor() {
    super("HomeScene");
  }

  preload() {
    // Title image (your homepage artwork)
    this.load.image("home_title", "/assets/ui/home_title.webp");
  }
  private getMutedPref(): boolean {
    try {
      return localStorage.getItem("tir_muted") === "1";
    } catch {
      return false;
    }
  }

  private async setMutedPref(muted: boolean) {
    try {
      localStorage.setItem("tir_muted", muted ? "1" : "0");
    } catch {
      // ignore
    }
    this.setGameMuted(muted);

    if (!muted) {
      await this.unlockAudio();
    }
  }

  create() {
    const { width, height } = this.scale;

    // Apply persisted sound preference
    this.setGameMuted(this.getMutedPref());

    // Black background
    this.bgRect = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 1);
    this.bgRect.setDepth(0);

    // Sound toggle (top-right)
    const soundBtn = this.add
      .text(width - 24, 24, this.sound.mute ? "🔇" : "🔊", {
        fontFamily: "system-ui, Arial",
        fontSize: "46px",
        color: "#ffffff",
        stroke: "#000000",
        strokeThickness: 8,
      })
      .setOrigin(1, 0)
      .setDepth(9999)
      .setInteractive({ useHandCursor: true });

    // Larger hit area (kid-friendly)
    const hit = this.add
      .rectangle(width - 24 - 32, 24 + 32, 84, 84, 0x000000, 0)
      .setDepth(9998)
      .setInteractive({ useHandCursor: true });

    hit.on("pointerdown", async () => {
      await this.setMutedPref(!this.sound.mute);
      soundBtn.setText(this.sound.mute ? "🔇" : "🔊");
    });

    // Title
    const titleY = height * 0.34;

    if (this.textures.exists("home_title")) {
      const title = this.add.image(width / 2, titleY, "home_title");
      const maxW = width * 0.82;
      const scale = Math.min(maxW / title.width, 1);
      title.setScale(scale);
    } else {
      this.add
        .text(width / 2, titleY, "Ten in the Rocket", {
          fontFamily: "system-ui, Arial",
          fontSize: "64px",
          color: "#ffffff",
          stroke: "#000000",
          strokeThickness: 10,
        })
        .setOrigin(0.5);
    }

    // Helper line
    this.add
      .text(width / 2, height * 0.52, "Choose how you want to play", {
        fontFamily: "system-ui, Arial",
        fontSize: "28px",
        color: "rgba(255,255,255,0.9)",
      })
      .setOrigin(0.5);

    // Buttons
    const btnW = Math.min(720, width * 0.82);
    const btnH = Math.min(110, height * 0.14);
    const gap = Math.max(22, height * 0.03);
    const baseY = height * 0.64;

    const autoBtn = this.makeBigButton({
      x: width / 2,
      y: baseY,
      w: btnW,
      h: btnH,
      title: "▶ Let It Play",
      subtitle: "Story goes on its own • Stars react as you fly",
      mode: "auto",
    });

    const tapBtn = this.makeBigButton({
      x: width / 2,
      y: baseY + btnH + gap,
      w: btnW,
      h: btnH,
      title: "👆 I Want to Tap!",
      subtitle: "Tap stars, rocket, and planets • You decide",
      mode: "tap",
    });

    // Gentle breathing pulse
    this.tweens.add({
      targets: [autoBtn, tapBtn],
      scale: { from: 1, to: 1.02 },
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
      delay: 250,
    });

    // Rotate overlay
    this.createRotateOverlay();
    this.updateOrientationUI();

    const onResize = (gameSize: Phaser.Structs.Size) => {
    this.onResize(gameSize.width, gameSize.height);
    this.updateOrientationUI();
  };

  this.scale.on("resize", onResize);

  // ✅ important: prevent resize firing after scene shutdown
  this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    this.scale.off("resize", onResize);
  });
  }

  private makeBigButton(args: {
    x: number;
    y: number;
    w: number;
    h: number;
    title: string;
    subtitle: string;
    mode: Mode;
  }) {
    const { x, y, w, h, title, subtitle, mode } = args;

    const container = this.add.container(x, y);

    const bg = this.add.graphics();
    const radius = Math.floor(h * 0.35);

    // Outer glow ring
    bg.fillStyle(0xffffff, 0.12);
    bg.fillRoundedRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, radius + 8);

    // Main pill
    bg.fillStyle(0x0b1020, 0.78);
    bg.lineStyle(3, 0xffffff, 0.45);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, radius);
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, radius);

    const titleText = this.add
      .text(-w / 2 + 28, -12, title, {
        fontFamily: "system-ui, Arial",
        fontSize: "40px",
        color: "#ffffff",
      })
      .setOrigin(0, 0.5);

    const subText = this.add
      .text(-w / 2 + 30, 28, subtitle, {
        fontFamily: "system-ui, Arial",
        fontSize: "22px",
        color: "rgba(255,255,255,0.8)",
      })
      .setOrigin(0, 0.5);

    const hit = this.add
      .rectangle(0, 0, w, h, 0x000000, 0)
      .setInteractive({ useHandCursor: true });

    container.add([bg, titleText, subText, hit]);

    hit.on("pointerover", () => {
      this.tweens.add({ targets: container, scale: 1.06, duration: 140, ease: "Sine.easeOut" });
    });

    hit.on("pointerout", () => {
      this.tweens.add({ targets: container, scale: 1.0, duration: 160, ease: "Sine.easeOut" });
    });

    hit.on("pointerdown", () => {
      this.tweens.add({ targets: container, scale: 0.98, duration: 80, ease: "Sine.easeOut" });
      if (mode === "auto") {
        void this.startAutoModeMusic();
      }
    });

    hit.on("pointerup", () => {
      if (mode !== "auto") {
        this.stopAutoModeMusic();
      }

      this.tweens.add({
        targets: container,
        scale: 1.03,
        duration: 90,
        yoyo: true,
        ease: "Sine.easeOut",
        onComplete: () => this.startGame(mode),
      });
    });

    return container;
  }

  private startGame(mode: Mode) {
    if (mode === "auto") {
      void this.startAutoModeMusic();
    } else {
      this.stopAutoModeMusic();
    }
    this.scene.start("SpaceScene", { mode });
  }

  private async startAutoModeMusic() {
    if (this.sound.mute) return;
    await this.unlockAudio();

    const existing = this.sound.get("instrumentalRocket");
    const music =
      existing ??
      this.sound.add("instrumentalRocket", {
        loop: true,
        volume: 0.55,
      });

    if (!music.isPlaying) {
      music.play();
    }
  }

  private stopAutoModeMusic() {
    const music = this.sound.get("instrumentalRocket");
    if (music?.isPlaying) {
      music.stop();
    }
  }

  private setGameMuted(muted: boolean) {
    if (typeof this.sound.setMute === "function") {
      this.sound.setMute(muted);
    } else {
      this.sound.mute = muted;
    }
  }

  private async unlockAudio() {
    const ctx: AudioContext | undefined = (this.sound as any)?.context;
    if (ctx && ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        // ignore
      }
    }

    if (ctx && ctx.state === "running") {
      (this.sound as any).locked = false;
      (this.sound as any).unlocked = true;
    }
  }

  private createRotateOverlay() {
    const { width, height } = this.scale;

    // Apply persisted sound preference
    this.setGameMuted(this.getMutedPref());

    this.rotateBg = this.add
      .rectangle(width / 2, height / 2, width, height, 0x000000, 0.75)
      .setDepth(999);

    this.rotateText = this.add
      .text(width / 2, height / 2, "Please rotate your device", {
        fontFamily: "system-ui, Arial",
        fontSize: "42px",
        color: "#ffffff",
        align: "center",
      })
      .setOrigin(0.5)
      .setDepth(1000);

    this.rotateOverlay = this.add.container(0, 0, [this.rotateBg, this.rotateText]).setVisible(false);
  }

  private updateOrientationUI() {
    const isPortrait = this.scale.height > this.scale.width;
    this.rotateOverlay?.setVisible(isPortrait);
  }

  private onResize(w: number, h: number) {
  if (this.bgRect && this.bgRect.active) {
    this.bgRect.setPosition(w / 2, h / 2);
    this.bgRect.setSize(w, h);
  }

  if (this.rotateBg && this.rotateBg.active) {
    this.rotateBg.setPosition(w / 2, h / 2);
    this.rotateBg.setSize(w, h);
  }

  if (this.rotateText && this.rotateText.active) {
    this.rotateText.setPosition(w / 2, h / 2);
  }
}
}
