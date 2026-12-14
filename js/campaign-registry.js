window.TFT = window.TFT || {};

window.TFT.CampaignRegistry = (function () {
  const ACTS = [
    { id: 'act_1', num: 1, title: 'Act 1 — Aranyagarh & Ancient Water Network', unlocked: true, artworkReady: true },
    { id: 'act_2', num: 2, title: 'Act 2 — The Kingdom of Sand', unlocked: true, artworkReady: true },
    { id: 'act_3', num: 3, title: 'Act 3 — Broken Kingdom & Emerald Ruins', unlocked: true, artworkReady: true },
    { id: 'act_4', num: 4, title: 'Act 4 — The Sunken City', unlocked: true, artworkReady: true },
    { id: 'act_5', num: 5, title: 'Act 5 — The Last Gate', unlocked: true, artworkReady: true }
  ];

  const LEVELS = [
    { id: 'level_01', num: 1,  act: 'act_1', title: '01 The Forgotten Village',  boss: null, playable: true },
    { id: 'level_02', num: 2,  act: 'act_1', title: '02 The Whispering Forest',  boss: null, playable: true },
    { id: 'level_03', num: 3,  act: 'act_1', title: '03 The Lost Riverbed',      boss: null, playable: true },
    { id: 'level_04', num: 4,  act: 'act_1', title: '04 The Silent Temple',      boss: null, playable: true },
    { id: 'level_05', num: 5,  act: 'act_1', title: '05 The Ancient Baori',      boss: null, playable: true },
    { id: 'level_06', num: 6,  act: 'act_1', title: '06 The Forgotten Guardian', boss: 'Forgotten Guardian', playable: true },
    { id: 'level_07', num: 7,  act: 'act_2', title: '07 Beyond the Baori',       boss: null, playable: true },
    { id: 'level_08', num: 8,  act: 'act_2', title: '08 The Shifting Sands',     boss: null, playable: true },
    { id: 'level_09', num: 9,  act: 'act_2', title: '09 The Lost Caravan',       boss: null, playable: true },
    { id: 'level_10', num: 10, act: 'act_2', title: '10 The Sunfire Citadel',    boss: 'Sand Wraith', playable: true },
    { id: 'level_11', num: 11, act: 'act_3', title: '11 The Fallen Kingdom',     boss: null, playable: true },
    { id: 'level_12', num: 12, act: 'act_3', title: '12 The Ashen Stronghold',   boss: 'Fallen Commander', playable: true },
    { id: 'level_13', num: 13, act: 'act_3', title: '13 The Emerald Ruins',      boss: 'Ashen Commander', playable: true },
    { id: 'level_14', num: 14, act: 'act_3', title: '14 The Temple of Roots',    boss: 'Root Guardian', playable: true },
    { id: 'level_15', num: 15, act: 'act_4', title: '15 The Drowned Passage',    boss: null, playable: true },
    { id: 'level_16', num: 16, act: 'act_4', title: '16 The City Below',         boss: null, playable: true },
    { id: 'level_17', num: 17, act: 'act_4', title: '17 The Drowned Palace',     boss: 'Drowned King', playable: true },
    { id: 'level_18', num: 18, act: 'act_4', title: '18 The Heart of the City',  boss: null, playable: true },
    { id: 'level_19', num: 19, act: 'act_5', title: '19 The Ashen Throne',       boss: 'Keeper of the Last Gate', playable: true },
    { id: 'level_20', num: 20, act: 'act_5', title: '20 The Last Guardian',      boss: 'Last Guardian', playable: true }
  ];

  const SKILLS = [
    { id: 'blade_tempo',    branch: 'Blade', cost: 40,  name: 'Desert Cyclone (Combo +20%)', desc: 'Increases 3-hit sword combo finisher & normal slash damage by 20%.' },
    { id: 'parry_mastery',  branch: 'Blade', cost: 50,  name: 'Guardian Parry Mastery',      desc: 'Widens timed parry window and restores +35 SP & +3 Arrows on counter.' },
    { id: 'quiver_expand',  branch: 'Bow',   cost: 40,  name: 'Expanded Quiver (+6 Arrows)', desc: 'Increases quiver capacity from 12 to 18 and speeds bow reload.' },
    { id: 'hydro_pierce',   branch: 'Bow',   cost: 60,  name: 'Hydro-Pierce Arrow [4]',      desc: 'Unlocks piercing water arrows (costs 18 SP) that travel through multiple foes.' },
    { id: 'sunfire_shot',   branch: 'Bow',   cost: 80,  name: 'Sunfire Explosive Arrow [5]', desc: 'Unlocks fiery sun-tipped arrows (costs 24 SP) dealing high blast & shield damage.' },
    { id: 'vital_reserve',  branch: 'Hydro', cost: 55,  name: 'Aravalli Vitality (+30 HP)',  desc: 'Raises Neera’s maximum Health from 100 to 130.' }
  ];

  const RELICS = [
    { id: 'relic_baori_heart',   name: 'Baori Heartstone',     img: 'assets/props/prop_water_symbol_hero.png', desc: 'Ancient hydrological core boosting passive SP regeneration by +40%.' },
    { id: 'relic_indigo_charm',  name: 'Meera’s Indigo Charm', img: 'assets/props/prop_hanging_cloth.png',     desc: 'Woven guild charm increasing Arrow damage by +15%.' },
    { id: 'relic_guardian_crest',name: 'Forgotten Guardian Crest', img: 'assets/props/prop_carved_symbol.png', desc: 'Proof that the Guardian was Aranyagarh’s protector against the Ashen Order.' }
  ];

  const MATERIALS = [
    { id: 'satchel_journal',        name: "Explorer's Satchel & Journal", img: 'assets/portraits/portrait_neera_head.png',    useHint: 'Inspect anytime in [J] Journal.', desc: 'Leather field satchel carrying Arjun and Neera’s notes on Aranyagarh.' },
    { id: 'father_seal_note',       name: "Father's Brass Seal Sketch",   img: 'assets/props/prop_village_sign.png',          useHint: 'Combine with Mineral-Ringed Shard to draft Monsoon Filter Design.', desc: 'Rubbing from Neera’s teak lintel revealing Aravalli siphon geometry.' },
    { id: 'matka_mineral',          name: 'Mineral-Ringed Shard',         img: 'assets/props/prop_broken_pottery.png',        useHint: 'Combine with Father’s Brass Seal Sketch to craft Monsoon Filter Design.', desc: 'Mineral-crusted terracotta filter shard from West Lane.' },
    { id: 'panchayat_decree',       name: 'Panchayat Decree Rubbing',     img: 'assets/props/prop_notice_board_hero.png',     useHint: 'Combine with Indigo Dye Swatch at Meera’s Loom for Indigo Banner Design.', desc: 'Council parchment detailing the ancient weaver and hydrology guild seal.' },
    { id: 'indigo_sample',          name: 'Indigo Dye Cloth Swatch',      img: 'assets/props/prop_hanging_cloth.png',         useHint: 'Weave with Panchayat Decree to craft Meera’s Indigo Banner Design.', desc: 'Hand-spun indigo textile gifted by Meera at Banyan Square.' },
    { id: 'aqueduct_keystone_note', name: 'Aqueduct Viaduct Sketch',      img: 'assets/props/prop_water_channel.png',         useHint: 'Pair with Sunfire Amber Shard (Act 2) for Solar Prism Conduit Design.', desc: 'Architectural blueprint of the elevated sandstone viaduct.' },
    { id: 'seven_steps_rubbing',    name: 'Temple Hydrological Tablet',   img: 'assets/props/prop_ancient_tablet.png',        useHint: 'Combine with Emerald Root Resin (Act 3) for Seven-Step Harmonic Design.', desc: 'Seven descending sacred tiers uniting rain, soil, and bedrock.' },
    { id: 'sunfire_amber',          name: 'Sunfire Amber Shard',          img: 'assets/props/prop_collectible_symbol.png',    useHint: 'Pair with Aqueduct Viaduct Sketch to craft Solar Prism Conduit Design.', desc: 'Refractive sandstone amber recovered in the Kingdom of Sand.' },
    { id: 'emerald_resin',          name: 'Emerald Root Resin',           img: 'assets/props/prop_exposed_roots.png',         useHint: 'Bind with Temple Tablet to craft Seven-Step Harmonic Design.', desc: 'Luminous botanical sap harvested beside the Temple of Roots.' },
    { id: 'sunken_pearl',           name: 'Sunken Conduit Pearl',         img: 'assets/props/prop_water_symbol_hero.png',     useHint: 'Activate in Satchel [I] or forge into Guardian Nexus Ward Design.', desc: 'Pressure-forged pearl condensed inside the Sunken Palace.' }
  ];

  const DESIGNS = [
    {
      id: 'design_monsoon_sieve',
      name: 'Monsoon Filter Design',
      img: 'assets/props/prop_clay_pots_stacked.png',
      ingredients: ['father_seal_note', 'matka_mineral'],
      howToUse: 'Restores +15 Max HP & passive health trickle near active water channels.',
      bonusEssence: 35,
      buffText: '+15 Max HP & Water Healing'
    },
    {
      id: 'design_indigo_banner',
      name: "Meera's Indigo Banner Design",
      img: 'assets/props/prop_fabric_awning.png',
      ingredients: ['indigo_sample', 'panchayat_decree'],
      howToUse: 'Equip on your quiver to boost Bow Damage +15% & +2 Max Arrows.',
      bonusEssence: 40,
      buffText: '+15% Bow Dmg & +2 Arrows'
    },
    {
      id: 'design_solar_prism',
      name: 'Solar Prism Conduit Design',
      img: 'assets/props/prop_wheel_valve.png',
      ingredients: ['aqueduct_keystone_note', 'sunfire_amber'],
      howToUse: 'Focuses sunlight through sandstone ducts: +30% SP Regen & glowing puzzle pulse.',
      bonusEssence: 55,
      buffText: '+30% SP Regeneration'
    },
    {
      id: 'design_harmonic_mandala',
      name: 'Seven-Step Harmonic Design',
      img: 'assets/props/prop_carved_symbol.png',
      ingredients: ['seven_steps_rubbing', 'emerald_resin'],
      howToUse: 'Etch onto your Talwar hilt: +20% Sword & Heavy Strike damage.',
      bonusEssence: 70,
      buffText: '+20% Sword Damage'
    },
    {
      id: 'design_nexus_ward',
      name: 'Sunken Nexus Ward Design',
      img: 'assets/props/prop_water_symbol_hero.png',
      ingredients: ['sunken_pearl', 'indigo_sample'],
      howToUse: 'Fortifies spirit for the Last Gate: +20 Max HP & +15% All Damage.',
      bonusEssence: 90,
      buffText: '+20 Max HP & +15% All Dmg'
    }
  ];

  const SIDE_QUESTS = [
    { id: 'quest_devraj_survey',  title: "Elder Devraj's Water Survey", giver: 'Elder Devraj', rewardEssence: 75,  rewardRelic: 'relic_baori_heart', desc: 'Speak with Elder Devraj in Aranyagarh and inspect both the Eastern Boundary Stone and Temple Inscription.' },
    { id: 'quest_meera_conduit',  title: "Meera's Riverbed Supply",     giver: 'Meera',        rewardEssence: 75,  rewardRelic: 'relic_indigo_charm', desc: 'Speak with Meera in Bazaar Square and solve the Aravalli Spring conduit puzzle in Level 03.' },
    { id: 'quest_meera_tapestry', title: "Meera's Artisan Loom Design", giver: 'Meera',        rewardEssence: 95,  rewardRelic: null,                 desc: 'Collect Indigo Cloth & Panchayat Decree (or Mineral Shard + Brass Seal) and draft an Artisan Design in Satchel [I] / Loom!' },
    { id: 'quest_devraj_cipher',  title: "Arjun & Devraj's Caravan Trail", giver: 'Elder Devraj', rewardEssence: 120, rewardRelic: null,              desc: 'Meet Elder Devraj at the Act 2 Caravan Camp and uncover the Sunfire Amber cipher.' }
  ];

  return { ACTS, LEVELS, SKILLS, RELICS, MATERIALS, DESIGNS, SIDE_QUESTS };
})();
