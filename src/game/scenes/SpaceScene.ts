import Phaser from "phaser";

type Star = {
  sprite: Phaser.GameObjects.Image;
  speed: number;
};

type ParkedWorld = {
  planetKey: string;
  planet: Phaser.GameObjects.Image;
  astronautKey: string;
  astronaut: Phaser.GameObjects.Image;
};

type Mode = "auto" | "tap";

const ASTRONAUT_CAST = [
  { id: "blue", half: "astro_blue_half", full: "astro_blue_full" },
  { id: "yellow", half: "astro_yellow_half", full: "astro_yellow_full" },
  { id: "red", half: "astro_red_half", full: "astro_red_full" },
  { id: "orange", half: "astro_orange_half", full: "astro_orange_full" },
  { id: "green", half: "astro_green_half", full: "astro_green_full" },
  { id: "pink", half: "astro_pink_half", full: "astro_pink_full" },
  { id: "purple", half: "astro_purple_half", full: "astro_purple_full" },
  { id: "gold", half: "astro_gold_half", full: "astro_gold_full" },
  { id: "neon", half: "astro_neon_half", full: "astro_neon_full" },
  {
    id: "silver",
    halfSad: "astro_silver_half_sad",
    halfHappy: "astro_silver_half_happy",
    full: "astro_silver_full_happy",
  },
];

const SILVER_COACH_LINES: Record<number, string> = {
  10: "Go discover and have fun!",
  9: "This rocket’s cheering for you!",
  8: "Go shine — I can’t wait to hear your story.",
  7: "I hope you have fun out there.",
  6: "Stay safe! The rocket feels bigger now…",
  5: "Wow… it’s getting quieter in here.",
  4: "Bye. Hmm...I can hear my own thoughts now…",
  3: "I wonder how my friends are doing.",
  2: "It’s too quiet in here…",
  1: "I’m lonely… I miss everyone.",
};

export class SpaceScene extends Phaser.Scene {
  private static readonly SOUND_KEY = "tir_muted";

  private mode: Mode = "auto";

  private whistleSound?: Phaser.Sound.BaseSound;
  private backgroundMusic?: Phaser.Sound.BaseSound;

  private rocket!: Phaser.GameObjects.Container;
  private rocketBody!: Phaser.GameObjects.Image;
  private rocketFlame!: Phaser.GameObjects.Image;
  private rocketHatch!: Phaser.GameObjects.Image;
  private rocketGlass!: Phaser.GameObjects.Graphics;
  private rocketWindowFrame!: Phaser.GameObjects.Image;
  private rocketAstronaut!: Phaser.GameObjects.Image;

  private starsFar: Star[] = [];
  private starsNear: Star[] = [];

  private rhymeText!: Phaser.GameObjects.Text;
  private silverCoachSprite?: Phaser.GameObjects.Image;
  private silverCoachText!: Phaser.GameObjects.Text;

  // Tap pacing: let kids see the planet + astronaut before it hides + Next appears
  private TAP_POST_LAND_VIEW_MS = 1200;

  // Silver “who is he?”: switch texture starting at count 5
  private SILVER_SWITCH_TO_MISSING_FRIENDS_AT = 5;

  private count = 10;
  private planetIndex = 0;
  private travelIndex = 0;
  private flybyIndex = 0;

  private parkedWorlds: ParkedWorld[] = [];
  private lonelyPlanet?: Phaser.GameObjects.Image;
  private silverRider?: Phaser.GameObjects.Image;

  private isRunningLoop = false;
  private isLandingInProgress = false;

  // Tap mode state
  private tapCanOpenHatch = false;
  private tapCanLaunch = false;
  private tapCanNext = false;
  private tapAwaiter?: { resolve: (() => void) | null };
  private tapNextBtn?: Phaser.GameObjects.Container;
  private starTapCooldownUntil = 0;
  // Tap flyby: let the kid see the wiggles STOP, then hold the reward
  private FLYBY_TAP_REWARD_HOLD_MS = 900; // tweak: 700–1200 feels good
  private readonly PLANET_BASE_SCALE = 0.42;

  // Random aliens (tap mode)
  private usedAliens = new Set<string>();

  // Hint tween bookkeeping
  private currentHintTarget?: any;

  private hatchClosedState = { x: 120, y: 220, rotation: 0 };
  private hatchOpenState = { x: 120, y: 260, rotation: Phaser.Math.DegToRad(70) };

  // Auto timing (keep your current feel)
  private TIMING = {
    line2Delay: 900,
    openHatchDelay: 4000,
    exitMomentDelay: 4200,
    postLandingHoldMs: 2500,
    planetLeadMs: 350,
    astronautLaunchMs: 900,
  };

  private planetKeys = [
    "planet_1",
    "planet_2",
    "planet_3",
    "planet_4",
    "planet_5",
    "planet_6",
    "planet_7",
    "planet_8",
    "planet_9",
    "planet_10",
  ];

  // Flyby pacing
  private flybyAlienEvery = 3;
  private flybyApproachMs = 1100;
  private flybyHoldMs = 1200;
  private flybyExitMs = 1400;

  // UFO cameo
  private ufoCameo?: Phaser.GameObjects.Image;
  private ufoCameoTimer?: Phaser.Time.TimerEvent;
  private ufoCameoActive = false;
  private ufoCameoStopRequested = false;

  constructor() {
    super("SpaceScene");
  }

  init(data?: { mode?: Mode }) {
    this.mode = data?.mode ?? "auto";
    this.resetRunState();
  }

  create() {
    const { width, height } = this.scale;

    // Background
    const bg = this.add.image(width / 2, height / 2, "bg_sky");
    bg.setDisplaySize(width, height);
    bg.setDepth(0);

    // Sound pref + buttons
    this.applySoundPreference();
    this.createOverlayButtons();

    // Stars
    this.starsFar = this.spawnStarField({
      key: "star_small",
      count: 10,
      minScale: 0.07,
      maxScale: 0.14,
      minAlpha: 0.45,
      maxAlpha: 0.9,
      minSpeed: 4,
      maxSpeed: 10,
      depth: 1,
    });

    this.starsNear = this.spawnStarField({
      key: "star_medium",
      count: 3,
      minScale: 0.1,
      maxScale: 0.22,
      minAlpha: 0.5,
      maxAlpha: 0.95,
      minSpeed: 16,
      maxSpeed: 30,
      depth: 2,
    });

    // Rocket
    this.createRocketRig(this.scale.width * 0.3, this.scale.height * 0.5);

    // UI text
    this.createRhymeUI();

    // Toy taps
    this.attachStarToyTaps();
    this.attachRocketToyTap();

    // Audio unlock / create sound
    this.initAudioOnce();
    this.syncAutoModeMusic();

    // Start mode
    if (this.mode === "auto") {
      this.startCountdownLoop();
      if (this.sound.locked) {
        this.rhymeText.setText("Tap once to enable sound 🔊");
        this.input.once("pointerdown", () => {
          if (this.rhymeText.text.includes("enable sound")) this.rhymeText.setText("");
        });
      }
    } else {
      this.startTapMode();
    }

    // Rotate overlay: only for mobile/touch (prevents laptop false positives)
    this.updateOrientationUI();

    // Resize
    this.scale.on("resize", (gameSize: Phaser.Structs.Size) => {
      const w = gameSize.width;
      const h = gameSize.height;
      bg.setPosition(w / 2, h / 2);
      bg.setDisplaySize(w, h);
      this.reboundStars(this.starsFar, w, h);
      this.reboundStars(this.starsNear, w, h);
      this.updateOrientationUI();
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.stopAutoModeMusic();
    });
  }

  update(_: number, delta: number) {
    const dt = delta / 1000;
    const w = this.scale.width;
    const h = this.scale.height;
    this.scrollStars(this.starsFar, dt, w, h);
    this.scrollStars(this.starsNear, dt, w, h);
  }

  // ----------------------------
  // Sound
  // ----------------------------
  private applySoundPreference() {
    try {
      const muted = localStorage.getItem(SpaceScene.SOUND_KEY) === "1";
      this.setGameMuted(muted);
    } catch {
      // ignore
    }
  }

  private async toggleSoundPreference() {
    const nextMuted = !this.sound.mute;
    this.setGameMuted(nextMuted);
    try {
      localStorage.setItem(SpaceScene.SOUND_KEY, nextMuted ? "1" : "0");
    } catch {
      // ignore
    }

    if (!nextMuted) {
      await this.unlockAudio();
    }

    this.syncAutoModeMusic();

    if (!nextMuted && this.mode === "tap") {
      this.playTapModeSfx();
    }
  }

  private initAudioOnce() {
    this.ensureSounds();

    const unlockAndCreate = async () => {
      await this.unlockAudio();
      this.syncAutoModeMusic();
    };

    if (this.sound.locked) {
      this.input.once("pointerdown", unlockAndCreate);
      this.input.once("pointerup", unlockAndCreate);
    } else {
      this.ensureSounds();
    }
  }

  private ensureSounds() {
    if (!this.whistleSound && this.sound.get("whistleSlide1") == null) {
      this.whistleSound = this.sound.add("whistleSlide1", { volume: 0.5 });
    } else if (!this.whistleSound) {
      this.whistleSound = this.sound.get("whistleSlide1") as Phaser.Sound.BaseSound;
    }

    if (!this.backgroundMusic && this.sound.get("instrumentalRocket") == null) {
      this.backgroundMusic = this.sound.add("instrumentalRocket", {
        loop: true,
        volume: 0.55,
      });
    } else if (!this.backgroundMusic) {
      this.backgroundMusic = this.sound.get("instrumentalRocket") as Phaser.Sound.BaseSound;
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

    this.ensureSounds();
  }

  private syncAutoModeMusic() {
    if (this.mode !== "auto") {
      this.stopAutoModeMusic();
      return;
    }

    if (!this.backgroundMusic) return;

    if (this.sound.mute) return;

    if (!this.backgroundMusic.isPlaying) {
      this.backgroundMusic.play();
    }
  }

  private playTapModeSfx() {
    if (this.sound.mute || !this.whistleSound) return;

    this.whistleSound.stop();
    this.whistleSound.play({ rate: Phaser.Math.FloatBetween(0.95, 1.05) });
  }

  private stopAutoModeMusic() {
    if (this.backgroundMusic?.isPlaying) {
      this.backgroundMusic.stop();
    }
  }

  // ----------------------------
  // Overlay buttons
  // ----------------------------
  private createOverlayButtons() {
    const pad = 28;
    const w = this.scale.width;

    const makeIcon = (x: number, y: number, label: string, onClick: () => void) => {
      const c = this.add.container(x, y).setDepth(10000).setScrollFactor(0);

      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.28);
      g.fillCircle(0, 0, 34);
      g.lineStyle(2, 0xffffff, 0.25);
      g.strokeCircle(0, 0, 34);

      const t = this.add
        .text(0, 0, label, {
          fontFamily: "system-ui, Arial",
          fontSize: "44px",
          color: "#ffffff",
          stroke: "#000000",
          strokeThickness: 8,
        })
        .setOrigin(0.5);

      const hit = this.add
        .rectangle(0, 0, 88, 88, 0x000000, 0)
        .setInteractive({ useHandCursor: true });

      c.add([g, t, hit]);
      c.setAlpha(0.9);

      hit.on("pointerover", () => c.setAlpha(1));
      hit.on("pointerout", () => c.setAlpha(0.9));
      hit.on("pointerdown", () => c.setScale(0.96));
      hit.on("pointerup", () => {
        c.setScale(1);
        onClick();
      });

      return { c, t };
    };

    const home = makeIcon(pad, pad, "🏠", () => this.exitToHome());
    const restart = makeIcon(w - pad, pad, "↻", () => this.restartStory());
    const sound = makeIcon(Math.floor(w / 2), pad, this.sound.mute ? "🔇" : "🔊", async () => {
      await this.toggleSoundPreference();
      sound.t.setText(this.sound.mute ? "🔇" : "🔊");
    });
    sound.c.getAt(2)?.removeAllListeners("pointerdown");
    sound.c.getAt(2)?.removeAllListeners("pointerup");
    sound.c.getAt(2)?.on("pointerdown", async () => {
      sound.c.setScale(0.96);
      await this.toggleSoundPreference();
      sound.t.setText(this.sound.mute ? "🔇" : "🔊");
    });
    sound.c.getAt(2)?.on("pointerup", () => {
      sound.c.setScale(1);
    });

    this.scale.on("resize", (size: Phaser.Structs.Size) => {
      restart.c.setPosition(size.width - pad, pad);
      home.c.setPosition(pad, pad);
      sound.c.setPosition(Math.floor(size.width / 2), pad);
    });
  }

  // ----------------------------
  // Rhyme UI
  // ----------------------------
  private createRhymeUI() {
    this.rhymeText = this.add.text(
      Math.floor(this.scale.width * 0.05),
      Math.floor(this.scale.height * 0.08),
      "",
      {
        fontFamily: "system-ui, Arial",
        fontSize: "32px",
        color: "#ffffff",
        align: "left",
        wordWrap: { width: Math.floor(this.scale.width * 0.9) },
      }
    );
    this.rhymeText.setDepth(999);

    // Silver’s “popup dialogue” line (separate from rhyme)
    this.silverCoachText = this.add.text(
      Math.floor(this.scale.width * 0.05),
      Math.floor(this.scale.height * 0.26),
      "",
      {
        fontFamily: "system-ui, Arial",
        fontSize: "30px",
        color: "#ffffff",
        align: "left",
        wordWrap: { width: Math.floor(this.scale.width * 0.9) },
        stroke: "#000000",
        strokeThickness: 6,
      }
    );
    this.silverCoachText.setDepth(1000);
    this.silverCoachText.setVisible(false);

    // keep text widths correct on resize
    this.scale.on("resize", (size: Phaser.Structs.Size) => {
      this.rhymeText.setWordWrapWidth(Math.floor(size.width * 0.9), true);
      this.silverCoachText.setWordWrapWidth(Math.floor(size.width * 0.9), true);

      this.rhymeText.setPosition(Math.floor(size.width * 0.05), Math.floor(size.height * 0.08));
      this.silverCoachText.setPosition(Math.floor(size.width * 0.05), Math.floor(size.height * 0.26));
    });
  }

  // ----------------------------
  // Orientation UI (mobile only)
  // ----------------------------
  private updateOrientationUI() {
    // Only enforce rotate UX on touch/mobile devices
    const isDesktop = this.sys.game.device.os.desktop;
    const hasTouch = this.sys.game.device.input.touch;
    if (isDesktop && !hasTouch) return;

    const overlay = document.getElementById("rotatePrompt");
    if (!overlay) return;

    const portrait = this.scale.height > this.scale.width;

    overlay.style.display = portrait ? "flex" : "none";

    if (portrait && !this.scene.isPaused()) this.scene.pause();
    if (!portrait && this.scene.isPaused()) this.scene.resume();
  }

  // ----------------------------
  // Stars
  // ----------------------------
  private spawnStarField(opts: {
    key: string;
    count: number;
    minScale: number;
    maxScale: number;
    minAlpha: number;
    maxAlpha: number;
    minSpeed: number;
    maxSpeed: number;
    depth: number;
  }): Star[] {
    const { width, height } = this.scale;
    const out: Star[] = [];

    for (let i = 0; i < opts.count; i++) {
      const x = Phaser.Math.Between(0, width);
      const y = Phaser.Math.Between(0, height);

      const sprite = this.add.image(x, y, opts.key);
      sprite.setDepth(opts.depth);

      const scale = Phaser.Math.FloatBetween(opts.minScale, opts.maxScale);
      sprite.setScale(scale);

      const alpha = Phaser.Math.FloatBetween(opts.minAlpha, opts.maxAlpha);
      sprite.setAlpha(alpha);

      this.tweens.add({
        targets: sprite,
        y: y + Phaser.Math.Between(-6, 6),
        duration: Phaser.Math.Between(2500, 4500),
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });

      out.push({
        sprite,
        speed: Phaser.Math.FloatBetween(opts.minSpeed, opts.maxSpeed),
      });
    }

    return out;
  }

  private scrollStars(stars: Star[], dt: number, w: number, h: number) {
    for (const s of stars) {
      s.sprite.x -= s.speed * dt;

      if (s.sprite.x < -80) {
        s.sprite.x = w + 80;
        s.sprite.y = Phaser.Math.Between(0, h);
        s.sprite.setAlpha(Phaser.Math.FloatBetween(0.45, 0.95));
        s.speed = Phaser.Math.FloatBetween(s.speed * 0.9, s.speed * 1.1);
      }
    }
  }

  private reboundStars(stars: Star[], w: number, h: number) {
    for (const s of stars) {
      s.sprite.x = Phaser.Math.Clamp(s.sprite.x, 0, w);
      s.sprite.y = Phaser.Math.Clamp(s.sprite.y, 0, h);
    }
  }

  private attachStarToyTaps() {
    const applyCooldown = () => {
      const now = this.time.now;
      if (now < this.starTapCooldownUntil) return false;
      this.starTapCooldownUntil = now + 300;
      return true;
    };

    for (const s of this.starsFar) {
      s.sprite.setInteractive({ useHandCursor: true });
      s.sprite.on("pointerdown", () => {
        if (!applyCooldown()) return;
        this.pulseFarStarOnce(s.sprite);
      });
    }

    for (const s of this.starsNear) {
      s.sprite.setInteractive({ useHandCursor: true });
      s.sprite.on("pointerdown", () => {
        if (!applyCooldown()) return;
        this.glowNearStarOnce(s.sprite);
      });
    }
  }

  private pulseFarStarOnce(star: Phaser.GameObjects.Image) {
    const baseScale = star.scaleX;
    this.tweens.killTweensOf(star);

    this.tweens.add({
      targets: star,
      scaleX: baseScale * 1.6,
      scaleY: baseScale * 1.6,
      duration: 260,
      yoyo: true,
      ease: "Sine.easeOut",
      onComplete: () => star.setScale(baseScale),
    });
  }

  private glowNearStarOnce(star: Phaser.GameObjects.Image) {
    const baseAlpha = star.alpha;
    this.tweens.killTweensOf(star);

    this.tweens.add({
      targets: star,
      alpha: 1,
      duration: 260,
      yoyo: true,
      ease: "Sine.easeOut",
      onComplete: () => star.setAlpha(baseAlpha),
    });
  }

  private triggerAutoplayAmbientForTrip(tripIndex: number) {
    const isFarTrip = tripIndex % 2 === 1;
    if (isFarTrip) {
      const star = Phaser.Utils.Array.GetRandom(this.starsFar);
      if (star) this.pulseFarStarOnce(star.sprite);
    } else {
      const star = Phaser.Utils.Array.GetRandom(this.starsNear);
      if (star) this.glowNearStarOnce(star.sprite);
    }
  }

  // ----------------------------
  // Rocket
  // ----------------------------
  private createRocketRig(x: number, y: number) {
    this.rocketBody = this.add.image(0, 0, "rocket_body").setOrigin(0.5);
    this.rocketFlame = this.add.image(0, 0, "rocket_flame").setOrigin(0.5);
    this.rocketHatch = this.add.image(0, 0, "rocket_hatch").setOrigin(0.5);
    this.rocketAstronaut = this.add.image(0, 0, "astro_red_half").setOrigin(0.5);
    this.rocketWindowFrame = this.add.image(0, 0, "rocket_window_frame").setOrigin(0.5);

    this.rocketGlass = this.add.graphics();
    this.rocketGlass.fillStyle(0x23acc4, 0.65);
    this.rocketGlass.fillCircle(180, -2, 145);
    this.rocketGlass.lineStyle(6, 0xffffff, 0.1);
    this.rocketGlass.beginPath();
    this.rocketGlass.moveTo(150, -45);
    this.rocketGlass.lineTo(205, 10);
    this.rocketGlass.strokePath();

    this.rocketHatch.setScale(0.5);
    this.rocketWindowFrame.setScale(0.55);
    this.rocketAstronaut.setScale(0.55);

    this.rocket = this.add.container(x, y, [
      this.rocketBody,
      this.rocketFlame,
      this.rocketHatch,
      this.rocketAstronaut,
      this.rocketGlass,
      this.rocketWindowFrame,
    ]);

    this.rocket.setScale(0.25);

    this.rocketFlame.setPosition(-940, 3);
    this.rocketHatch.setPosition(120, 220);
    this.rocketWindowFrame.setPosition(180, -2);
    this.rocketAstronaut.setPosition(166, 10);

    this.rocketHatch.setOrigin(0.15, 0.5);

    this.tweens.add({
      targets: this.rocketFlame,
      scaleY: { from: 1.0, to: 1.12 },
      scaleX: { from: 1.0, to: 0.97 },
      duration: 250,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });

    this.tweens.add({
      targets: this.rocket,
      y: this.rocket.y + 6,
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  private attachRocketToyTap() {
    this.rocketBody.setInteractive({ useHandCursor: true });

    this.rocketBody.on("pointerdown", () => {
      // toy flame feedback
      this.tweens.add({
        targets: this.rocketFlame,
        scaleX: 1.06,
        scaleY: 1.16,
        duration: 120,
        yoyo: true,
        ease: "Sine.easeOut",
      });

      // tap-mode gate: open hatch
      if (this.mode === "tap" && this.tapCanOpenHatch) {
        this.tapCanOpenHatch = false;
        this.openHatch(true);
        this.resolveTapAwaiter();
      }
    });

    this.rocketAstronaut.setInteractive({ useHandCursor: true });
    this.rocketAstronaut.on("pointerdown", () => {
      if (this.mode === "tap" && this.tapCanLaunch) {
        this.tapCanLaunch = false;
        this.resolveTapAwaiter();
      }
    });
  }

  private openHatch(open: boolean, duration = 900) {
    this.tweens.killTweensOf(this.rocketHatch);
    const target = open ? this.hatchOpenState : this.hatchClosedState;

    this.tweens.add({
      targets: this.rocketHatch,
      x: target.x,
      y: target.y,
      rotation: target.rotation,
      duration,
      ease: "Sine.easeInOut",
    });
  }

  private getHatchWorldExitPoint(): { x: number; y: number } {
    const s = this.rocket.scaleX;
    const exitOffsetLocal = { x: 10, y: 70 };

    return {
      x: this.rocket.x + (this.rocketHatch.x + exitOffsetLocal.x) * s,
      y: this.rocket.y + (this.rocketHatch.y + exitOffsetLocal.y) * s,
    };
  }

  // ----------------------------
  // Story helpers
  // ----------------------------
  private resetRunState() {
    this.count = 10;
    this.planetIndex = 0;
    this.travelIndex = 0;
    this.flybyIndex = 0;

    this.isRunningLoop = false;
    this.isLandingInProgress = false;

    for (const w of this.parkedWorlds) {
      w.planet?.destroy();
      w.astronaut?.destroy();
    }
    this.parkedWorlds = [];

    this.lonelyPlanet?.destroy();
    this.lonelyPlanet = undefined;

    this.silverRider?.destroy();
    this.silverRider = undefined;

    this.stopUfoCameoLoop();

    this.usedAliens.clear();
  }

  private getAstronautForCount(count: number) {
    const START_COUNT = 10;
    const SILVER_INDEX = ASTRONAUT_CAST.length - 1;
    const NORMAL_MAX_INDEX = SILVER_INDEX - 1;

    if (count <= 1) return ASTRONAUT_CAST[SILVER_INDEX];

    const idx = START_COUNT - count;
    const clamped = Math.max(0, Math.min(NORMAL_MAX_INDEX, idx));
    return ASTRONAUT_CAST[clamped];
  }

  private wait(ms: number) {
    return new Promise<void>((resolve) => this.time.delayedCall(ms, () => resolve()));
  }

  private tweenAsync(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    return new Promise((resolve) => {
      this.tweens.add({
        ...config,
        onComplete: () => resolve(),
      });
    });
  }

  private async bringInNextPlanet(): Promise<{ key: string; planet: Phaser.GameObjects.Image }> {
    const key = this.planetKeys[this.planetIndex % this.planetKeys.length];
    this.planetIndex += 1;

    this.travelIndex += 1;
    this.triggerAutoplayAmbientForTrip(this.travelIndex);

    const w = this.scale.width;

    const planet = this.add.image(w + 300, 0, key);
    planet.setDepth(5);
    this.fitPlanetAboveBottom(planet);
    planet.setY(this.getSafePlanetY(planet));

    await this.tweenAsync({
      targets: planet,
      x: w * 0.78,
      duration: 1200,
      ease: "Sine.easeInOut",
    });

    return { key, planet };
  }

  private fitPlanetAboveBottom(planet: Phaser.GameObjects.Image) {
    const maxPlanetHeight = this.scale.height * 0.48;
    const safeScale = Math.min(this.PLANET_BASE_SCALE, maxPlanetHeight / planet.height);
    planet.setScale(safeScale);
  }

  private getBottomSafePadding() {
    return Math.max(72, this.scale.height * 0.12);
  }

  private getSafePlanetY(planet: Phaser.GameObjects.Image) {
    const preferredY = this.scale.height * 0.66;
    const lowestCenterY = this.scale.height - this.getBottomSafePadding() - planet.displayHeight / 2;
    return Math.min(preferredY, lowestCenterY);
  }

  private getFlybyAstronautY(planet: Phaser.GameObjects.Image) {
    return Math.max(this.scale.height * 0.38, planet.y - planet.displayHeight * 0.32);
  }

  private async exitRocketCartwheelToPlanet(planet: Phaser.GameObjects.Image, astronautFullKey: string) {
    const exit = this.getHatchWorldExitPoint();
    const astro = this.add.image(exit.x, exit.y, astronautFullKey);

    if (this.mode === "tap") {
      this.playTapModeSfx();
    }

    astro.setDepth(6);
    astro.setScale(0.25);

    const spinTween = this.tweens.add({
      targets: astro,
      angle: astro.angle + 720,
      duration: 1300,
      ease: "Linear",
    });

    const midX = exit.x + 220;
    const midY = exit.y - 80;
    const targetX = planet.x;
    const hoverY = planet.y - 180;

    await this.tweenAsync({ targets: astro, x: midX, y: midY, duration: 450, ease: "Sine.easeOut" });
    await this.tweenAsync({ targets: astro, x: targetX, y: hoverY, duration: 850, ease: "Sine.easeInOut" });

    spinTween.stop();

    await this.tweenAsync({ targets: astro, angle: 0, y: planet.y - 120, duration: 420, ease: "Sine.easeIn" });
    await this.tweenAsync({ targets: astro, y: astro.y + 10, duration: 180, yoyo: true, ease: "Sine.easeInOut" });

    return astro;
  }

  private parkWorld(world: ParkedWorld) {
    const w = this.scale.width;
    world.planet.x = w + 500;
    world.astronaut.x = w + 500;
    world.planet.setVisible(false);
    world.astronaut.setVisible(false);
    world.astronaut.disableInteractive();
  }

  // ----------------------------
  // Auto mode loop
  // ----------------------------
  private startCountdownLoop() {
    if (this.isRunningLoop) return;
    this.isRunningLoop = true;

    const runBeat = async () => {
      if (this.count <= 0) {
        this.rhymeText.setText("The End ✨");
        this.isRunningLoop = false;
        return;
      }

      if (this.count === 1) {
        const silver = this.getAstronautForCount(1) as any;
        this.rocketAstronaut.setTexture(silver.halfSad);
        this.runFinalAstronautBeat();
        return;
      }

      const astro = this.getAstronautForCount(this.count) as any;
      this.rocketAstronaut.setVisible(true);
      this.rocketAstronaut.setTexture(astro.half);

      this.rhymeText.setText(`There were ${this.count} in the rocket and the astronaut said,`);

      this.time.delayedCall(1200, () => {
        this.rhymeText.setText(
          `There were ${this.count} in the rocket and the astronaut said,\n“I’m leaving, I’m leaving,”`
        );
      });

      this.time.delayedCall(this.TIMING.openHatchDelay, () => this.openHatch(true, 1400));

      this.time.delayedCall(this.TIMING.exitMomentDelay, async () => {
        this.rhymeText.setText(
          `There were ${this.count} in the rocket and the astronaut said,\n“I’m leaving, I’m leaving,”\nso they opened the door and floated out.`
        );

        this.rocketAstronaut.setVisible(false);
        this.isLandingInProgress = true;

        try {
          const planetPromise = this.bringInNextPlanet();
          await this.wait(this.TIMING.planetLeadMs);
          const { key: planetKey, planet } = await planetPromise;

          await this.wait(this.TIMING.astronautLaunchMs);

          const astronautKey = astro.full; // ✅ define it
          const landedAstronaut = await this.exitRocketCartwheelToPlanet(planet, astronautKey);

          const parked: ParkedWorld = {
            planetKey,
            planet,
            astronautKey,
            astronaut: landedAstronaut,
          };

          this.parkedWorlds.push(parked);

          // ✅ Silver pops up + speaks + slides back down (so kids learn who he is)
          await this.playSilverCoachPopup(this.count);

          // Let the kid SEE the astronaut standing there
          await this.wait(this.TIMING.postLandingHoldMs);

          // Now park it (hide/offscreen) for later flyby
          this.parkWorld(parked);
        } finally {
          this.isLandingInProgress = false;
        }
      });

      this.time.delayedCall(6000, () => {
        const tryAdvance = () => {
          if (this.isLandingInProgress) {
            this.time.delayedCall(700, tryAdvance);
            return;
          }
          this.openHatch(false);
          this.count -= 1;
          this.time.delayedCall(900, () => {
            this.rhymeText.setText("");
            void runBeat();
          });
        };
        tryAdvance();
      });
    };

    void runBeat();
  }

  // ----------------------------
  // Tap mode loop
  // ----------------------------
  private startTapMode() {
    this.rhymeText.setText("Tap anywhere to start 👆");
    this.input.once("pointerup", () => {
      this.rhymeText.setText("");
      void this.runTapLoop();
    });
  }

  private async runTapLoop() {
    this.isRunningLoop = true;

    while (this.count > 1) {
      const astro = this.getAstronautForCount(this.count) as any;

      this.rocketAstronaut.setVisible(true);
      this.rocketAstronaut.setTexture(astro.half);

      this.rhymeText.setText(`There were ${this.count} in the rocket and the astronaut said,`);
      this.time.delayedCall(1200, () => {
        this.rhymeText.setText(
          `There were ${this.count} in the rocket and the astronaut said,\n“I’m leaving, I’m leaving,”`
        );
      });

      // planet arrives automatically (storybook pacing)
      const { planet } = await this.bringInNextPlanet();

      // Step: tap rocket to open hatch
      this.rhymeText.setText(
        `There were ${this.count} in the rocket and the astronaut said,\n“I’m leaving, I’m leaving,”\nTap the rocket to open the door.`
      );
      this.tapCanOpenHatch = true;
      this.startHintPulse(this.rocket);
      await this.waitForTapAction();
      this.stopHintPulse(this.rocket);

      // Step: tap astronaut to launch
      this.rhymeText.setText(`Tap the astronaut to launch!`);
      this.tapCanLaunch = true;
      this.startHintPulse(this.rocketAstronaut);
      await this.waitForTapAction();
      this.stopHintPulse(this.rocketAstronaut);

      // Exit + land
      this.rhymeText.setText(
        `There were ${this.count} in the rocket and the astronaut said,\n“I’m leaving, I’m leaving,”\nso they opened the door and floated out.`
      );
      this.rocketAstronaut.setVisible(false);

      const landedAstronaut = await this.exitRocketCartwheelToPlanet(planet, astro.full);

      const parked: ParkedWorld = {
        planetKey: planet.texture?.key ?? "planet",
        planet,
        astronautKey: astro.full,
        astronaut: landedAstronaut,
      };

      this.parkedWorlds.push(parked);

      // ✅ Let them SEE the astronaut + planet for a moment
      await this.wait(this.TAP_POST_LAND_VIEW_MS);

      // ✅ Silver pops up + speaks
      await this.playSilverCoachPopup(this.count);

      // Now park it (hide/offscreen) for later flyby
      this.parkWorld(parked);

      // Next (button or flame)
      await this.waitForNextTap();

      this.openHatch(false);
      this.count -= 1;
      this.rhymeText.setText("");
    }

    this.runFinalAstronautBeat();
  }

  private waitForTapAction(): Promise<void> {
    return new Promise((resolve) => {
      this.tapAwaiter = { resolve };
    });
  }

  private resolveTapAwaiter() {
    if (!this.tapAwaiter?.resolve) return;
    const r = this.tapAwaiter.resolve;
    this.tapAwaiter.resolve = null;
    this.tapAwaiter = undefined;
    r();
  }

  private waitForNextTap(): Promise<void> {
    return new Promise((resolve) => {
      this.tapCanNext = true;

      this.tapNextBtn?.destroy();
      this.tapNextBtn = undefined;

      let flameHit: Phaser.GameObjects.Rectangle;

      const finish = () => {
        if (!this.tapCanNext) return;
        this.tapCanNext = false;
        flameHit.destroy();
        this.tapNextBtn?.destroy();
        this.tapNextBtn = undefined;
        resolve();
      };

      this.tapNextBtn = this.makeNextButton(finish);
      this.startHintPulse(this.tapNextBtn);

      flameHit = this.add
        .rectangle(this.rocket.x, this.rocket.y, 240, 240, 0x000000, 0)
        .setDepth(9999)
        .setInteractive({ useHandCursor: true });

      flameHit.on("pointerdown", () => {
        this.tweens.add({
          targets: this.rocketFlame,
          scaleX: 1.06,
          scaleY: 1.18,
          duration: 110,
          yoyo: true,
          ease: "Sine.easeOut",
        });
        finish();
      });
    });
  }

  private makeNextButton(onClick: () => void) {
    const w = this.scale.width;
    const h = this.scale.height;

    const buttonY = h - this.getBottomSafePadding() - 34;
    const c = this.add.container(w - 150, buttonY).setDepth(10000).setScrollFactor(0);

    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(-90, -34, 180, 68, 18);
    g.lineStyle(2, 0xffffff, 0.35);
    g.strokeRoundedRect(-90, -34, 180, 68, 18);

    const t = this.add
      .text(0, 0, "Next ➜", {
        fontFamily: "system-ui, Arial",
        fontSize: "28px",
        color: "#ffffff",
        stroke: "#000000",
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    const hit = this.add.rectangle(0, 0, 180, 68, 0x000000, 0).setInteractive({ useHandCursor: true });
    hit.on("pointerup", onClick);

    c.add([g, t, hit]);

    this.scale.on("resize", (size: Phaser.Structs.Size) => {
      c.setPosition(size.width - 150, size.height - this.getBottomSafePadding() - 34);
    });

    return c;
  }

  private startHintPulse(target: any) {
    if (!target) return;

    if (this.currentHintTarget && this.currentHintTarget !== target) {
      this.stopHintPulse(this.currentHintTarget);
    }
    this.currentHintTarget = target;

    // Stop any existing tween + restore before starting a new one
    this.stopHintPulse(target);

    // Store the original scale ONCE
    if ((target as any).__hintBaseScaleX == null) {
      (target as any).__hintBaseScaleX = target.scaleX ?? 1;
      (target as any).__hintBaseScaleY = target.scaleY ?? 1;
    }

    const baseX = (target as any).__hintBaseScaleX;
    const baseY = (target as any).__hintBaseScaleY;

    (target as any).__hintTween = this.tweens.add({
      targets: target,
      scaleX: { from: baseX, to: baseX * 1.05 },
      scaleY: { from: baseY, to: baseY * 1.05 },
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  private stopHintPulse(target: any) {
    if (!target) return;

    const tw = (target as any).__hintTween as Phaser.Tweens.Tween | undefined;
    if (tw) {
      tw.stop();
      this.tweens.remove(tw);
    }
    delete (target as any).__hintTween;

    // Restore original scale so nothing “drifts”
    const baseX = (target as any).__hintBaseScaleX;
    const baseY = (target as any).__hintBaseScaleY;
    if (baseX != null && baseY != null) {
      target.setScale(baseX, baseY);
    }
  }

  // ----------------------------
  // Final beat + flyby (kept from your structure)
  // ----------------------------
  private showSilverRiderOnRocket() {
    this.silverRider?.destroy();

    this.silverRider = this.add.image(0, 0, "astro_silver_full_happy");
    const offsetX = 40;
    const offsetY = -160;

    this.silverRider.setPosition(offsetX, offsetY);
    this.silverRider.setOrigin(0.5, 1);
    this.silverRider.setScale(0.9);
    this.silverRider.setDepth(9999);

    this.rocket.add(this.silverRider);
    this.rocket.bringToTop(this.silverRider);

    this.tweens.add({
      targets: this.silverRider,
      y: offsetY - 8,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  private runFinalAstronautBeat() {
    const silver = this.getAstronautForCount(1) as any;

    // Ensure silver is visible in the window and sad
    this.rocketAstronaut.setVisible(true);
    this.rocketAstronaut.setTexture(silver.halfSad);

    // Keep hatch closed for the lonely beat
    this.openHatch(false);

    (async () => {
      // Lonely planet arrives (no landing)
      const { planet } = await this.bringInNextPlanet();
      this.lonelyPlanet = planet;

      this.rhymeText.setText(
        `There was 1 in the rocket and the astronaut said,\n“I’m lonely, I’m lonely…”`
      );

      this.time.delayedCall(2200, () => {
        this.rhymeText.setText(`So they turned around to visit their friends.`);
      });

      this.time.delayedCall(3400, () => {
        // Turnaround moment
        this.rocketAstronaut.setTexture(silver.halfHappy);
        this.rocketAstronaut.setVisible(false); // hide portrait during flyby
        this.showSilverRiderOnRocket();

        // Remove lonely planet (not persisted)
        if (this.lonelyPlanet) {
          this.lonelyPlanet.destroy();
          this.lonelyPlanet = undefined;
        }

        // Epilogue line that frames the motivation
        this.rhymeText.setText(
          this.mode === "tap"
            ? "Let’s check on everyone. Tap each planet! 👆"
            : "Let’s visit our friends! 🚀"
        );

        // Route flyby behavior by mode
        this.beginFlybySequence();
      });
    })();
  }

  private beginFlybySequence() {
    if (this.parkedWorlds.length === 0) {
      this.rhymeText.setText("Here I go…");
      return;
    }

    // Tap mode: stop + pulse + tap-to-confirm + alien + happy wiggle
    if (this.mode === "tap") {
      void this.beginFlybySequenceTap();
      return;
    }

    // Auto mode: your existing cadence behavior
    void this.beginFlybySequenceAuto();
  }

  private async beginFlybySequenceAuto() {
    this.rhymeText.setText("Let’s visit our friends! 🚀");

    const worlds = [...this.parkedWorlds].reverse();
    let i = 0;

    const showNext = () => {
      if (i >= worlds.length) {
        this.rhymeText.setText("It was nice to see them again! Let's explore!✨");
        this.startUfoCameoLoop();
        return;
      }

      const w = worlds[i];

      w.planet.setVisible(true);
      w.astronaut.setVisible(true);

      this.fitPlanetAboveBottom(w.planet);
      w.planet.setPosition(this.scale.width + 260, this.getSafePlanetY(w.planet));
      w.astronaut.setPosition(this.scale.width + 260, this.getFlybyAstronautY(w.planet));

      const viewX = this.scale.width * 0.62;

      this.tweens.add({
        targets: [w.planet, w.astronaut],
        x: viewX,
        duration: this.flybyApproachMs,
        ease: "Sine.easeOut",
        onComplete: () => {
          // Smooth idle sway while stopped
          const swayTween = this.happySwayLoop(w.astronaut);

          // Small friendly wiggle (instant energy)
          this.happyWiggle(w.astronaut);

          this.flybyIndex += 1;

          if (this.flybyIndex % this.flybyAlienEvery === 0) {
            this.popAlienFromPlanetOnce(w.planet, "testAlien", true);
          }

          this.time.delayedCall(this.flybyHoldMs, () => {
            // stop sway before exit
            swayTween?.stop();
            w.astronaut.setAngle(0);

            this.tweens.add({
              targets: [w.planet, w.astronaut],
              x: -420,
              duration: this.flybyExitMs,
              ease: "Sine.easeIn",
              onComplete: () => {
                this.parkWorld(w);
                i += 1;
                this.time.delayedCall(180, showNext);
              },
            });
          });
        }
      });
    };

    showNext();
  }

  private async beginFlybySequenceTap() {
    if (this.parkedWorlds.length === 0) {
      this.rhymeText.setText("Here I go…");
      return;
    }

    this.rhymeText.setText("Let’s check on our friends! Tap each planet 👆");

    const worlds = [...this.parkedWorlds].reverse();

    for (const w of worlds) {
      w.planet.setVisible(true);
      w.astronaut.setVisible(true);

      // bring them in
      this.fitPlanetAboveBottom(w.planet);
      w.planet.setPosition(this.scale.width + 260, this.getSafePlanetY(w.planet));
      w.astronaut.setPosition(this.scale.width + 260, this.getFlybyAstronautY(w.planet));

      const viewX = this.scale.width * 0.62;

      await this.tweenAsync({
        targets: [w.planet, w.astronaut],
        x: viewX,
        duration: this.flybyApproachMs,
        ease: "Sine.easeOut",
      });

      // ✅ astronaut does a “happy sway” while waiting (alive + reassuring)
      const swayTween = this.happySwayLoop(w.astronaut);

      // ✅ pulse hint so kid knows “tap here”
      const pulseTween = this.planetPulseHint(w.planet);

      // ✅ gate the interaction: one tap = one reward
      const tapped = await this.waitForPlanetTap(w.planet);

      // cleanup hint
      pulseTween?.stop();
      swayTween?.stop();
      this.fitPlanetAboveBottom(w.planet);
      w.astronaut.setAngle(0);

      let rewardAlien: Phaser.GameObjects.Image | null = null;

      if (tapped) {
        const key = this.pickAlienKey();

        // astronaut wiggles immediately
        this.happyWiggle(w.astronaut);

        // alien pops up, wiggles, then we hold the reward pose
        rewardAlien = await this.popAlienFromPlanetHold(
          w.planet,
          key,
          true,
          this.FLYBY_TAP_REWARD_HOLD_MS
        );
      } else {
        // if somehow tapped is false, still give a small pause so it doesn't feel abrupt
        await this.wait(400);
      }

      // extra tiny “pose hold” with both visible (optional, but feels nice)
      await this.wait(250);

      // now slide the alien down (so the kid sees it leave BEFORE the fly-off)
      if (rewardAlien) {
        await this.slideAlienBackDownAndDestroy(rewardAlien);
      }

      // slide out
      await this.tweenAsync({
        targets: [w.planet, w.astronaut],
        x: -420,
        duration: this.flybyExitMs,
        ease: "Sine.easeIn",
      });

      this.parkWorld(w);
      await this.wait(160);
    }

    // ✅ epilogue
    this.rhymeText.setText("Everyone’s okay… and I’m not alone anymore. ✨");
    await this.wait(900);
    this.startUfoCameoLoop();
    this.rhymeText.setText("Want to explore together? 👽🚀");
  }


  private popAlienFromPlanetOnce(
    planet: Phaser.GameObjects.Image,
    alienKey: string = "testAlien",
    wiggle: boolean = false
  ) {
    if (!this.textures.exists(alienKey)) return;

    const w = planet.displayWidth;
    const h = planet.displayHeight;

    const angleDeg = Phaser.Math.Between(200, 340);
    const a = Phaser.Math.DegToRad(angleDeg);

    const edgeX = planet.x + Math.cos(a) * (w * 0.32);
    const edgeY = planet.y + Math.sin(a) * (h * 0.32);

    const alien = this.add.image(edgeX, edgeY + 44, alienKey);
    alien.setOrigin(0.5, 1);

    const targetH = h * 0.22;
    alien.setScale(targetH / alien.height);
    alien.setDepth(planet.depth + 10);
    alien.setAlpha(0);

    // pop up
    this.tweens.add({
      targets: alien,
      y: edgeY,
      alpha: 1,
      duration: 320,
      ease: "Sine.easeOut",
      yoyo: true,
      hold: 900,
      onComplete: () => {
        // NOTE: Phaser only allows one onComplete; we handle wiggle above by doing it immediately after pop:
        // so instead we do wiggle right after the pop finishes:
      },
    });

    // Small timing-safe wiggle trigger right after it finishes popping up
    if (wiggle) {
      this.time.delayedCall(340, () => {
        if (alien && alien.scene) this.happyWiggle(alien);
      });
    }

    // destroy after full cycle
    this.time.delayedCall(320 + 900 + 320 + 60, () => {
      if (alien && alien.scene) alien.destroy();
    });
  }

  private pickAlienKey() {
    const all = Array.from({ length: 11 }, (_, i) => `alien${i + 1}`);
    const available = all.filter((k) => !this.usedAliens.has(k));
    const pickFrom = available.length ? available : all;

    const key = pickFrom[Phaser.Math.Between(0, pickFrom.length - 1)];
    this.usedAliens.add(key);
    return key;
  }

  private async popAlienFromPlanetHold(
    planet: Phaser.GameObjects.Image,
    alienKey: string,
    wiggle: boolean,
    holdMs: number
  ): Promise<Phaser.GameObjects.Image | null> {
    if (!this.textures.exists(alienKey)) return null;

    const w = planet.displayWidth;
    const h = planet.displayHeight;

    const angleDeg = Phaser.Math.Between(200, 340);
    const a = Phaser.Math.DegToRad(angleDeg);

    const edgeX = planet.x + Math.cos(a) * (w * 0.32);
    const edgeY = planet.y + Math.sin(a) * (h * 0.32);

    const alien = this.add.image(edgeX, edgeY + 44, alienKey);
    alien.setOrigin(0.5, 1);

    const targetH = h * 0.22;
    alien.setScale(targetH / alien.height);
    alien.setDepth(planet.depth + 10);
    alien.setAlpha(0);

    // pop up + fade in
    await this.tweenAsync({
      targets: alien,
      y: edgeY,
      alpha: 1,
      duration: 320,
      ease: "Sine.easeOut",
    });

    // wiggle (your wiggle is ~1s total)
    if (wiggle) this.happyWiggle(alien);

    // IMPORTANT: wait long enough for wiggle to finish, THEN do your “reward hold”
    await this.wait(1000 + holdMs);

    return alien;
  }

  private async slideAlienBackDownAndDestroy(alien: Phaser.GameObjects.Image) {
    if (!alien?.scene) return;

    await this.tweenAsync({
      targets: alien,
      y: alien.y + 44,
      alpha: 0,
      duration: 260,
      ease: "Sine.easeIn",
    });

    if (alien.scene) alien.destroy();
  }

  // ----------------------------
  // UFO cameo
  // ----------------------------
  private startUfoCameoLoop() {
    if (this.ufoCameoActive) return;
    if (!this.textures.exists("testAlienUfo")) return;

    this.ufoCameoActive = true;
    this.ufoCameoStopRequested = false;

    this.spawnUfoCameoOnce();

    const repeatMs = 6500;
    this.ufoCameoTimer = this.time.addEvent({
      delay: repeatMs,
      loop: true,
      callback: () => {
        if (this.ufoCameoStopRequested) return;
        this.spawnUfoCameoOnce();
      },
    });
  }

  private stopUfoCameoLoop() {
    this.ufoCameoStopRequested = true;

    if (this.ufoCameoTimer) {
      this.ufoCameoTimer.remove(false);
      this.ufoCameoTimer = undefined;
    }

    if (this.ufoCameo) {
      this.tweens.killTweensOf(this.ufoCameo);
      this.ufoCameo.destroy();
      this.ufoCameo = undefined;
    }

    this.ufoCameoActive = false;
  }

  private spawnUfoCameoOnce() {
    const w = this.scale.width;
    const h = this.scale.height;

    const zone = new Phaser.Geom.Rectangle(w * 0.45, h * 0.16, w * 0.5, h * 0.55);

    const fromRight = Phaser.Math.Between(0, 1) === 1;
    const startX = fromRight ? w + 220 : -220;
    const startY = Phaser.Math.Between(Math.floor(h * 0.15), Math.floor(h * 0.45));

    const enterX = Phaser.Math.Between(zone.left, zone.right);
    const enterY = Phaser.Math.Between(zone.top, zone.bottom);

    const ufo = this.add.image(startX, startY, "testAlienUfo");
    this.ufoCameo = ufo;

    const desiredW = Math.min(220, w * 0.18);
    ufo.setScale(desiredW / ufo.width);

    ufo.setDepth(5000);
    ufo.setAlpha(0);

    this.tweens.add({
      targets: ufo,
      x: enterX,
      y: enterY,
      alpha: 1,
      duration: 650,
      ease: "Sine.easeOut",
      onComplete: () => {
        const wanderMs = 6500;
        this.ufoWanderSmooth(ufo, zone, wanderMs, () => {
          this.ufoExit(ufo, fromRight);
        });
      },
    });
  }

  private ufoWanderSmooth(
    ufo: Phaser.GameObjects.Image,
    zone: Phaser.Geom.Rectangle,
    totalMs: number,
    done: () => void
  ) {
    if (this.ufoCameoStopRequested || !ufo.scene) return done();
    const endAt = this.time.now + totalMs;

    const step = () => {
      if (this.ufoCameoStopRequested || !ufo.scene) return done();
      if (this.time.now >= endAt) return done();

      const nx = Phaser.Math.Between(zone.left, zone.right);
      const ny = Phaser.Math.Between(zone.top, zone.bottom);
      const dur = Phaser.Math.Between(1100, 1900);

      const dx = nx - ufo.x;
      const rot = Phaser.Math.Clamp(dx / 220, -0.35, 0.35);
      const bob = Phaser.Math.Between(-10, 10);

      this.tweens.add({
        targets: ufo,
        x: nx,
        y: ny + bob,
        rotation: rot,
        duration: dur,
        ease: "Sine.easeInOut",
        onComplete: () => step(),
      });
    };

    step();
  }

  private ufoExit(ufo: Phaser.GameObjects.Image, exitToRight: boolean) {
    const w = this.scale.width;
    const exitX = exitToRight ? -240 : w + 240;
    const exitY = ufo.y + Phaser.Math.Between(-40, 40);

    this.tweens.add({
      targets: ufo,
      x: exitX,
      y: exitY,
      alpha: 0,
      duration: 650,
      ease: "Sine.easeIn",
      onComplete: () => {
        if (ufo === this.ufoCameo) this.ufoCameo = undefined;
        ufo.destroy();
      },
    });
  }

  // ----------------------------
  // Scene transitions
  // ----------------------------
  private cleanupBeforeLeavingScene() {
    this.stopUfoCameoLoop();
    this.time.removeAllEvents();
    this.tweens.killAll();
    if (this.whistleSound) this.whistleSound.stop();
    this.stopAutoModeMusic();
    if (this.scene.isPaused()) this.scene.resume();
    this.isRunningLoop = false;
    this.isLandingInProgress = false;
  }

  private exitToHome() {
    this.cleanupBeforeLeavingScene();
    this.scene.start("HomeScene");
  }

  private restartStory() {
    this.cleanupBeforeLeavingScene();
    const data: any = (this.scene.settings.data as any) || {};
    this.scene.restart({ mode: data.mode ?? "auto" });
  }


  private happyWiggle(target: Phaser.GameObjects.Image) {
    this.tweens.add({
      targets: target,
      y: target.y - 10,
      duration: 140,
      yoyo: true,
      repeat: 2,
      ease: "Sine.easeInOut",
    });
    this.tweens.add({
      targets: target,
      angle: { from: -4, to: 4 },
      duration: 120,
      yoyo: true,
      repeat: 3,
      ease: "Sine.easeInOut",
      onComplete: () => target.setAngle(0),
    });
  }

  private getSilverCoachHalfKeyForCount(count: number) {
    const happyKey = "astro_silver_half_happy";

    // You said you have: silverAstroHalfMissingFriends.webp
    // Make sure BootScene loads it with a key like:
    // this.load.image("astro_silver_half_missing_friends", "/assets/astronauts/silverAstroHalfMissingFriends.webp");
    const missingFriendsKey = "astro_silver_half_missing_friends";

    if (count <= this.SILVER_SWITCH_TO_MISSING_FRIENDS_AT) {
      if (this.textures.exists(missingFriendsKey)) return missingFriendsKey;

      // fallback if you haven’t loaded missing_friends yet
      const fallbackSad = "astro_silver_half_sad";
      if (this.textures.exists(fallbackSad)) return fallbackSad;
    }

    return happyKey;
  }

  private ensureSilverCoachSprite() {
    if (this.silverCoachSprite && this.silverCoachSprite.scene) return;

    this.silverCoachSprite = this.add.image(0, 0, "astro_silver_half_happy");
    this.silverCoachSprite.setOrigin(0.5, 1);
    this.silverCoachSprite.setScale(0.6);
    this.silverCoachSprite.setDepth(9998);
    this.silverCoachSprite.setVisible(false);

    // Attach to rocket so it moves with it
    this.rocket.add(this.silverCoachSprite);
    this.rocket.bringToTop(this.silverCoachSprite);
  }

  private async playSilverCoachPopup(count: number) {
    const line = SILVER_COACH_LINES[count];
    if (!line) return;

    this.ensureSilverCoachSprite();
    if (!this.silverCoachSprite) return;

    const texKey = this.getSilverCoachHalfKeyForCount(count);
    if (this.textures.exists(texKey)) this.silverCoachSprite.setTexture(texKey);

    // --- top-of-rocket popup positioning ---
    const topY = -this.rocketBody.height * 0.5 + 160; // near tip of rocket
    const localX = 210; // centerline (tweak if you want it offset)
    const hiddenY = topY + 130; // "inside" rocket
    const shownY = topY - 30;  // popped out above rocket

    this.silverCoachSprite.setVisible(true);
    this.silverCoachSprite.setAlpha(0);
    this.silverCoachSprite.setPosition(localX, hiddenY);

    // show Silver text
    this.silverCoachText.setText(`Silver: ${line}`);
    this.silverCoachText.setVisible(true);
    this.silverCoachText.setAlpha(0);

    // pop up + fade
    await this.tweenAsync({
      targets: this.silverCoachSprite,
      y: shownY,
      alpha: 1,
      duration: 420,
      ease: "Sine.easeOut",
    });

    this.tweens.add({
      targets: this.silverCoachText,
      alpha: 1,
      duration: 220,
      ease: "Sine.easeOut",
    });

    // little “hello” wiggle (helps kids notice him)
    this.happyWiggle(this.silverCoachSprite as Phaser.GameObjects.Image);

    // readable hold (kid reads the line)
    await this.wait(1200);

    // ✅ extra beat: Silver stays up briefly after speaking
    await this.wait(450);

    // slide down + fade out
    await this.tweenAsync({
      targets: this.silverCoachSprite,
      y: hiddenY,
      alpha: 0,
      duration: 420,
      ease: "Sine.easeIn",
    });

    this.silverCoachSprite.setVisible(false);

    this.tweens.add({
      targets: this.silverCoachText,
      alpha: 0,
      duration: 180,
      ease: "Sine.easeIn",
      onComplete: () => {
        this.silverCoachText.setVisible(false);
        this.silverCoachText.setText("");
      },
    });
  }

  private happySwayLoop(target: Phaser.GameObjects.Image) {
    // returns tween so we can stop it cleanly
    return this.tweens.add({
      targets: target,
      angle: { from: -3, to: 3 },
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  private planetPulseHint(planet: Phaser.GameObjects.Image) {
    // returns tween so we can stop it cleanly
    const base = planet.scaleX;
    return this.tweens.add({
      targets: planet,
      scaleX: base * 1.05,
      scaleY: base * 1.05,
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  private waitForPlanetTap(planet: Phaser.GameObjects.Image): Promise<boolean> {
    return new Promise((resolve) => {
      planet.setInteractive({ useHandCursor: true });

      const onTap = () => {
        planet.off("pointerdown", onTap);
        planet.disableInteractive();
        resolve(true);
      };

      planet.on("pointerdown", onTap);
    });
  }

}

// ✅ Backup default export (won’t hurt, prevents “named export” mismatch mistakes)
export default SpaceScene;
