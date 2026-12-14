window.TFT = window.TFT || {};

window.TFT.RegionLevels = (function () {
  const GY = 588;
  const VH = 720;

  function makeActLevel(cfg) {
    return Object.assign({
      actId: cfg.id,
      viewHeight: VH,
      groundY: GY,
      baoriChasmStart: -1,
      baoriChasmEnd: -1,
      SYMBOLS: [],
      MOVING_PLATFORMS: [],
      LADDERS: [],
      NPCS: [],
      FOREGROUND: [],
      gates: [],
      getGroundYAt: () => GY,
      getZoneAt: (x) => cfg.ZONES.find(z => x >= z.startX && x < z.endX) || cfg.ZONES[cfg.ZONES.length - 1]
    }, cfg);
  }

  const ACT_2 = makeActLevel({
    id: 'act_2',
    width: 7200,
    bgKey: 'bg_act2_sand_sky',
    groundTint: 'rgba(218, 162, 74, 0.22)',
    ZONES: [
      { id: 'level_07', startX: 0,    endX: 1800, checkpointId: 'cp_lvl7',  checkpointX: 200,  checkpointY: GY, surface: 'sandstone' },
      { id: 'level_08', startX: 1800, endX: 3600, checkpointId: 'cp_lvl8',  checkpointX: 1920, checkpointY: GY, surface: 'soil' },
      { id: 'level_09', startX: 3600, endX: 5400, checkpointId: 'cp_lvl9',  checkpointX: 3740, checkpointY: GY, surface: 'sandstone' },
      { id: 'level_10', startX: 5400, endX: 7200, checkpointId: 'cp_lvl10', checkpointX: 5540, checkpointY: GY, surface: 'stone' }
    ],
    ARCHITECTURE: [
      { assetId: 'asset_wall_modular_03', cx: 280,  y: GY + 6,  h: 118 },
      { assetId: 'arch_ruined_dwelling',  cx: 980,  y: GY + 8,  h: 270 },
      { assetId: 'asset_stairs_modular_02', cx: 2150, y: GY + 6, h: 114, flipX: true },
      { assetId: 'asset_stepwell_section_01', cx: 2380, y: GY + 6, h: 108 },
      { assetId: 'asset_wall_modular_03', cx: 3920, y: GY + 6,  h: 118 },
      { assetId: 'arch_ruined_dwelling',  cx: 4550, y: GY + 8,  h: 270, flipX: true },
      { assetId: 'asset_wall_modular_01', cx: 5640, y: GY + 6,  h: 124 },
      { assetId: 'arch_sunfire_citadel',  cx: 6040, y: GY + 8,  h: 390 }
    ],
    PROPS: [
      { assetId: 'prop_village_sign',     cx: 120,  y: GY + 4, h: 102 },
      { assetId: 'prop_dry_tree',         cx: 480,  y: GY + 6, h: 185 },
      { assetId: 'prop_cactus_cluster',   cx: 1520, y: GY + 4, h: 92 },
      { assetId: 'prop_ancient_tablet',   cx: 2380, y: GY - 100, h: 96 },
      { assetId: 'prop_market_stall',     cx: 2560, y: GY + 4, h: 128 },
      { assetId: 'prop_bullock_cart',     cx: 3820, y: GY + 5, h: 98 },
      { assetId: 'prop_abandoned_goods',  cx: 4040, y: GY + 4, h: 68 },
      { assetId: 'prop_lever_up',         cx: 5340, y: GY + 4, h: 74, id: 'prop_act2_lever' },
      { assetId: 'prop_sluice_gate',      cx: 5790, y: GY + 6, h: 158, id: 'prop_act2_gate' },
      { assetId: 'prop_door_open',        cx: 7020, y: GY + 6, h: 146 }
    ],
    NPCS: [
      { id: 'npc_devraj_camp', assetId: 'npc_devraj', portraitId: 'portrait_devraj', name: 'Elder Devraj', x: 2680, y: GY, h: 104 }
    ],
    STAIRS: [
      { x0: 2020, y0: GY, x1: 2275, y1: GY - 102 }
    ],
    PLATFORMS: [
      { x: 2270, y: GY - 102, w: 215, h: 14 },
      { x: 4820, y: GY - 92,  w: 220, h: 14 }
    ],
    MOVING_PLATFORMS: [
      { x: 2820, baseX: 2820, y: GY - 82, w: 120, h: 12, range: 110, speed: 1.25, dx: 0 }
    ],
    GRAPPLE_POINTS: [
      { id: 'grp_sand_1', x: 2420, y: 410, landingX: 2390, landingY: GY - 102 },
      { id: 'grp_sand_2', x: 4920, y: 418, landingX: 4920, landingY: GY - 92 }
    ],
    BREAKABLES: [
      { id: 'brk_s1', assetId: 'prop_wooden_crates', x: 1620, y: GY + 4, h: 68, broken: false },
      { id: 'brk_s2', assetId: 'prop_wooden_crates', x: 4240, y: GY + 4, h: 68, broken: false },
      { id: 'brk_s3', assetId: 'prop_wooden_crates', x: 5480, y: GY + 4, h: 68, broken: false }
    ],
    ENEMIES: [
      { id: 'en_s0', name: 'Dune Outrider',          homeX: 740,  x: 740,  y: GY, patrolRange: 110, maxHp: 80,  damage: 14, speed: 112, kind: 'river', archetype: 'skirmisher', spriteRole: 'desert_bandit',    essence: 35 },
      { id: 'en_s1', name: 'Dune Skirmisher',        homeX: 1260, x: 1260, y: GY, patrolRange: 130, maxHp: 95,  damage: 16, speed: 108, kind: 'river', archetype: 'skirmisher', spriteRole: 'ashen_scout',      essence: 40 },
      { id: 'en_s2', name: 'Citadel Sand-Stalker',   homeX: 3040, x: 3040, y: GY, patrolRange: 140, maxHp: 105, damage: 18, speed: 95,  kind: 'river', archetype: 'stalker',    spriteRole: 'sand_stalker',     essence: 45 },
      { id: 'en_s3', name: 'Caravan Shield-Warden',  homeX: 4460, x: 4460, y: GY, patrolRange: 130, maxHp: 130, damage: 20, speed: 85,  kind: 'river', archetype: 'shield',     spriteRole: 'shield_bandit',    essence: 55 },
      { id: 'en_s4', name: 'Sunfire Heavy Brute',    homeX: 5080, x: 5080, y: GY, patrolRange: 130, maxHp: 140, damage: 22, speed: 92,  kind: 'shadow',archetype: 'heavy',      spriteRole: 'desert_brute',     essence: 60 },
      { id: 'en_s5', name: 'Sunfire Ritualist',      homeX: 5580, x: 5580, y: GY, patrolRange: 110, maxHp: 120, damage: 20, speed: 96,  kind: 'shadow',archetype: 'ranger',     spriteRole: 'ashen_ritualist',  essence: 65 }
    ],
    BOSSES: [
      { id: 'boss_sand_wraith', name: 'The Sand Wraith', style: 'sand_wraith', spriteRole: 'sand_wraith', x: 6560, y: GY, triggerX: 5980, arenaMinX: 5840, arenaMaxX: 6960, hp: 360, maxHp: 360, essence: 180, nextAct: 'act_3' }
    ],
    INTERACTABLES: [
      { id: 'int_act2_lore',   x: 2380, y: GY - 130, radius: 85,  kind: 'read',     material: 'stone', prompt: 'Read Desert Caravan Log',   usageNote: 'Object Note: Archives Arjun’s expedition path through the Kingdom of Sand.' },
      { id: 'int_act2_devraj', x: 2680, y: GY - 48,  radius: 90,  kind: 'talk',     material: 'stone', prompt: 'Speak with Elder Devraj',   usageNote: 'Story Ally: Devraj meets you eastward with clues about Sunfire Amber & the Ashen Order.' },
      { id: 'int_act2_amber',  x: 4040, y: GY - 36,  radius: 82,  kind: 'inspect',  material: 'stone', prompt: 'Gather Sunfire Amber Shard',usageNote: 'Crafting Material: Combine with Aqueduct Viaduct Sketch in Satchel [I] for Solar Prism Design.' },
      { id: 'int_act2_bench',  x: 4920, y: GY - 120, radius: 85,  kind: 'workshop', material: 'wood',  prompt: 'Caravan Drafting Table',    usageNote: 'Craft Station: Assemble Solar Prism Conduit Design (+30% SP Regen) before the Citadel.' },
      { id: 'int_act2_lever',  x: 5340, y: GY - 40,  radius: 85,  kind: 'activate', material: 'metal', prompt: 'Open Sunfire Citadel Gate', usageNote: 'Mechanism: Releases the heavy sandstone sluice gate guarding the Sand Wraith.' },
      { id: 'int_act2_exit',   x: 7020, y: GY - 50,  radius: 100, kind: 'portal',   material: 'stone', prompt: 'Enter Act 3 — Broken Kingdom', targetAct: 'act_3', usageNote: 'Region Portal: Unlocks once the Sand Wraith is calmed.' }
    ],
    gates: [
      { id: 'citadel_gate', x: 5790, unlocked: false }
    ]
  });

  const ACT_3 = makeActLevel({
    id: 'act_3',
    width: 7200,
    bgKey: 'bg_act3_emerald_sky',
    groundTint: 'rgba(56, 128, 70, 0.22)',
    ZONES: [
      { id: 'level_11', startX: 0,    endX: 1800, checkpointId: 'cp_lvl11', checkpointX: 200,  checkpointY: GY, surface: 'stone' },
      { id: 'level_12', startX: 1800, endX: 3600, checkpointId: 'cp_lvl12', checkpointX: 1920, checkpointY: GY, surface: 'stone' },
      { id: 'level_13', startX: 3600, endX: 5400, checkpointId: 'cp_lvl13', checkpointX: 3740, checkpointY: GY, surface: 'soil' },
      { id: 'level_14', startX: 5400, endX: 7200, checkpointId: 'cp_lvl14', checkpointX: 5540, checkpointY: GY, surface: 'soil' }
    ],
    ARCHITECTURE: [
      { assetId: 'arch_ruined_dwelling',      cx: 480,  y: GY + 8,  h: 270 },
      { assetId: 'asset_wall_modular_01',     cx: 1860, y: GY + 6,  h: 124 },
      { assetId: 'arch_banyan_tree',          cx: 3820, y: GY + 12, h: 390 },
      { assetId: 'asset_stepwell_section_01', cx: 5260, y: GY + 6,  h: 108 },
      { assetId: 'arch_banyan_tree',          cx: 5620, y: GY + 12, h: 350, flipX: true },
      { assetId: 'arch_emerald_temple_roots', cx: 6160, y: GY + 10, h: 420 }
    ],
    PROPS: [
      { assetId: 'prop_ancient_tablet',  cx: 1320, y: GY + 4, h: 104 },
      { assetId: 'prop_broken_pillar',   cx: 2140, y: GY + 5, h: 138 },
      { assetId: 'prop_market_stall_hero', cx: 3500, y: GY + 5, h: 146 },
      { assetId: 'prop_exposed_roots',   cx: 3560, y: GY + 6, h: 76 },
      { assetId: 'prop_village_lantern', cx: 5620, y: GY + 2, h: 56 },
      { assetId: 'prop_door_open',       cx: 7020, y: GY + 6, h: 146 }
    ],
    NPCS: [
      { id: 'npc_meera_emerald', assetId: 'npc_meera', portraitId: 'portrait_meera', name: 'Meera', x: 3540, y: GY, h: 100 }
    ],
    STAIRS: [],
    PLATFORMS: [
      { x: 5150, y: GY - 102, w: 220, h: 14 }
    ],
    GRAPPLE_POINTS: [
      { id: 'grp_em_1', x: 5240, y: 406, landingX: 5260, landingY: GY - 102 }
    ],
    BREAKABLES: [
      { id: 'brk_e1', assetId: 'prop_wooden_crates', x: 1620, y: GY + 4, h: 68, broken: false },
      { id: 'brk_e2', assetId: 'prop_wooden_crates', x: 3420, y: GY + 4, h: 68, broken: false },
      { id: 'brk_e3', assetId: 'prop_wooden_crates', x: 5440, y: GY + 4, h: 68, broken: false }
    ],
    ENEMIES: [
      { id: 'en_e0', name: 'Ashen Advance Scout',  homeX: 720,  x: 720,  y: GY, patrolRange: 120, maxHp: 110, damage: 18, speed: 115, kind: 'shadow', archetype: 'dasher',     spriteRole: 'ashen_scout',      essence: 50 },
      { id: 'en_e1', name: 'Ashen Vanguard',       homeX: 1040, x: 1040, y: GY, patrolRange: 130, maxHp: 135, damage: 20, speed: 105, kind: 'shadow', archetype: 'shield',     spriteRole: 'shield_bandit',    essence: 55 },
      { id: 'en_e1b',name: 'Stronghold Ritualist', homeX: 1680, x: 1680, y: GY, patrolRange: 110, maxHp: 115, damage: 19, speed: 95,  kind: 'river',  archetype: 'ranger',     spriteRole: 'ashen_ritualist',  essence: 55 },
      { id: 'en_e2', name: 'Emerald Brambleguard', homeX: 5040, x: 5040, y: GY, patrolRange: 120, maxHp: 130, damage: 20, speed: 108, kind: 'forest', archetype: 'heavy',      spriteRole: 'desert_brute',     essence: 55 },
      { id: 'en_e3', name: 'Rootbound Captain',    homeX: 5580, x: 5580, y: GY, patrolRange: 120, maxHp: 145, damage: 21, speed: 102, kind: 'forest', archetype: 'shield',     spriteRole: 'fortress_captain', essence: 65 }
    ],
    BOSSES: [
      { id: 'boss_fallen_commander', name: 'Fallen Commander',  style: 'fallen_commander', spriteRole: 'desert_brute',     x: 2740, y: GY, triggerX: 2180, arenaMinX: 2060, arenaMaxX: 3260, hp: 330, maxHp: 330, essence: 160 },
      { id: 'boss_ashen_commander',  name: 'Ashen Commander',   style: 'ashen_commander',  spriteRole: 'fortress_captain', x: 4680, y: GY, triggerX: 4120, arenaMinX: 4000, arenaMaxX: 5080, hp: 370, maxHp: 370, essence: 180 },
      { id: 'boss_root_guardian',    name: 'The Root Guardian', style: 'root_guardian',    x: 6560, y: GY, triggerX: 5900, arenaMinX: 5760, arenaMaxX: 6960, hp: 410, maxHp: 410, essence: 200, nextAct: 'act_4' }
    ],
    INTERACTABLES: [
      { id: 'int_act3_lore',  x: 1320, y: GY - 48,  radius: 85,  kind: 'read',     material: 'stone', prompt: 'Read Betrayal Chronicle',       usageNote: 'Archive: Uncovers how the Ashen Order sabotaged the Great Dam locks.' },
      { id: 'int_act3_meera', x: 3540, y: GY - 48,  radius: 90,  kind: 'talk',     material: 'wood',  prompt: 'Talk to Meera at Outpost',      usageNote: 'Story Ally: Meera joins the eastern camp with Emerald weaving Loom Designs.' },
      { id: 'int_act3_resin', x: 5260, y: GY - 125, radius: 85,  kind: 'inspect',  material: 'wood',  prompt: 'Collect Emerald Root Resin',    usageNote: 'Crafting Material: Combine with Temple Tablet in Satchel [I] for +20% Sword Damage Design!' },
      { id: 'int_act3_exit',  x: 7020, y: GY - 50,  radius: 100, kind: 'portal',   material: 'stone', prompt: 'Descend to Act 4 — Sunken City', targetAct: 'act_4', usageNote: 'Region Portal: Unlocks once the Root Guardian is calmed.' }
    ]
  });

  const ACT_4 = makeActLevel({
    id: 'act_4',
    width: 7200,
    bgKey: 'bg_act4_sunken_sky',
    groundTint: 'rgba(42, 148, 174, 0.24)',
    ZONES: [
      { id: 'level_15', startX: 0,    endX: 1800, checkpointId: 'cp_lvl15', checkpointX: 200,  checkpointY: GY, surface: 'stone' },
      { id: 'level_16', startX: 1800, endX: 3600, checkpointId: 'cp_lvl16', checkpointX: 1920, checkpointY: GY, surface: 'stone' },
      { id: 'level_17', startX: 3600, endX: 5400, checkpointId: 'cp_lvl17', checkpointX: 3740, checkpointY: GY, surface: 'stone' },
      { id: 'level_18', startX: 5400, endX: 7200, checkpointId: 'cp_lvl18', checkpointX: 5540, checkpointY: GY, surface: 'stone' }
    ],
    ARCHITECTURE: [
      { assetId: 'asset_stepwell_section_02', cx: 460,  y: GY + 6,   h: 200 },
      { assetId: 'arch_ancient_stepwell',     cx: 2620, y: GY + 178, h: 420 },
      { assetId: 'arch_drowned_palace',       cx: 4460, y: GY + 10,  h: 430 },
      { assetId: 'asset_stepwell_section_01', cx: 6160, y: GY + 6,   h: 190 }
    ],
    PROPS: [
      { assetId: 'prop_village_lantern', cx: 340,  y: GY + 2, h: 56 },
      { assetId: 'prop_ancient_tablet',  cx: 1380, y: GY + 4, h: 104 },
      { assetId: 'prop_village_lantern', cx: 3820, y: GY + 2, h: 56 },
      { assetId: 'prop_door_open',       cx: 7020, y: GY + 6, h: 146 }
    ],
    STAIRS: [],
    PLATFORMS: [],
    MOVING_PLATFORMS: [
      { x: 2450, baseX: 2450, y: GY - 78, w: 140, h: 12, range: 130, speed: 1.35, dx: 0 }
    ],
    GRAPPLE_POINTS: [
      { id: 'grp_sunk_1', x: 2620, y: 390, landingX: 2940, landingY: GY }
    ],
    BREAKABLES: [
      { id: 'brk_w1', assetId: 'prop_wooden_crates', x: 1620, y: GY + 4, h: 68, broken: false },
      { id: 'brk_w2', assetId: 'prop_wooden_crates', x: 5660, y: GY + 4, h: 68, broken: false }
    ],
    ENEMIES: [
      { id: 'en_w0', name: 'Submerged Sentry',      homeX: 680,  x: 680,  y: GY, patrolRange: 110, maxHp: 135, damage: 20, speed: 112, kind: 'shadow', archetype: 'skirmisher', spriteRole: 'ashen_scout',      essence: 55 },
      { id: 'en_w1', name: 'Abyssal Sluice Warden', homeX: 1040, x: 1040, y: GY, patrolRange: 130, maxHp: 150, damage: 21, speed: 114, kind: 'shadow', archetype: 'dasher',     spriteRole: 'sand_stalker',     essence: 60 },
      { id: 'en_w2', name: 'Drowned Sentinel',      homeX: 3320, x: 3320, y: GY, patrolRange: 130, maxHp: 165, damage: 22, speed: 95,  kind: 'shadow', archetype: 'shield',     spriteRole: 'shield_bandit',    essence: 65 },
      { id: 'en_w3', name: 'Sunken Tide-Caster',    homeX: 6060, x: 6060, y: GY, patrolRange: 140, maxHp: 150, damage: 22, speed: 100, kind: 'river',  archetype: 'ranger',     spriteRole: 'ashen_ritualist',  essence: 65 },
      { id: 'en_w4', name: 'Heart Vault Guardian',  homeX: 6560, x: 6560, y: GY, patrolRange: 120, maxHp: 165, damage: 24, speed: 108, kind: 'shadow', archetype: 'heavy',      spriteRole: 'desert_brute',     essence: 75 }
    ],
    BOSSES: [
      { id: 'boss_drowned_king', name: 'The Drowned King', style: 'drowned_king', x: 4920, y: GY, triggerX: 4160, arenaMinX: 4000, arenaMaxX: 5280, hp: 450, maxHp: 450, essence: 220, nextAct: 'act_5' }
    ],
    INTERACTABLES: [
      { id: 'int_act4_lore',  x: 1380, y: GY - 48, radius: 85,  kind: 'read',     material: 'stone', prompt: 'Read Sunken Core Tablet',    usageNote: 'Archive: Traces all four regional channels into the Last Gate beneath Aranyagarh.' },
      { id: 'int_act4_pearl', x: 3820, y: GY - 42, radius: 85,  kind: 'inspect',  material: 'water', prompt: 'Harvest Sunken Conduit Pearl',usageNote: 'Crafting Material: Combine with Indigo Swatch in Satchel [I] for Sunken Nexus Ward (+20 HP & +15% Dmg)!' },
      { id: 'int_act4_exit',  x: 7020, y: GY - 50, radius: 100, kind: 'portal',   material: 'water', prompt: 'Ascend to Act 5 — The Last Gate', targetAct: 'act_5', usageNote: 'Region Portal: Unlocks once the Drowned King is calmed.' }
    ]
  });

  const ACT_5 = makeActLevel({
    id: 'act_5',
    width: 4400,
    bgKey: 'bg_act5_last_gate',
    groundTint: 'rgba(116, 48, 34, 0.22)',
    ZONES: [
      { id: 'level_19', startX: 0,    endX: 2200, checkpointId: 'cp_lvl19', checkpointX: 200,  checkpointY: GY, surface: 'stone' },
      { id: 'level_20', startX: 2200, endX: 4400, checkpointId: 'cp_lvl20', checkpointX: 2360, checkpointY: GY, surface: 'stone' }
    ],
    ARCHITECTURE: [
      { assetId: 'asset_stepwell_section_01', cx: 360,  y: GY + 6,  h: 195 },
      { assetId: 'arch_ashen_throne_gate',    cx: 1220, y: GY + 10, h: 430 },
      { assetId: 'asset_stepwell_section_02', cx: 3420, y: GY + 6,  h: 210 }
    ],
    PROPS: [
      { assetId: 'prop_village_lantern', cx: 240,  y: GY + 2, h: 56 },
      { assetId: 'prop_broken_pillar',   cx: 2620, y: GY + 5, h: 145 },
      { assetId: 'prop_broken_pillar',   cx: 4040, y: GY + 5, h: 145, flipX: true },
      { assetId: 'prop_village_lantern', cx: 4160, y: GY + 2, h: 56 }
    ],
    NPCS: [
      { id: 'npc_devraj_final', assetId: 'npc_devraj', portraitId: 'portrait_devraj', name: 'Elder Devraj', x: 520, y: GY, h: 104 },
      { id: 'npc_meera_final',  assetId: 'npc_meera',  portraitId: 'portrait_meera',  name: 'Meera',        x: 610, y: GY, h: 100 }
    ],
    STAIRS: [],
    PLATFORMS: [],
    GRAPPLE_POINTS: [
      { id: 'grp_last_1', x: 3320, y: 400, landingX: 3320, landingY: GY }
    ],
    BREAKABLES: [
      { id: 'brk_l1', assetId: 'prop_wooden_crates', x: 640,  y: GY + 4, h: 68, broken: false },
      { id: 'brk_l2', assetId: 'prop_wooden_crates', x: 2480, y: GY + 4, h: 68, broken: false }
    ],
    ENEMIES: [
      { id: 'en_l1', name: 'Ashen Throne Inquisitor', homeX: 820,  x: 820,  y: GY, patrolRange: 110, maxHp: 170, damage: 24, speed: 125, kind: 'shadow', archetype: 'dasher', spriteRole: 'ashen_ritualist', essence: 80 },
      { id: 'en_l2', name: 'Nexus Flame Guard',       homeX: 2560, x: 2560, y: GY, patrolRange: 110, maxHp: 185, damage: 25, speed: 110, kind: 'shadow', archetype: 'heavy',  spriteRole: 'desert_brute',    essence: 90 }
    ],
    BOSSES: [
      { id: 'boss_keeper_gate',  name: 'Keeper of the Last Gate', style: 'keeper_gate',   spriteRole: 'fortress_captain', x: 1760, y: GY, triggerX: 1120, arenaMinX: 980,  arenaMaxX: 2040, hp: 440, maxHp: 440, essence: 240 },
      { id: 'boss_last_guardian',name: 'The Last Guardian',       style: 'last_guardian', x: 3560, y: GY, triggerX: 2820, arenaMinX: 2700, arenaMaxX: 4120, hp: 560, maxHp: 560, essence: 500, finalCampaignBoss: true }
    ],
    INTERACTABLES: [
      { id: 'int_act5_council', x: 565,  y: GY - 48, radius: 95,  kind: 'talk',   material: 'stone', prompt: 'Speak with Devraj & Meera',   usageNote: 'Final Council: Your allies gather to stand beside you before the Ashen Throne.' },
      { id: 'int_act5_seal',    x: 3940, y: GY - 50, radius: 100, kind: 'portal', material: 'water', prompt: 'Approach Sacred Water Nexus', usageNote: 'Campaign Finale: Decide the fate of the Five-Region Water Network.' }
    ]
  });

  function getActLevel(actId) {
    if (actId === 'act_2') return ACT_2;
    if (actId === 'act_3') return ACT_3;
    if (actId === 'act_4') return ACT_4;
    if (actId === 'act_5') return ACT_5;
    return window.TFT.LevelConfig;
  }

  return { getActLevel, ACT_2, ACT_3, ACT_4, ACT_5 };
})();
