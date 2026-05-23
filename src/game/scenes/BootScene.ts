import Phaser from "phaser";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  preload() {
  // Background
  this.load.image("bg_sky", "/assets/bg/space_sky_16x9.webp");

  // Stars
  this.load.image("star_small", "/assets/stars/star_small_face.png");
  this.load.image("star_medium", "/assets/stars/star_medium_face.png");

  // Rocket parts
  this.load.image("rocket_body", "/assets/rocket/rocket_body_noHatch.webp");
  this.load.image("rocket_window_frame", "/assets/rocket/rocket_window_frame_ring.png");
  this.load.image("rocket_hatch", "/assets/rocket/rocket_hatch.png");
  this.load.image("rocket_flame", "/assets/rocket/rocket_flame.png");

  // --- Astronauts (standardized KEYS) ---
  // Half (window)
  this.load.image("astro_red_half", "/assets/astronautHalf/astro_red_half.webp");
  this.load.image("astro_blue_half", "/assets/astronautHalf/blueAstroHalf.webp");
  this.load.image("astro_yellow_half", "/assets/astronautHalf/yellowAstroHalf.webp");
  this.load.image("astro_orange_half", "/assets/astronautHalf/orangeAstroHalf.webp");
  this.load.image("astro_green_half", "/assets/astronautHalf/greenAstroHalf.webp");
  this.load.image("astro_pink_half", "/assets/astronautHalf/pinkAstroHalf.webp");
  this.load.image("astro_purple_half", "/assets/astronautHalf/purpleAstroHalf.webp");
  this.load.image("astro_gold_half", "/assets/astronautHalf/goldAstroHalf.webp");
  this.load.image("astro_neon_half", "/assets/astronautHalf/neonAstroHalf.webp");

  // Silver variants (half)
  this.load.image("astro_silver_half_sad", "/assets/astronautHalf/silverAstroHalfSad.webp");
  this.load.image("astro_silver_half_happy", "/assets/astronautHalf/silverAstroHalfHappy.webp");
  this.load.image("astro_silver_half_missing_friends", "/assets/astronautHalf/silverAstroHalfMissingFriends.webp");

  this.load.audio("whistleSlide1", "/assets/sounds/whistleSlide1.mp3");
  this.load.audio("instrumentalRocket", "/assets/sounds/instrumentalRocket.mp3");

  // Full (landing)
  this.load.image("astro_red_full", "/assets/astronautFull/astro_red_full.webp");
  this.load.image("astro_blue_full", "/assets/astronautFull/blueAstroFull.webp");

  // IMPORTANT:
  // Replace these file paths with your actual full-body filenames if they differ.
  // (Right now your BootScene had them pointing to blueAstroFull.webp.)
  this.load.image("astro_yellow_full", "/assets/astronautFull/yellowAstroFull.webp");
  this.load.image("astro_orange_full", "/assets/astronautFull/orangeAstroFull.webp");
  this.load.image("astro_green_full", "/assets/astronautFull/greenAstroFull.webp");
  this.load.image("astro_pink_full", "/assets/astronautFull/pinkAstroFull.webp");
  this.load.image("astro_purple_full", "/assets/astronautFull/purpleAstroFull.webp");
  this.load.image("astro_gold_full", "/assets/astronautFull/goldAstroFull.webp");
  this.load.image("astro_neon_full", "/assets/astronautFull/neonAstroFull.webp");

  // Silver variants (full)
  this.load.image("astro_silver_full_sad", "/assets/astronautFull/silverAstroFullSad.webp");
  this.load.image("astro_silver_full_happy", "/assets/astronautFull/silverAstroFullHappy.webp");

  //aliens
  this.load.image("testAlien", "/assets/aliens/testAlien.webp");
  this.load.image("alien1", "/assets/aliens/alien1.webp");
  this.load.image("alien2", "/assets/aliens/alien2.webp");
  this.load.image("alien3", "/assets/aliens/alien3.webp");
  this.load.image("alien4", "/assets/aliens/alien4.webp");
  this.load.image("alien5", "/assets/aliens/alien5.webp");
  this.load.image("alien6", "/assets/aliens/alien6.webp");
  this.load.image("alien7", "/assets/aliens/alien7.webp");
  this.load.image("alien8", "/assets/aliens/alien8.webp");
  this.load.image("alien9", "/assets/aliens/alien9.webp");
  this.load.image("alien10", "/assets/aliens/alien10.webp");
  this.load.image("alien11", "/assets/aliens/alien11.webp");
  this.load.image("testAlienUfo", "/assets/aliens/testAlienUfo.webp");
  

  // --- Planets ---
  this.load.image("planet_1", "/assets/planets/planet_purple_ring_no1.webp");
  this.load.image("planet_2", "/assets/planets/planet_forest_no2.webp");
  this.load.image("planet_3", "/assets/planets/planet3Cookie.webp");
  this.load.image("planet_4", "/assets/planets/planet4Red.webp");
  this.load.image("planet_5", "/assets/planets/planet5Ocean.webp");
  this.load.image("planet_6", "/assets/planets/planet6Truck.webp");
  this.load.image("planet_7", "/assets/planets/planet7Parks.webp");
  this.load.image("planet_8", "/assets/planets/planet8Purple.webp");
  this.load.image("planet_9", "/assets/planets/planet9Cupcake.webp");
  this.load.image("planet_10", "/assets/planets/planet10Ice.webp");
}


  create() {
    this.scene.start("HomeScene");
  }
}
