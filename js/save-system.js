window.TFT = window.TFT || {};

window.TFT.SaveSystem = (function () {
  const SAVE_KEY = 'tft_aranyagarh_save_v2';
  const SETTINGS_KEY = 'tft_aranyagarh_settings_v2';

  const DEFAULT_SETTINGS = {
    masterVolume: 0.85,
    musicVolume: 0.65,
    ambienceVolume: 0.75,
    sfxVolume: 0.85,
    muted: false,
    quality: 'high',       // low | medium | high | ultra
    fpsCap: 'auto',        // auto | 30 | 60 | 120
    vfxQuality: 'full',    // full | reduced | minimal
    lightingQuality: 'high', // low | medium | high
    showFpsOverlay: false,
    language: 'en',
    tutorialHints: true,
    interactionIndicators: true,
    screenShake: true,
    subtitles: true,
    textSize: 'normal',    // normal | large | xlarge
    highContrast: false,
    reducedMotion: false,
    touchMode: 'auto',     // auto | show | hide
    touchHandedness: 'right', // right | left
    joystickSize: 1.0,     // 0.75..1.35
    touchButtonSize: 1.0,  // 0.75..1.35
    touchOpacity: 0.85,    // 0.35..1.0
    touchSensitivity: 1.0, // 0.6..1.5
    keybinds: {
      left: 'KeyA',
      right: 'KeyD',
      jump: 'Space',
      sprint: 'ShiftLeft',
      interact: 'KeyE',
      drop: 'KeyS',
      attack: 'KeyF',
      heavy: 'KeyG',
      dodge: 'KeyC',
      block: 'KeyV',
      grapple: 'KeyQ',
      reload: 'KeyR',
      special: 'KeyX'
    }
  };

  function createFreshProgress() {
    return {
      version: 3,
      savedAt: new Date().toISOString(),
      currentAct: 'act_1',
      unlockedActs: ['act_1'],
      currentZone: 'level_01',
      checkpointId: 'cp_lvl1',
      checkpointX: 210,
      checkpointY: 588,
      playerX: 210,
      playerY: 588,
      visitedZones: ['level_01'],
      unlockedCheckpoints: ['cp_lvl1'],
      symbols: {
        symbol_01: false,
        symbol_02: false,
        symbol_03: false
      },
      puzzles: {
        cloud_catcher: false,
        aravalli_spring: false,
        seven_steps: false
      },
      flags: {
        introSeen: false,
        homeDoorInspected: false,
        noticeBoardRead: false,
        devrajMet: false,
        meeraMet: false,
        villageTabletRead: false,
        tabletRead: false,
        baoriUpperValvePulled: false,
        baoriUnlocked: false,
        baoriBasinAwakened: false,
        bossDefeated: false,
        citadelUnlocked: false,
        emeraldSluiceOpened: false,
        sunkenValveOpened: false,
        act5SealOpened: false,
        endingSeen: false
      },
      essence: 50,
      swordTier: 1,
      bowTier: 1,
      unlockedSkills: [],
      relics: [],
      craftedDesigns: [],
      activeDesigns: [],
      playtimeSeconds: 0,
      quests: {
        quest_devraj_survey: 'unstarted', // unstarted | active | completed
        quest_meera_conduit: 'unstarted',
        quest_meera_tapestry: 'unstarted',
        quest_devraj_cipher: 'unstarted'
      },
      defeatedBosses: [],
      finalChoice: null,
      inspectedIds: [],
      inventoryIds: ['satchel_journal'],
      journalEntries: ['story_arrival'],
      tutorialStage: 0,
      chapterCompleted: false
    };
  }

  function validateSettings(raw) {
    const out = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    if (!raw || typeof raw !== 'object') return out;
    if (typeof raw.masterVolume === 'number') out.masterVolume = Math.max(0, Math.min(1, raw.masterVolume));
    if (typeof raw.musicVolume === 'number') out.musicVolume = Math.max(0, Math.min(1, raw.musicVolume));
    if (typeof raw.ambienceVolume === 'number') out.ambienceVolume = Math.max(0, Math.min(1, raw.ambienceVolume));
    if (typeof raw.sfxVolume === 'number') out.sfxVolume = Math.max(0, Math.min(1, raw.sfxVolume));
    if (typeof raw.muted === 'boolean') out.muted = raw.muted;
    if (['low', 'medium', 'high', 'ultra'].includes(raw.quality)) out.quality = raw.quality;
    if (['auto', '30', '60', '120'].includes(String(raw.fpsCap))) out.fpsCap = String(raw.fpsCap);
    if (['full', 'reduced', 'minimal'].includes(raw.vfxQuality)) out.vfxQuality = raw.vfxQuality;
    if (['low', 'medium', 'high'].includes(raw.lightingQuality)) out.lightingQuality = raw.lightingQuality;
    if (typeof raw.showFpsOverlay === 'boolean') out.showFpsOverlay = raw.showFpsOverlay;
    if (['en', 'hi'].includes(raw.language)) out.language = raw.language;
    if (typeof raw.tutorialHints === 'boolean') out.tutorialHints = raw.tutorialHints;
    if (typeof raw.interactionIndicators === 'boolean') out.interactionIndicators = raw.interactionIndicators;
    if (typeof raw.screenShake === 'boolean') out.screenShake = raw.screenShake;
    if (typeof raw.subtitles === 'boolean') out.subtitles = raw.subtitles;
    if (['normal', 'large', 'xlarge'].includes(raw.textSize)) out.textSize = raw.textSize;
    if (typeof raw.highContrast === 'boolean') out.highContrast = raw.highContrast;
    if (typeof raw.reducedMotion === 'boolean') out.reducedMotion = raw.reducedMotion;
    if (['auto', 'show', 'hide'].includes(raw.touchMode)) out.touchMode = raw.touchMode;
    if (['right', 'left'].includes(raw.touchHandedness)) out.touchHandedness = raw.touchHandedness;
    if (typeof raw.joystickSize === 'number') out.joystickSize = Math.max(0.75, Math.min(1.35, raw.joystickSize));
    if (typeof raw.touchButtonSize === 'number') out.touchButtonSize = Math.max(0.75, Math.min(1.35, raw.touchButtonSize));
    if (typeof raw.touchOpacity === 'number') out.touchOpacity = Math.max(0.35, Math.min(1.0, raw.touchOpacity));
    if (typeof raw.touchSensitivity === 'number') out.touchSensitivity = Math.max(0.6, Math.min(1.5, raw.touchSensitivity));
    if (raw.keybinds && typeof raw.keybinds === 'object') {
      for (const k of Object.keys(out.keybinds)) {
        if (typeof raw.keybinds[k] === 'string' && raw.keybinds[k].length > 0) {
          out.keybinds[k] = raw.keybinds[k];
        }
      }
    }
    return out;
  }

  function validateProgress(raw) {
    const fresh = createFreshProgress();
    if (!raw || typeof raw !== 'object' || (raw.version !== 2 && raw.version !== 3)) return null;
    try {
      fresh.savedAt = typeof raw.savedAt === 'string' ? raw.savedAt : fresh.savedAt;
      const legacyZoneMap = {
        west_lane: 'level_01', banyan_square: 'level_01', bazaar: 'level_02',
        kiln_gardens: 'level_03', aqueduct_pass: 'level_03', temple_ruins: 'level_04',
        great_baori: 'level_05', baori_depths: 'level_05'
      };
      if (['act_1', 'act_2', 'act_3', 'act_4', 'act_5'].includes(raw.currentAct)) {
        fresh.currentAct = raw.currentAct;
      }
      if (Array.isArray(raw.unlockedActs)) {
        fresh.unlockedActs = Array.from(new Set(['act_1', ...raw.unlockedActs.filter(a => ['act_1', 'act_2', 'act_3', 'act_4', 'act_5'].includes(a))]));
      }
      if (typeof raw.currentZone === 'string') {
        fresh.currentZone = legacyZoneMap[raw.currentZone] || raw.currentZone;
      }
      if (typeof raw.checkpointId === 'string') fresh.checkpointId = raw.checkpointId;
      if (typeof raw.checkpointX === 'number' && Number.isFinite(raw.checkpointX)) {
        fresh.checkpointX = Math.max(60, Math.min(10750, raw.checkpointX));
      }
      if (typeof raw.checkpointY === 'number' && Number.isFinite(raw.checkpointY)) {
        fresh.checkpointY = Math.max(200, Math.min(720, raw.checkpointY));
      }
      if (typeof raw.playerX === 'number' && Number.isFinite(raw.playerX)) {
        fresh.playerX = Math.max(60, Math.min(10750, raw.playerX));
      } else {
        fresh.playerX = fresh.checkpointX;
      }
      if (typeof raw.playerY === 'number' && Number.isFinite(raw.playerY)) {
        fresh.playerY = Math.max(200, Math.min(720, raw.playerY));
      } else {
        fresh.playerY = fresh.checkpointY;
      }
      if (Array.isArray(raw.visitedZones)) fresh.visitedZones = Array.from(new Set(raw.visitedZones));
      if (Array.isArray(raw.unlockedCheckpoints)) fresh.unlockedCheckpoints = Array.from(new Set(raw.unlockedCheckpoints));
      if (raw.symbols && typeof raw.symbols === 'object') {
        fresh.symbols.symbol_01 = Boolean(raw.symbols.symbol_01);
        fresh.symbols.symbol_02 = Boolean(raw.symbols.symbol_02);
        fresh.symbols.symbol_03 = Boolean(raw.symbols.symbol_03);
      }
      if (raw.puzzles && typeof raw.puzzles === 'object') {
        fresh.puzzles.cloud_catcher = Boolean(raw.puzzles.cloud_catcher);
        fresh.puzzles.aravalli_spring = Boolean(raw.puzzles.aravalli_spring);
        fresh.puzzles.seven_steps = Boolean(raw.puzzles.seven_steps);
      }
      // Consistency check: baori cannot be unlocked without all 3 symbols
      const allThree = fresh.symbols.symbol_01 && fresh.symbols.symbol_02 && fresh.symbols.symbol_03;
      if (raw.flags && typeof raw.flags === 'object') {
        for (const k of Object.keys(fresh.flags)) {
          fresh.flags[k] = Boolean(raw.flags[k]);
        }
      }
      if (!allThree) {
        fresh.flags.baoriUnlocked = false;
        fresh.flags.baoriBasinAwakened = false;
        fresh.flags.bossDefeated = false;
        fresh.flags.endingSeen = false;
        fresh.finalChoice = null;
        fresh.chapterCompleted = false;
      } else {
        fresh.finalChoice = ['restore', 'seal', 'balance'].includes(raw.finalChoice) ? raw.finalChoice : null;
        fresh.chapterCompleted = Boolean(raw.chapterCompleted);
      }
      if (typeof raw.essence === 'number' && Number.isFinite(raw.essence)) fresh.essence = Math.max(0, Math.floor(raw.essence));
      if (typeof raw.swordTier === 'number') fresh.swordTier = Math.max(1, Math.min(3, Math.floor(raw.swordTier)));
      if (typeof raw.bowTier === 'number') fresh.bowTier = Math.max(1, Math.min(3, Math.floor(raw.bowTier)));
      if (Array.isArray(raw.unlockedSkills)) fresh.unlockedSkills = Array.from(new Set(raw.unlockedSkills));
      if (Array.isArray(raw.relics)) fresh.relics = Array.from(new Set(raw.relics));
      if (Array.isArray(raw.craftedDesigns)) fresh.craftedDesigns = Array.from(new Set(raw.craftedDesigns));
      if (Array.isArray(raw.activeDesigns)) fresh.activeDesigns = Array.from(new Set(raw.activeDesigns));
      if (typeof raw.playtimeSeconds === 'number' && Number.isFinite(raw.playtimeSeconds)) {
        fresh.playtimeSeconds = Math.max(0, raw.playtimeSeconds);
      }
      if (raw.quests && typeof raw.quests === 'object') {
        for (const qk of Object.keys(fresh.quests)) {
          if (['unstarted', 'active', 'completed'].includes(raw.quests[qk])) fresh.quests[qk] = raw.quests[qk];
        }
      }
      if (Array.isArray(raw.defeatedBosses)) fresh.defeatedBosses = Array.from(new Set(raw.defeatedBosses));
      if (fresh.flags.bossDefeated && !fresh.defeatedBosses.includes('boss_guardian')) {
        fresh.defeatedBosses.push('boss_guardian');
      }
      if ((fresh.flags.bossDefeated || fresh.defeatedBosses.includes('boss_guardian')) && !fresh.unlockedActs.includes('act_2')) {
        fresh.unlockedActs.push('act_2');
      }
      if (Array.isArray(raw.inspectedIds)) fresh.inspectedIds = Array.from(new Set(raw.inspectedIds));
      if (Array.isArray(raw.inventoryIds)) fresh.inventoryIds = Array.from(new Set(raw.inventoryIds));
      if (Array.isArray(raw.journalEntries)) fresh.journalEntries = Array.from(new Set(raw.journalEntries));
      if (typeof raw.tutorialStage === 'number') fresh.tutorialStage = Math.max(0, Math.min(8, raw.tutorialStage));
      return fresh;
    } catch {
      return null;
    }
  }

  function loadSettings() {
    try {
      const txt = localStorage.getItem(SETTINGS_KEY);
      if (!txt) return validateSettings(null);
      return validateSettings(JSON.parse(txt));
    } catch {
      return validateSettings(null);
    }
  }

  function saveSettings(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(validateSettings(settings)));
    } catch {
      // Storage quota/private mode fallback
    }
  }

  function hasValidSave() {
    return loadProgress() !== null;
  }

  function loadProgress() {
    try {
      const txt = localStorage.getItem(SAVE_KEY);
      if (!txt) return null;
      return validateProgress(JSON.parse(txt));
    } catch {
      // Corrupt save recovery
      return null;
    }
  }

  function saveProgress(progress) {
    try {
      progress.savedAt = new Date().toISOString();
      localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
      return true;
    } catch {
      return false;
    }
  }

  function clearProgress() {
    try { localStorage.removeItem(SAVE_KEY); } catch {}
  }

  return {
    DEFAULT_SETTINGS,
    createFreshProgress,
    validateSettings,
    loadSettings,
    saveSettings,
    hasValidSave,
    loadProgress,
    saveProgress,
    clearProgress
  };
})();
