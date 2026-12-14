window.TFT = window.TFT || {};

window.TFT.LevelConfig = (function () {
  const WORLD_WIDTH = 10800;
  const VIEW_HEIGHT = 720;
  const GROUND_Y = 588;

  const ZONES = [
    { id: 'level_01', startX: 0,    endX: 1800,  checkpointId: 'cp_lvl1', checkpointX: 210,  checkpointY: GROUND_Y, surface: 'sandstone' },
    { id: 'level_02', startX: 1800, endX: 3600,  checkpointId: 'cp_lvl2', checkpointX: 1920, checkpointY: GROUND_Y, surface: 'soil' },
    { id: 'level_03', startX: 3600, endX: 5400,  checkpointId: 'cp_lvl3', checkpointX: 3740, checkpointY: GROUND_Y, surface: 'sandstone' },
    { id: 'level_04', startX: 5400, endX: 7200,  checkpointId: 'cp_lvl4', checkpointX: 5540, checkpointY: GROUND_Y, surface: 'stone' },
    { id: 'level_05', startX: 7200, endX: 9000,  checkpointId: 'cp_lvl5', checkpointX: 7320, checkpointY: GROUND_Y, surface: 'stairs' },
    { id: 'level_06', startX: 9000, endX: 10800, checkpointId: 'cp_lvl6', checkpointX: 9120, checkpointY: GROUND_Y, surface: 'stone' }
  ];

  const ARCHITECTURE = [
    // LEVEL 01 — THE FORGOTTEN VILLAGE (0 - 1800)
    { assetId: 'asset_wall_modular_02',   cx: 110,  y: GROUND_Y + 6,   h: 112 },
    { assetId: 'arch_neera_house',        cx: 340,  y: GROUND_Y + 8,   h: 350 },
    { assetId: 'asset_wall_modular_01',   cx: 670,  y: GROUND_Y + 6,   h: 120 },
    { assetId: 'prop_notice_board_hero',  cx: 910,  y: GROUND_Y + 4,   h: 124 },
    { assetId: 'arch_banyan_tree',        cx: 1260, y: GROUND_Y + 12,  h: 410 },
    { assetId: 'arch_courtyard_haveli',   cx: 1620, y: GROUND_Y + 8,   h: 340 },

    // LEVEL 02 — THE WHISPERING FOREST (1800 - 3600)
    { assetId: 'prop_banyan_tree',        cx: 1990, y: GROUND_Y + 8,   h: 300 },
    { assetId: 'asset_wall_modular_03',   cx: 2290, y: GROUND_Y + 6,   h: 116 },
    { assetId: 'arch_banyan_tree',        cx: 2740, y: GROUND_Y + 12,  h: 400 },
    { assetId: 'asset_stairs_modular_02', cx: 3150, y: GROUND_Y + 6,   h: 114, flipX: true },
    { assetId: 'asset_stepwell_section_01', cx: 3380, y: GROUND_Y + 6, h: 108 },

    // LEVEL 03 — THE LOST RIVERBED (3600 - 5400) — Grounded desert ruins & aqueduct piers (no mismatched havelis)
    { assetId: 'asset_wall_modular_03',   cx: 3820, y: GROUND_Y + 6,   h: 118 },
    { assetId: 'arch_ruined_dwelling',    cx: 4100, y: GROUND_Y + 8,   h: 270 },
    { assetId: 'asset_stairs_modular_02', cx: 4410, y: GROUND_Y + 6,   h: 114, flipX: true },
    { assetId: 'asset_stepwell_section_01', cx: 4635, y: GROUND_Y + 6, h: 108 },
    { assetId: 'asset_wall_modular_03',   cx: 5080, y: GROUND_Y + 6,   h: 120 },

    // LEVEL 04 — THE SILENT TEMPLE (5400 - 7200) — Temple & Tall Haveli 100% Unobstructed!
    { assetId: 'asset_wall_modular_01',   cx: 5580, y: GROUND_Y + 6,   h: 124 },
    { assetId: 'arch_ancient_temple',     cx: 5980, y: GROUND_Y + 10,  h: 430 },
    { assetId: 'arch_tall_haveli',        cx: 6430, y: GROUND_Y + 10,  h: 410 },
    { assetId: 'asset_stairs_modular_02', cx: 6780, y: GROUND_Y + 6,   h: 114, flipX: true },
    { assetId: 'asset_stepwell_section_01', cx: 7005, y: GROUND_Y + 6, h: 108 },

    // LEVEL 05 — THE ANCIENT BAORI (7200 - 9000) — Multi-floor stepwell with solid masonry support
    { assetId: 'asset_wall_modular_01',    cx: 7300, y: GROUND_Y + 6,   h: 124 },
    { assetId: 'asset_stairs_modular_01',  cx: 7520, y: GROUND_Y + 6,   h: 175 },
    { assetId: 'asset_stepwell_section_01',cx: 7740, y: GROUND_Y + 6,   h: 108 },
    { assetId: 'arch_ancient_stepwell',    cx: 8340, y: GROUND_Y + 178, h: 420 },
    { assetId: 'asset_stairs_modular_03',  cx: 8820, y: GROUND_Y + 6,   h: 84  },

    // LEVEL 06 — THE FORGOTTEN GUARDIAN (9000 - 10800) — Subterranean Sanctum
    { assetId: 'asset_stepwell_section_01',cx: 9220, y: GROUND_Y + 4,   h: 195 },
    { assetId: 'asset_wall_modular_01',    cx: 9580, y: GROUND_Y + 6,   h: 132 },
    { assetId: 'asset_stepwell_section_02',cx: 10020,y: GROUND_Y + 6,   h: 210 },
    { assetId: 'asset_wall_modular_01',    cx: 10520,y: GROUND_Y + 6,   h: 132 }
  ];

  const PROPS = [
    // Level 01 Props
    { assetId: 'prop_dry_tree',          cx: 95,   y: GROUND_Y + 6,   h: 195 },
    { assetId: 'prop_charpai_bed',       cx: 485,  y: GROUND_Y + 4,   h: 58 },
    { assetId: 'prop_matka_stand_01',    cx: 560,  y: GROUND_Y + 4,   h: 74 },
    { assetId: 'prop_clay_pots_hero',    cx: 635,  y: GROUND_Y + 4,   h: 54 },
    { assetId: 'prop_door_closed',       cx: 740,  y: GROUND_Y + 4,   h: 138, id: 'prop_west_door' },
    { assetId: 'prop_bullock_cart',      cx: 825,  y: GROUND_Y + 5,   h: 96 },
    { assetId: 'prop_market_stall_hero', cx: 1445, y: GROUND_Y + 5,   h: 148 },
    { assetId: 'prop_ancient_tablet',    cx: 1730, y: GROUND_Y + 4,   h: 102 },

    // Level 02 Forest Props (grounded cleanly on terrain or masonry shrine terrace!)
    { assetId: 'prop_exposed_roots',     cx: 1920, y: GROUND_Y + 6,   h: 76 },
    { assetId: 'prop_thorn_bush',        cx: 2140, y: GROUND_Y + 4,   h: 72 },
    { assetId: 'prop_broken_pillar',     cx: 2450, y: GROUND_Y + 5,   h: 138 },
    { assetId: 'prop_wheel_valve',       cx: 3380, y: GROUND_Y - 100, h: 66 },
    { assetId: 'prop_wooden_ladder',     cx: 3470, y: GROUND_Y + 4,   h: 114 },
    { assetId: 'prop_village_sign',      cx: 3545, y: GROUND_Y + 4,   h: 102 },

    // Level 03 Riverbed Props (grounded aqueduct masonry terrace & ruins)
    { assetId: 'prop_dry_tree',          cx: 3720, y: GROUND_Y + 6,   h: 185 },
    { assetId: 'prop_cactus_cluster',    cx: 3940, y: GROUND_Y + 4,   h: 92 },
    { assetId: 'prop_water_channel',     cx: 4590, y: GROUND_Y - 100, h: 42 },
    { assetId: 'prop_wheel_valve',       cx: 4675, y: GROUND_Y - 100, h: 68 },
    { assetId: 'prop_rocks_stacked',     cx: 4860, y: GROUND_Y + 5,   h: 74 },
    { assetId: 'prop_pillar_fragment',   cx: 5220, y: GROUND_Y + 5,   h: 64 },

    // Level 04 Temple Props (placed cleanly before/beside buildings — ZERO clutter across temple facade!)
    { assetId: 'prop_village_lantern',   cx: 5640, y: GROUND_Y + 2,   h: 54 },
    { assetId: 'prop_ancient_tablet',    cx: 5760, y: GROUND_Y + 4,   h: 104 },
    { assetId: 'prop_village_lantern',   cx: 6620, y: GROUND_Y + 2,   h: 54 },
    { assetId: 'prop_pressure_plate_up', cx: 7005, y: GROUND_Y - 100, h: 36, id: 'prop_temple_plate' },
    { assetId: 'prop_door_closed',       cx: 7160, y: GROUND_Y + 4,   h: 144, id: 'prop_temple_door' },

    // Level 05 Baori Props
    { assetId: 'prop_lever_up',          cx: 7740, y: GROUND_Y - 100, h: 68, id: 'prop_baori_upper_lever' },
    { assetId: 'prop_sluice_gate',       cx: 7930, y: GROUND_Y + 6,   h: 160, id: 'prop_baori_gate' },
    { assetId: 'prop_village_lantern',   cx: 8180, y: GROUND_Y + 58,  h: 52 },
    { assetId: 'prop_village_lantern',   cx: 8510, y: GROUND_Y + 58,  h: 52 },

    // Level 06 Guardian Arena Props & Eastern Caravan Gate to Act 2
    { assetId: 'prop_village_lantern',   cx: 9320, y: GROUND_Y + 2,   h: 56 },
    { assetId: 'prop_broken_pillar',     cx: 9440, y: GROUND_Y + 5,   h: 145 },
    { assetId: 'prop_broken_pillar',     cx: 10380,y: GROUND_Y + 5,   h: 145, flipX: true },
    { assetId: 'prop_village_lantern',   cx: 10480,y: GROUND_Y + 2,   h: 56 },
    { assetId: 'prop_door_open',         cx: 10640,y: GROUND_Y + 4,   h: 146 }
  ];

  // Invisible Walkable Diagonal Collision Ramps matched 1:1 to real hand-painted stairs artwork!
  const STAIRS = [
    // Level 01 Banyan Chabutra carved stone steps
    { x0: 1120, y0: GROUND_Y, x1: 1185, y1: GROUND_Y - 48 },
    // Level 02 Forest Ruins stairs -> Grounded Shrine Terrace (y = GROUND_Y - 102)
    { x0: 3020, y0: GROUND_Y, x1: 3275, y1: GROUND_Y - 102 },
    // Level 03 Riverbed Aqueduct stairs -> Grounded Aqueduct Deck (y = GROUND_Y - 102)
    { x0: 4280, y0: GROUND_Y, x1: 4535, y1: GROUND_Y - 102 },
    // Level 04 Seven Steps Sanctuary stairs -> Grounded Altar Terrace (y = GROUND_Y - 102)
    { x0: 6650, y0: GROUND_Y, x1: 6905, y1: GROUND_Y - 102 },
    // Level 05 Baori Upper Balustrade stairs -> Masonry Upper Walkway (y = GROUND_Y - 102)
    { x0: 7380, y0: GROUND_Y, x1: 7625, y1: GROUND_Y - 102 },
    // Level 05 Great Baori Stepwell carved stone steps (Descent -> Basin Floor -> Ascent)
    { x0: 7980, y0: GROUND_Y, x1: 8220, y1: GROUND_Y + 112 },
    { x0: 8460, y0: GROUND_Y + 112, x1: 8700, y1: GROUND_Y }
  ];

  // Solid Grounded Masonry Walkable Floors (zero floating cliff-rock slabs!)
  const PLATFORMS = [
    { x: 1180, y: GROUND_Y - 48,  w: 245, h: 12 }, // Level 01 Banyan chabutra
    { x: 3270, y: GROUND_Y - 102, w: 220, h: 14 }, // Level 02 Forest Shrine masonry top
    { x: 4530, y: GROUND_Y - 102, w: 215, h: 14 }, // Level 03 Riverbed Aqueduct masonry top
    { x: 6900, y: GROUND_Y - 102, w: 215, h: 14 }, // Level 04 Seven Steps Altar masonry top
    { x: 7620, y: GROUND_Y - 102, w: 230, h: 14 }  // Level 05 Baori Upper Walkway masonry top
  ];

  // Moving Timber Bridges in open sections only (never clipping across buildings)
  const MOVING_PLATFORMS = [
    { x: 4860, baseX: 4860, y: GROUND_Y - 82, w: 120, h: 12, range: 110, speed: 1.2, dx: 0 }
  ];

  const LADDERS = [
    { x: 3470, topY: GROUND_Y - 102, bottomY: GROUND_Y, halfW: 28 }
  ];

  const BREAKABLES = [
    { id: 'brk_1', assetId: 'prop_wooden_crates', x: 2340, y: GROUND_Y + 4, h: 68, broken: false },
    { id: 'brk_2', assetId: 'prop_wooden_crates', x: 4290, y: GROUND_Y + 4, h: 68, broken: false },
    { id: 'brk_3', assetId: 'prop_wooden_crates', x: 6320, y: GROUND_Y + 4, h: 68, broken: false }
  ];

  const NPCS = [
    { id: 'npc_devraj', assetId: 'npc_devraj', portraitId: 'portrait_devraj', name: 'Elder Devraj', x: 1275, y: GROUND_Y - 48, h: 104 },
    { id: 'npc_meera',  assetId: 'npc_meera',  portraitId: 'portrait_meera',  name: 'Meera',        x: 1525, y: GROUND_Y,      h: 100 }
  ];

  const ENEMIES = [
    { id: 'en_forest_1', name: 'Bramble Stone Sentinel', homeX: 2560, x: 2560, y: GROUND_Y, patrolRange: 130, maxHp: 65, damage: 12, speed: 92, kind: 'forest', archetype: 'skirmisher', spriteRole: 'desert_bandit', essence: 30 },
    { id: 'en_forest_2', name: 'Mossbound Shield-Bearer', homeX: 2940, x: 2940, y: GROUND_Y, patrolRange: 120, maxHp: 90, damage: 15, speed: 80, kind: 'forest', archetype: 'shield', spriteRole: 'shield_bandit', essence: 35 },
    { id: 'en_forest_3', name: 'Vine-Woven Scout',       homeX: 2150, x: 2150, y: GROUND_Y, patrolRange: 110, maxHp: 55, damage: 11, speed: 98, kind: 'forest', archetype: 'skirmisher', spriteRole: 'ashen_scout', essence: 25 },
    { id: 'en_river_1',  name: 'Canyon Sand-Slinger',     homeX: 4160, x: 4160, y: GROUND_Y, patrolRange: 140, maxHp: 80, damage: 14, speed: 92, kind: 'river', archetype: 'ranger', spriteRole: 'ashen_ritualist', essence: 35 },
    { id: 'en_river_2',  name: 'Aqueduct Ash-Raider',     homeX: 5060, x: 5060, y: GROUND_Y, patrolRange: 130, maxHp: 90, damage: 16, speed: 102, kind: 'river', archetype: 'skirmisher', spriteRole: 'desert_bandit', essence: 40 },
    { id: 'en_temple_1', name: 'Shadow Temple Warden',    homeX: 6160, x: 6160, y: GROUND_Y, patrolRange: 140, maxHp: 100, damage: 18, speed: 118, kind: 'shadow', archetype: 'dasher', spriteRole: 'ashen_scout', essence: 45 },
    { id: 'en_temple_2', name: 'Sanctum Shield Guard',    homeX: 6610, x: 6610, y: GROUND_Y, patrolRange: 130, maxHp: 110, damage: 18, speed: 95, kind: 'shadow', archetype: 'shield', spriteRole: 'shield_bandit', essence: 45 },
    { id: 'en_baori_1',  name: 'Baori Sentinel Shade',    homeX: 7460, x: 7460, y: GROUND_Y, patrolRange: 110, maxHp: 105, damage: 19, speed: 108, kind: 'shadow', archetype: 'dasher', spriteRole: 'fortress_captain', essence: 50 }
  ];

  // Sandstone Grapple Anchor Rings (accessible via [Q] / [H] Grappling Hook)
  const GRAPPLE_POINTS = [
    { id: 'grp_forest', x: 3290, y: 412, landingX: 3310, landingY: GROUND_Y - 102 },
    { id: 'grp_river',  x: 4920, y: 418, landingX: 4910, landingY: GROUND_Y - 82 },
    { id: 'grp_baori',  x: 7640, y: 410, landingX: 7660, landingY: GROUND_Y - 102 }
  ];

  const BOSS = {
    id: 'boss_guardian',
    name: 'The Forgotten Guardian',
    x: 10220,
    y: GROUND_Y,
    triggerX: 9420,
    arenaMinX: 9380,
    arenaMaxX: 10500,
    hp: 300,
    maxHp: 300
  };

  const FOREGROUND = [
    { assetId: 'prop_boulder_large',  wx: 130,  y: VIEW_HEIGHT + 8,  h: 116 },
    { assetId: 'prop_grass_clumps',   wx: 510,  y: VIEW_HEIGHT + 6,  h: 72 },
    { assetId: 'fg_framing_pack',     wx: 1100, y: VIEW_HEIGHT + 14, h: 142 },
    { assetId: 'prop_exposed_roots',  wx: 2050, y: VIEW_HEIGHT + 10, h: 82 },
    { assetId: 'prop_grass_clumps',   wx: 2850, y: VIEW_HEIGHT + 6,  h: 76 },
    { assetId: 'prop_cactus_cluster', wx: 3920, y: VIEW_HEIGHT + 8,  h: 106 },
    { assetId: 'prop_boulder_large',  wx: 5120, y: VIEW_HEIGHT + 8,  h: 120, flipX: true },
    { assetId: 'prop_fallen_leaves',  wx: 6120, y: VIEW_HEIGHT + 4,  h: 62 },
    { assetId: 'fg_framing_pack',     wx: 7260, y: VIEW_HEIGHT + 14, h: 140 },
    { assetId: 'prop_boulder_large',  wx: 9340, y: VIEW_HEIGHT + 8,  h: 114 }
  ];

  const SYMBOLS = [
    { id: 'symbol_01', key: 'cloud_catcher',   assetId: 'prop_water_symbol_hero',  x: 3380, y: GROUND_Y - 148, puzzleId: 'cloud_catcher' },
    { id: 'symbol_02', key: 'aravalli_spring', assetId: 'prop_collectible_symbol', x: 4675, y: GROUND_Y - 148, puzzleId: 'aravalli_spring' },
    { id: 'symbol_03', key: 'seven_steps',     assetId: 'prop_carved_symbol',      x: 7005, y: GROUND_Y - 148, puzzleId: 'seven_steps' }
  ];

  const INTERACTABLES = [
    { id: 'int_neera_door',     x: 340,  y: GROUND_Y - 45,  radius: 75,  kind: 'inspect',  material: 'wood',  prompt: 'Inspect Home Door',        usageNote: 'Object Note: Grants Father’s Brass Seal Sketch — pair with Mineral Shard to draft Monsoon Filter Design [I].' },
    { id: 'int_clay_matkas',    x: 635,  y: GROUND_Y - 30,  radius: 65,  kind: 'inspect',  material: 'pot',   prompt: 'Examine Clay Matkas',      usageNote: 'Object Note: Collect Mineral-Ringed Shard — combine with Brass Seal Sketch in Satchel [I] for +15 Max HP.' },
    { id: 'int_cart_supplies',  x: 825,  y: GROUND_Y - 40,  radius: 70,  kind: 'inspect',  material: 'wood',  prompt: 'Search Farmer Bullock Cart', usageNote: 'Object Note: Village grain cart holds +20 Ancient Essence & notes on the Aranyagarh harvest.' },
    { id: 'int_notice_board',   x: 910,  y: GROUND_Y - 52,  radius: 78,  kind: 'read',     material: 'wood',  prompt: 'Read Notice Board',        usageNote: 'Object Note: Grants Panchayat Decree Rubbing — weave with Indigo Swatch at Loom for Bow Damage Design.' },
    { id: 'int_devraj',         x: 1275, y: GROUND_Y - 68,  radius: 88,  kind: 'talk',     material: 'stone', prompt: 'Talk to Elder Devraj',     usageNote: 'Story Ally: Devraj reveals Arjun’s water survey & opens his Campaign Side Quest.' },
    { id: 'int_loom_station',   x: 1445, y: GROUND_Y - 45,  radius: 75,  kind: 'workshop', material: 'wood',  prompt: "Use Meera's Drafting Loom", usageNote: 'Craft Station: Combine collected materials into Monsoon Filter & Indigo Banner Designs!' },
    { id: 'int_meera',          x: 1525, y: GROUND_Y - 45,  radius: 85,  kind: 'talk',     material: 'wood',  prompt: 'Talk to Meera',            usageNote: 'Story Ally: Gifts Indigo Swatch & rewards Guild Relic when Riverbed conduits are restored.' },
    { id: 'int_village_tablet', x: 1730, y: GROUND_Y - 48,  radius: 82,  kind: 'read',     material: 'stone', prompt: 'Read Trail Inscription',   usageNote: 'Object Note: Grants Aqueduct Viaduct Sketch — pair with Sunfire Amber in Act 2 for Solar Prism Design.' },

    // Level 02 Forest Shrine Puzzle (Symbol 01)
    { id: 'int_puzzle_cloud',   x: 3380, y: GROUND_Y - 130, radius: 85,  kind: 'puzzle',   material: 'stone', prompt: 'Activate Forest Shrine (Symbol 01)', puzzleId: 'cloud_catcher', usageNote: 'Mechanism: Rotate sandstone troughs to route rainwater into the cistern & unlock Cloud-Catcher.' },

    // Level 03 Riverbed Channel Puzzle (Symbol 02)
    { id: 'int_puzzle_spring',  x: 4675, y: GROUND_Y - 130, radius: 85,  kind: 'puzzle',   material: 'water', prompt: 'Redirect Riverbed Channels (Symbol 02)', puzzleId: 'aravalli_spring', usageNote: 'Mechanism: Unblock silt trap & align bronze valves to awaken Meera’s dye conduit.' },

    // Level 04 Temple Inscription & Seven Steps Puzzle (Symbol 03)
    { id: 'int_tablet',         x: 5760, y: GROUND_Y - 48,  radius: 82,  kind: 'read',     material: 'stone', prompt: 'Study Temple Inscription', usageNote: 'Object Note: Reveals the 7-tier sequence & adds Tablet Rubbing for Seven-Step Harmonic Design [I].' },
    { id: 'int_puzzle_steps',   x: 7005, y: GROUND_Y - 130, radius: 85,  kind: 'puzzle',   material: 'stone', prompt: 'Align Seven Steps Altar (Symbol 03)', puzzleId: 'seven_steps', usageNote: 'Mechanism: Press the 7 ascending hydrological tiers in order from Monsoon Sky to Deep Aquifer.' },

    // Level 05 Baori Multi-Floor Upper Lever & 3-Symbol Gate
    { id: 'int_baori_lever',    x: 7740,  y: GROUND_Y - 130, radius: 85,  kind: 'activate', material: 'metal', prompt: 'Pull Upper Walkway Valve', usageNote: 'Mechanism: Vents subterranean pressure & fully refills your Water Pulse (SP).' },
    { id: 'int_baori_gate',     x: 7915,  y: GROUND_Y - 52,  radius: 96,  kind: 'activate', material: 'metal', prompt: 'Activate Three-Symbol Baori Gate', usageNote: 'Requirement: Embed all 3 Water Symbols to unseal the Great Stepwell descending stairs.' },
    { id: 'int_baori_basin',    x: 8340,  y: GROUND_Y + 95,  radius: 115, kind: 'activate', material: 'water', prompt: 'Awaken Baori Water Network', usageNote: 'Nexus Core: Ignites Aranyagarh’s lower reservoir & opens the Forgotten Guardian Sanctum.' },
    { id: 'int_act1_exit',      x: 10640, y: GROUND_Y - 48,  radius: 98,  kind: 'portal',   material: 'stone', prompt: 'Travel East to Act 2 — Kingdom of Sand', targetAct: 'act_2', usageNote: 'Region Portal: Step through after calming the Forgotten Guardian to continue to Act 2.' }
  ];

  const gates = [
    { id: 'baori_gate', x: 7930, unlocked: false }
  ];

  function getGroundYAt(x) {
    if (x > 7980 && x < 8700) {
      const tDown = Math.min(1, Math.max(0, (x - 7980) / 240));
      const tUp   = Math.min(1, Math.max(0, (8700 - x) / 240));
      return GROUND_Y + 112 * Math.min(tDown, tUp);
    }
    return GROUND_Y;
  }

  function getZoneAt(x) {
    return ZONES.find(z => x >= z.startX && x < z.endX) || ZONES[ZONES.length - 1];
  }

  return {
    width: WORLD_WIDTH,
    viewHeight: VIEW_HEIGHT,
    groundY: GROUND_Y,
    baoriChasmStart: 7980,
    baoriChasmEnd: 8700,
    ZONES,
    ARCHITECTURE,
    PROPS,
    STAIRS,
    PLATFORMS,
    MOVING_PLATFORMS,
    LADDERS,
    BREAKABLES,
    NPCS,
    ENEMIES,
    GRAPPLE_POINTS,
    BOSS,
    FOREGROUND,
    SYMBOLS,
    INTERACTABLES,
    gates,
    getGroundYAt,
    getZoneAt
  };
})();
