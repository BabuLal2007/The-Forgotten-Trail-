window.TFT = window.TFT || {};

window.TFT.GameEngine = class GameEngine {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.saveSystem = window.TFT.SaveSystem;
    this.settings = this.saveSystem.loadSettings();
    this.progress = this.saveSystem.createFreshProgress();
    this.level = window.TFT.LevelConfig;

    this.loader = new window.TFT.AssetLoader();
    this.audio = new window.TFT.AudioManager();
    this.vfx = new window.TFT.VFXManager();
    this.input = new window.TFT.InputManager();
    this.anim = new window.TFT.AnimationManager(this.loader);
    this.player = new window.TFT.PlayerController(210, this.level.groundY, this.anim, this.audio, this.vfx);
    this.combat = new window.TFT.CombatManager(this.audio, this.vfx);
    this.player.onSwordHit = (pl, isHeavy) => this.combat.onSwordHit(pl, isHeavy);
    this.player.onArrowRelease = (pl) => this.combat.spawnPlayerArrow(pl);
    this.puzzleManager = new window.TFT.PuzzleManager(this.audio, this.vfx);
    this.renderer = new window.TFT.Renderer(this.canvas, this.loader, this.vfx);
    this.ui = new window.TFT.UIManager(this);

    window.TFT.state = this;

    this.state = 'loading';
    this.subScreenReturnTo = 'playing';
    this.cameraX = 0;
    this.viewW = 1280;
    this.viewH = this.level.viewHeight;
    this.activeInteractable = null;

    // Cinematics
    this.cinematicQueue = [];
    this.cinematicIdx = 0;
    this.cinematicType = 'intro';

    // Fixed timestep & performance tracking
    this.FIXED_DT = 1 / 60;
    this.accumulator = 0;
    this.lastTime = 0;
    this.lastRenderTime = 0;
    this.fpsSamples = [];
    this.fpsMin = 60;
    this.fpsEstimate = 60;
    this.slowFrameStreak = 0;
    this.tutorialDismissed = false;

    this._handleResize();
    window.addEventListener('resize', () => this._handleResize());
    window.addEventListener('orientationchange', () => setTimeout(() => this._handleResize(), 120));
    document.addEventListener('fullscreenchange', () => this._handleResize());
    document.addEventListener('webkitfullscreenchange', () => this._handleResize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.input.clearMovement();
        if (this.state === 'playing') this.pauseGame();
      } else {
        this.lastTime = performance.now();
      }
    });

    this._bindInputs();
    this.applySettings();
    this.ui.applyLocalization();
    this._boot();
  }

  async _boot() {
    const fill = document.getElementById('loading-bar-fill');
    const barWrap = document.getElementById('loading-progressbar');
    const txt = document.getElementById('loading-status-text');
    const detailEl = document.getElementById('loading-detail-note');
    const pctEl = document.getElementById('loading-percent');
    const screen = document.getElementById('loading-screen');

    const phaseMessage = (pct) => {
      if (pct < 20) return 'Awakening the forgotten world...';
      if (pct < 45) return 'Gathering memories...';
      if (pct < 70) return 'Preparing the journey...';
      if (pct < 90) return 'Summoning the shadows...';
      if (pct < 100) return 'Entering the forgotten trail...';
      return 'THE JOURNEY BEGINS';
    };

    const res = await this.loader.preloadAll((done, total, fname) => {
      const pct = total > 0 ? Math.min(99, Math.round((done / total) * 100)) : 99;
      if (fill) fill.style.width = `${pct}%`;
      if (barWrap) barWrap.setAttribute('aria-valuenow', String(pct));
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (txt) txt.textContent = phaseMessage(pct);
      if (detailEl && fname) detailEl.textContent = `Loading ${fname}...`;
    });

    const retryBtn = document.getElementById('loading-retry-btn');
    if (retryBtn && !retryBtn.dataset.bound) {
      retryBtn.dataset.bound = '1';
      retryBtn.onclick = () => window.location.reload();
    }

    const criticalFailed = !this.loader.get('neera_idle') && !this.loader.get('neera_idle_01');
    if (criticalFailed || res.loaded === 0) {
      const errBox = document.getElementById('loading-error-box');
      const errMsg = document.getElementById('loading-error-msg');
      if (errBox) errBox.classList.remove('hidden');
      if (errMsg) errMsg.textContent = 'Essential Aranyagarh visual archives could not be loaded. Check your connection and retry.';
      return;
    }

    if (res.failed.length > 0) {
      console.warn('Some non-critical assets failed to load:', res.failed);
    }

    this.combat.initFromLevel(this.level, this.loader);
    this.audio.setMusicState('menu');
    this.loader.preloadRemaining();

    if (fill) fill.style.width = '100%';
    if (barWrap) barWrap.setAttribute('aria-valuenow', '100');
    if (pctEl) pctEl.textContent = '100%';
    if (txt) txt.textContent = 'THE JOURNEY BEGINS';
    if (detailEl) detailEl.textContent = 'Aranyagarh awaits.';

    await new Promise(r => setTimeout(r, 380));
    if (screen) {
      screen.classList.add('preloader-fading');
      await new Promise(r => setTimeout(r, 420));
      screen.classList.remove('preloader-fading');
    }

    this.ui.openOverlay('menu');
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _getMouseAimDir(clientX) {
    const rect = this.canvas.getBoundingClientRect();
    const normX = (clientX - rect.left) / Math.max(1, rect.width);
    const worldClickX = this.cameraX + normX * this.viewW;
    return worldClickX >= this.player.x ? 1 : -1;
  }

  _bindInputs() {
    this.input.attach({
      onAnyUserGesture: () => this.audio.init(this.settings),
      onJumpPress: (code) => {
        if (this.state === 'playing') {
          const nearLadder = (code === 'KeyW' || code === 'ArrowUp') &&
            (this.level.LADDERS || []).some(l => Math.abs(this.player.x - l.x) <= l.halfW + 10);
          if (!nearLadder) this.player.requestJump();
        }
      },
      onJumpRelease: () => {
        if (this.state === 'playing') this.player.releaseJump();
      },
      onDrop: () => {
        if (this.state === 'playing') this.player.requestDropThrough(this.level.groundY);
      },
      onSwitchWeapon: (mode) => {
        if (this.state === 'playing') {
          if (this.player.switchWeapon(mode)) this.ui.updateHUD();
        }
      },
      onAttack: () => {
        if (this.state === 'playing') this.player.triggerAttack(0);
      },
      onTouchSword: () => {
        if (this.state === 'playing') this.player.triggerSwordAttack(0, false);
      },
      onTouchBowStart: () => {
        if (this.state === 'playing') this.player.triggerBowStart(0);
      },
      onTouchBowRelease: () => {
        if (this.state === 'playing') this.player.triggerBowRelease(0);
      },
      onTouchDetected: () => {
        this._syncTouchControlsUI();
      },
      onHeavyAttack: () => {
        if (this.state === 'playing') this.player.triggerHeavyAttack(0);
      },
      onReload: () => {
        if (this.state === 'playing') this.player.triggerBowReload();
      },
      onMouseBowDown: (clientX) => {
        if (this.state === 'playing') {
          this.player.triggerBowStart(this._getMouseAimDir(clientX));
        }
      },
      onMouseBowUp: (clientX) => {
        if (this.state === 'playing') {
          this.player.triggerBowRelease(this._getMouseAimDir(clientX));
        }
      },
      onMouseSwordDown: (clientX, _y, isShift) => {
        if (this.state === 'playing') {
          this.player.triggerSwordAttack(this._getMouseAimDir(clientX), Boolean(isShift));
        }
      },
      onDodge: () => {
        if (this.state === 'playing') {
          const mv = this.input.pollMoveState();
          const d = (mv.right ? 1 : 0) - (mv.left ? 1 : 0);
          this.player.triggerDodge(d);
        }
      },
      onBlockStart: () => {
        if (this.state === 'playing') this.player.startBlock();
      },
      onBlockEnd: () => {
        this.player.endBlock();
      },
      onGrapple: () => {
        if (this.state === 'playing') this.player.triggerGrapple(this.level);
      },
      onSelectArrow: (aType) => {
        if (this.state === 'playing') {
          if (this.player.selectArrowType(aType, this.progress)) {
            this.ui.showToast(`Equipped ${aType.toUpperCase()} Arrow`);
            this.ui.updateHUD();
          } else {
            this.ui.showToast(`Unlock ${aType} arrow in Skill Tree [K]`);
          }
        }
      },
      onSpecial: () => {
        if (this.state === 'playing' && this.player.triggerSpecial()) {
          this.combat.onPlayerAttack(this.player, true);
        }
      },
      onInteract: (code) => {
        if (this.state === 'playing' && code !== 'Enter') this.handleInteract();
        else if (this.state === 'dialogue') this.ui.advanceDialogue();
        else if (this.state === 'cinematic') this.advanceCinematic();
        else if (this.state === 'symbol_modal') this.closeSymbolModal();
      },
      onEscape: () => {
        if (this.state === 'playing') this.pauseGame();
        else if (['pause', 'journal', 'map', 'inventory', 'skills', 'settings', 'controls', 'credits', 'puzzle'].includes(this.state)) {
          this.closeSubScreen();
        }
      },
      onJournal: () => { if (this.state === 'playing') this.openModalFromPlay('journal'); },
      onMap: () => { if (this.state === 'playing') this.openModalFromPlay('map'); },
      onInventory: () => { if (this.state === 'playing') this.openModalFromPlay('inventory'); },
      onSkills: () => { if (this.state === 'playing') this.openModalFromPlay('skills'); },
      onTogglePerf: () => {
        this.settings.showFpsOverlay = !this.settings.showFpsOverlay;
        this.applySettings();
      }
    }, this.canvas);
  }

  applySettings() {
    this.saveSystem.saveSettings(this.settings);
    this.audio.applySettings(this.settings);
    this.vfx.applySettings(this.settings);
    this.input.setKeybinds(this.settings.keybinds);
    this.input.setTouchSensitivity(this.settings.touchSensitivity ?? 1.0);

    document.body.classList.toggle('text-large', this.settings.textSize === 'large');
    document.body.classList.toggle('text-xlarge', this.settings.textSize === 'xlarge');
    document.body.classList.toggle('high-contrast', this.settings.highContrast);
    document.body.classList.toggle('reduced-motion', this.settings.reducedMotion);
    document.getElementById('perf-overlay').classList.toggle('hidden', !this.settings.showFpsOverlay);
    this._syncTouchControlsUI();
    this._handleResize();
  }

  toggleFullscreen() {
    const target = document.getElementById('game-wrapper') || document.documentElement;
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    try {
      if (!isFs) {
        const req = target.requestFullscreen || target.webkitRequestFullscreen;
        if (req) {
          Promise.resolve(req.call(target)).catch(() => this.ui.showToast('Fullscreen unsupported or blocked — using full viewport'));
        } else {
          this.ui.showToast('Fullscreen unsupported on this browser — using full viewport');
        }
      } else {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) Promise.resolve(exit.call(document)).catch(() => {});
      }
    } catch {
      this.ui.showToast('Fullscreen unavailable — using full viewport');
    }
  }

  _shouldShowTouchControls() {
    const mode = this.settings.touchMode || 'auto';
    if (mode === 'show') return true;
    if (mode === 'hide') return false;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const compactViewport = window.innerWidth <= 940 || window.innerHeight <= 520;
    return Boolean((navigator.maxTouchPoints > 0 && coarse) || this.input.touchDetected || compactViewport);
  }

  _syncTouchControlsUI() {
    const mc = document.getElementById('mobile-controls');
    if (mc) {
      const showTouch = this.state === 'playing' && this._shouldShowTouchControls();
      mc.style.setProperty('--joy-scale', String(this.settings.joystickSize ?? 1.0));
      mc.style.setProperty('--btn-scale', String(this.settings.touchButtonSize ?? 1.0));
      mc.style.setProperty('--touch-opacity', String(this.settings.touchOpacity ?? 0.85));
      mc.classList.toggle('left-handed', this.settings.touchHandedness === 'left');
      mc.classList.toggle('active', showTouch);
      document.body.classList.toggle('touch-hud-active', showTouch);
    }
    const rotBanner = document.getElementById('rotate-device-banner');
    const rotDismiss = document.getElementById('rotate-dismiss-btn');
    if (rotDismiss && !rotDismiss.dataset.bound) {
      rotDismiss.dataset.bound = '1';
      rotDismiss.onclick = () => {
        this.rotateBannerDismissed = true;
        if (rotBanner) rotBanner.classList.add('hidden');
      };
    }
    if (rotBanner) {
      const portraitTouch = this.state === 'playing' && this._shouldShowTouchControls() && window.innerHeight > window.innerWidth && window.innerWidth < 900 && !this.rotateBannerDismissed;
      rotBanner.classList.toggle('hidden', !portraitTouch);
    }
  }

  toggleLanguage() {
    this.settings.language = this.settings.language === 'en' ? 'hi' : 'en';
    this.applySettings();
    this.ui.applyLocalization();
    this.ui.refreshMenuSaveState();
  }

  _handleResize() {
    const qScale = this.settings.quality === 'low' ? 0.8 : (this.settings.quality === 'medium' ? 1.0 : Math.min(window.devicePixelRatio || 1, this.settings.quality === 'ultra' ? 2 : 1.5));
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    this.canvas.width = Math.max(320, Math.floor(cssW * qScale));
    this.canvas.height = Math.max(240, Math.floor(cssH * qScale));
    const aspect = cssW / Math.max(1, cssH);
    // For narrow portrait viewports (e.g. 390x844), zoom out virtual viewH so horizontal view stays readable and centered
    this.viewH = cssW < 640 ? 980 : this.level.viewHeight;
    this.viewW = this.viewH * aspect;
    this._syncTouchControlsUI();
  }

  startNewGame() {
    this.audio.init(this.settings);
    this.progress = this.saveSystem.createFreshProgress();
    if (window.TFT.RegionLevels) {
      ['act_1', 'act_2', 'act_3', 'act_4', 'act_5'].forEach(aid => {
        const lvl = window.TFT.RegionLevels.getActLevel(aid);
        if (lvl && lvl.BREAKABLES) lvl.BREAKABLES.forEach(b => { b.broken = false; });
        if (lvl && lvl.gates) lvl.gates.forEach(g => { g.unlocked = false; });
      });
      this.level = window.TFT.RegionLevels.getActLevel('act_1');
    } else if (this.level.gates && this.level.gates[0]) {
      this.level.gates[0].unlocked = false;
    }
    this.combat.initFromLevel(this.level, this.loader);
    this.player.syncProgressionStats(this.progress);
    this.player.hp = this.player.maxHp;
    this.player.sp = this.player.maxSp;
    this.player.arrows = this.player.maxArrows;
    this.player.teleport(this.progress.playerX, this.progress.playerY);
    this.cameraX = 0;
    this.saveSystem.saveProgress(this.progress);
    this._playOpeningCinematic();
  }

  continueSavedGame() {
    this.audio.init(this.settings);
    const loaded = this.saveSystem.loadProgress();
    if (!loaded) {
      this.startNewGame();
      return;
    }
    this.progress = loaded;
    this.loadAct(loaded.currentAct || 'act_1', loaded.playerX, loaded.playerY, { skipSave: true, skipToast: true, restoreVitals: true });
  }

  loadAct(actId, targetX = 200, targetY = null, opts = {}) {
    if (actId && actId !== 'act_1' && this.loader && this.loader.preloadRemaining) {
      this.loader.preloadRemaining();
    }
    const regLevels = window.TFT.RegionLevels;
    this.level = regLevels ? regLevels.getActLevel(actId) : window.TFT.LevelConfig;
    this.progress.currentAct = actId;
    if (!this.progress.unlockedActs.includes(actId)) this.progress.unlockedActs.push(actId);

    if (actId === 'act_1' && this.level.gates && this.level.gates[0]) {
      this.level.gates[0].unlocked = Boolean(this.progress.flags.baoriUnlocked);
    } else if (actId === 'act_2' && this.level.gates && this.level.gates[0]) {
      this.level.gates[0].unlocked = Boolean(this.progress.flags.citadelUnlocked);
    }

    this.combat.initFromLevel(this.level, this.loader);
    this.player.syncProgressionStats(this.progress);
    if (opts.restoreVitals) {
      this.player.hp = this.player.maxHp;
      this.player.sp = this.player.maxSp;
      this.player.arrows = this.player.maxArrows;
    }

    const tx = Math.max(70, Math.min(this.level.width - 70, targetX));
    const ty = targetY || this.level.groundY;
    this.player.teleport(tx, ty);
    this.progress.playerX = tx;
    this.progress.playerY = ty;

    const zone = this.level.getZoneAt(tx);
    this.progress.currentZone = zone.id;
    if (!this.progress.visitedZones.includes(zone.id)) this.progress.visitedZones.push(zone.id);
    if (!this.progress.unlockedCheckpoints.includes(zone.checkpointId)) {
      this.progress.unlockedCheckpoints.push(zone.checkpointId);
      this.progress.checkpointId = zone.checkpointId;
      this.progress.checkpointX = zone.checkpointX;
      this.progress.checkpointY = zone.checkpointY;
    }

    this.audio.setZone(zone.id);
    this.audio.setMusicState(zone.id);
    this._snapCameraToPlayer();
    if (!opts.skipSave) this.saveSystem.saveProgress(this.progress);
    this._enterPlayingState();

    if (!opts.skipToast) {
      const actMeta = (window.TFT.CampaignRegistry?.ACTS || []).find(a => a.id === actId);
      this.ui.showToast(actMeta ? `Entered ${actMeta.title}` : `Entered ${window.TFT.t(`zones.${zone.id}`)}`);
    }
  }

  _playOpeningCinematic() {
    this.ui.hideAllOverlays();
    this.state = 'cinematic';
    this.cinematicType = 'intro';
    this.cinematicQueue = [
      {
        tag: 'CHAPTER 01 — PROLOGUE',
        title: 'ARANYAGARH, RAJASTHAN',
        text: 'Once fed by ingenious rooftop rainwater channels and subterranean Aravalli springs, the sandstone village of Aranyagarh now lies sun-baked and silent.',
        camTarget: 1650
      },
      {
        tag: 'THE EXPLORER',
        title: 'NEERA',
        text: 'At nineteen, Neera arrives at her family doorstep carrying her missing father’s journal—and a single clue: three Water Symbols once opened the Great Baori.',
        camTarget: 0
      }
    ];
    this.cinematicIdx = 0;
    document.getElementById('cinematic-skip-btn').classList.toggle('hidden', !this.progress.flags.introSeen);
    document.getElementById('cinematic-overlay').classList.add('active');
    this._renderCinematicBeat();
  }

  _playEndingCinematic(choice = 'restore') {
    this.ui.hideAllOverlays();
    this.state = 'cinematic';
    this.cinematicType = 'ending';
    this.audio.setMusicState('finale');
    if (choice === 'seal') {
      this.cinematicQueue = [
        {
          tag: 'ENDING 2 — SACRED SEAL',
          title: 'GUARDIAN OF THE DEEP SPRING',
          text: 'Knowing the Ashen Order covets the ancient reservoirs, Neera seals the Last Gate’s sanctum beneath sacred silence so the deep aquifer recovers undisturbed.',
          camTarget: 3560
        },
        {
          tag: 'VOICES AT THE THRESHOLD',
          title: 'ELDER DEVRAJ & MEERA',
          text: 'Elder Devraj bows his head beside Meera’s woven indigo banner: "Your father Arjun dreamed this vault would never again become an instrument of war."',
          camTarget: 565
        },
        {
          tag: 'A QUIET MONSOON',
          title: 'ARANYAGARH PROTECTED',
          text: 'Though Aranyagarh keeps only surface rain cisterns, shattered seals across the Sand Kingdom warn the Ashen Order’s shadow lingers—watched forever by Neera.',
          camTarget: 1200
        }
      ];
    } else if (choice === 'balance') {
      this.cinematicQueue = [
        {
          tag: 'ENDING 3 — A NEW BALANCE',
          title: 'HARMONY OF SKY AND STONE',
          text: 'Guided by the Forgotten Guardian’s true duty, Neera separates rooftop rainwater harvesting from the sacred deep springs under Aranyagarh’s council.',
          camTarget: 3560
        },
        {
          tag: 'THE ARTISAN CHARTER',
          title: 'MEERA & DEVRAJ’S COVENANT',
          text: 'Meera unfurls your crafted Artisan Designs while Devraj records a shared water charter—teaching villages from the Kingdom of Sand to the Sunken City to thrive gently.',
          camTarget: 565
        },
        {
          tag: 'LEGACY OF ARJUN',
          title: 'WATER WITHOUT TYRANNY',
          text: 'Lanterns glow along five regions’ aqueducts as rainwater and spring breathe together in living balance—and Neera’s compass points toward uncharted horizons.',
          camTarget: 2200
        }
      ];
    } else {
      this.cinematicQueue = [
        {
          tag: 'ENDING 1 — NETWORK RESTORED',
          title: 'THE FIVE ARTERIES AWAKEN',
          text: 'With the Last Guardian calmed, Neera opens every sacred sluice across the Nexus—sending crystal Aravalli spring water surging back across all five regions!',
          camTarget: 3560
        },
        {
          tag: 'REUNION AT SUNRISE',
          title: 'ARANYAGARH REJOICES',
          text: 'Devraj watches dry village stepwells mirror the morning sky while Meera’s indigo dye vats overflow: "Arjun’s seal brought our home back to life, Neera!"',
          camTarget: 565
        },
        {
          tag: 'DAWN OVER RAJASTHAN',
          title: 'KEEPER OF THE LIVING TRAIL',
          text: 'With every Ancient Water Symbol shining across sandstone channels from Aranyagarh to the Sunken City, Neera rises as Aranyagarh’s true Water Guardian.',
          camTarget: 2200
        }
      ];
    }
    this.cinematicIdx = 0;
    document.getElementById('cinematic-skip-btn').classList.add('hidden');
    document.getElementById('cinematic-overlay').classList.add('active');
    this._renderCinematicBeat();
  }

  _renderCinematicBeat() {
    const beat = this.cinematicQueue[this.cinematicIdx];
    if (!beat) return;
    document.getElementById('cinematic-tag').textContent = beat.tag;
    document.getElementById('cinematic-title').textContent = beat.title;
    document.getElementById('cinematic-text').textContent = beat.text;
    document.getElementById('cinematic-next-btn').textContent =
      this.cinematicIdx === this.cinematicQueue.length - 1 ? 'Begin' : 'Continue';
  }

  advanceCinematic() {
    this.audio.playUI('click');
    if (this.cinematicIdx < this.cinematicQueue.length - 1) {
      this.cinematicIdx++;
      this._renderCinematicBeat();
    } else {
      this.skipCinematic();
    }
  }

  skipCinematic() {
    document.getElementById('cinematic-overlay').classList.remove('active');
    if (this.cinematicType === 'intro') {
      this.progress.flags.introSeen = true;
      this.saveSystem.saveProgress(this.progress);
      this._snapCameraToPlayer();
      this._enterPlayingState();
    } else {
      this.progress.flags.endingSeen = true;
      this.progress.chapterCompleted = true;
      this.saveSystem.saveProgress(this.progress);
      this.ui.openOverlay('completion');
    }
  }

  _enterPlayingState() {
    this.ui.hideAllOverlays();
    this.state = 'playing';
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    document.getElementById('gameplay-hud').classList.add('active');
    this._syncTouchControlsUI();
    this.ui.updateHUD();
    this._updateZoneAndTutorials();
  }

  pauseGame() {
    if (this.state !== 'playing') return;
    this.input.clearMovement();
    this.ui.openOverlay('pause');
  }

  resumeGame() {
    this._enterPlayingState();
  }

  openModalFromPlay(overlayName) {
    if (this.state !== 'playing') return;
    this.input.clearMovement();
    this.subScreenReturnTo = 'playing';
    this.ui.openOverlay(overlayName);
  }

  closeSubScreen() {
    if (this.state === 'puzzle') {
      this.puzzleManager.close();
      this._enterPlayingState();
      return;
    }
    if (this.state === 'settings' || this.state === 'controls' || this.state === 'credits') {
      if (this.ui.settingsReturnTo === 'pause' && document.getElementById('gameplay-hud').classList.contains('active')) {
        this.ui.openOverlay('pause');
      } else {
        this.ui.openOverlay('menu');
      }
      return;
    }
    if (['journal', 'map', 'inventory', 'skills'].includes(this.state)) {
      if (this.subScreenReturnTo === 'pause') {
        this.ui.openOverlay('pause');
      } else {
        this._enterPlayingState();
      }
      return;
    }
    if (this.state === 'pause') {
      this.resumeGame();
    }
  }

  restartCheckpoint() {
    this.player.teleport(this.progress.checkpointX, this.progress.checkpointY);
    this.progress.playerX = this.progress.checkpointX;
    this.progress.playerY = this.progress.checkpointY;
    this.saveSystem.saveProgress(this.progress);
    this._snapCameraToPlayer();
    this._enterPlayingState();
    this.ui.showToast('Returned to last checkpoint');
  }

  continueAfterCompletion() {
    this._enterPlayingState();
  }

  returnToMainMenu() {
    this.saveSystem.saveProgress(this.progress);
    this.audio.setMusicState('menu');
    this.ui.openOverlay('menu');
  }

  fastTravelToCheckpoint(zone, actId = null) {
    const targetAct = actId || this.progress.currentAct || 'act_1';
    if (!(this.progress.unlockedActs || ['act_1']).includes(targetAct)) return;
    if (targetAct !== (this.progress.currentAct || 'act_1')) {
      this.loadAct(targetAct, zone.checkpointX, zone.checkpointY);
      return;
    }
    if (!this.progress.unlockedCheckpoints.includes(zone.checkpointId)) return;
    this.progress.currentZone = zone.id;
    this.progress.playerX = zone.checkpointX;
    this.progress.playerY = zone.checkpointY;
    this.player.teleport(zone.checkpointX, zone.checkpointY);
    this._snapCameraToPlayer();
    this.saveSystem.saveProgress(this.progress);
    this._enterPlayingState();
    this.ui.showToast(`Traveled to ${window.TFT.t(`zones.${zone.id}`)}`);
  }

  getCurrentObjectiveKey() {
    const p = this.progress;
    const act = p.currentAct || 'act_1';
    if (p.chapterCompleted) return 'chapter_done';
    if (act === 'act_2') return 'act_2';
    if (act === 'act_3') return 'act_3';
    if (act === 'act_4') return 'act_4';
    if (act === 'act_5') {
      if ((p.defeatedBosses || []).includes('boss_last_guardian') && !p.finalChoice) return 'final_choice';
      return 'act_5';
    }
    if (p.flags.bossDefeated) return 'enter_act2';
    if (p.flags.baoriBasinAwakened) return 'defeat_guardian';
    if (p.flags.baoriUnlocked) return 'baori_basin';
    if (p.symbols.symbol_01 && p.symbols.symbol_02 && p.symbols.symbol_03) return 'enter_baori';
    if (!p.flags.devrajMet && p.playerX < 1800) return 'intro';
    if (!p.symbols.symbol_01) return p.puzzles.cloud_catcher ? 'puzzle_cloud' : 'explore_forest';
    if (!p.symbols.symbol_02) return p.puzzles.aravalli_spring ? 'puzzle_spring' : 'explore_riverbed';
    if (!p.flags.tabletRead) return 'explore_temple';
    if (!p.symbols.symbol_03) return 'puzzle_steps';
    return 'enter_baori';
  }

  onBossDefeated() {
    this.onRegionalBossDefeated({ id: 'boss_guardian', name: 'The Forgotten Guardian', essence: 150, nextAct: 'act_2' });
  }

  onRegionalBossDefeated(b) {
    const p = this.progress;
    if (!p.defeatedBosses.includes(b.id)) {
      p.defeatedBosses.push(b.id);
      p.essence = (p.essence || 0) + (b.essence || 150);
    }
    if (b.id === 'boss_guardian') {
      p.flags.bossDefeated = true;
      if (!p.unlockedActs.includes('act_2')) p.unlockedActs.push('act_2');
      if (!p.relics.includes('relic_guardian_crest')) p.relics.push('relic_guardian_crest');
    } else if (b.id === 'boss_sand_wraith') {
      this.ui.showToast('Unlocked Fire Arrows [6]! Press [6] in Bow mode to ignite targets.');
    }
    if (b.nextAct && !p.unlockedActs.includes(b.nextAct)) {
      p.unlockedActs.push(b.nextAct);
    }
    this.player.syncProgressionStats(p);
    this.saveSystem.saveProgress(p);
    this.ui.updateHUD();

    if (b.id === 'boss_guardian') {
      this.ui.openDialogue([
        {
          speaker: 'The Forgotten Guardian',
          role: 'Protector of the Ancient Baori',
          portrait: 'assets/props/prop_water_symbol_hero.png',
          text: "Hold, Neera. My blows tested your resolve—not to destroy you, but to guard this spring against the Ashen Order who weaponized the Ancient Water Network."
        },
        {
          speaker: 'The Forgotten Guardian',
          role: 'Protector of the Ancient Baori',
          portrait: 'assets/props/prop_water_symbol_hero.png',
          text: "You are ready for the greater trail. I have unsealed the Eastern Passage to Act 2: The Kingdom of Sand—step through the portal ahead (or press [M] on the World Map) to continue!"
        }
      ], () => this._saveAndSync());
    } else if (b.nextAct) {
      const nextActObj = (window.TFT.CampaignRegistry?.ACTS || []).find(a => a.id === b.nextAct);
      const nextName = nextActObj ? nextActObj.title : b.nextAct.toUpperCase();
      this.ui.openDialogue([
        {
          speaker: b.name,
          role: 'Region Guardian Defeated',
          portrait: 'assets/props/prop_water_symbol_hero.png',
          text: `You have mastered this trial (+${b.essence || 180} Essence). The eastern gate now opens toward ${nextName}. Advance to the portal (or use World Map [M])!`
        }
      ], () => this._saveAndSync());
    } else if (b.finalCampaignBoss) {
      p.flags.act5SealOpened = true;
      this.triggerFinalChoiceDialogue();
    } else {
      this.ui.showToast(`${b.name} Defeated! +${b.essence || 150} Ancient Essence — Advance East!`);
    }
  }

  triggerFinalChoiceDialogue() {
    this.ui.openDialogue([
      {
        speaker: 'The Last Guardian',
        role: 'Heart of the Five-Region Network',
        portrait: 'assets/props/prop_water_symbol_hero.png',
        text: "You have bested all eight Wardens from Aranyagarh to the Last Gate. Stand before the Sacred Water Nexus, Neera, and decide the destiny of this ancient civilization."
      },
      {
        speaker: 'The Last Guardian',
        role: 'Three Endings of the Forgotten Trail',
        portrait: 'assets/props/prop_water_symbol_hero.png',
        text: "Shall the Ancient Water Network awaken for all kingdoms, remain sealed against future Ash Orders, or bind roof harvesting to sacred springs?",
        choices: [
          {
            label: '1. Restore the Network (Reopen All Five Regional Channels)',
            onChoose: () => { this.progress.finalChoice = 'restore'; },
            reply: {
              speaker: 'Neera',
              role: 'Explorer',
              portrait: 'assets/portraits/portrait_neera_smiling.png',
              text: "Every village from Aranyagarh to the Sunken City deserves living water once more. Let every sluice open!"
            }
          },
          {
            label: '2. Seal the Network (Shut Out the Ashen Order Forever)',
            onChoose: () => { this.progress.finalChoice = 'seal'; },
            reply: {
              speaker: 'Neera',
              role: 'Explorer',
              portrait: 'assets/portraits/portrait_neera_determined.png',
              text: "No empire may ever weaponize these arteries again. Seal the deep nexus beneath sacred stone."
            }
          },
          {
            label: '3. Create a New Balance (Surface Catchments + Sacred Guard)',
            onChoose: () => { this.progress.finalChoice = 'balance'; },
            reply: {
              speaker: 'Neera',
              role: 'Explorer',
              portrait: 'assets/portraits/portrait_neera_curious.png',
              text: "Seasonal rainwater will sustain the people, while the deep underground network rests under our new guardian charter."
            }
          }
        ]
      }
    ], () => {
      this.saveSystem.saveProgress(this.progress);
      this._playEndingCinematic(this.progress.finalChoice || 'restore');
    });
  }

  _checkSideQuests() {
    const p = this.progress;
    if (p.quests.quest_devraj_survey === 'active' && p.flags.villageTabletRead && p.flags.tabletRead) {
      p.quests.quest_devraj_survey = 'completed';
      p.essence += 75;
      if (!p.relics.includes('relic_baori_heart')) p.relics.push('relic_baori_heart');
      this.player.syncProgressionStats(p);
      this.ui.showToast('Quest Complete: Devraj Survey (+75 Essence & Baori Heartstone!)');
    }
    if (p.quests.quest_meera_conduit === 'active' && p.puzzles.aravalli_spring) {
      p.quests.quest_meera_conduit = 'completed';
      p.essence += 75;
      if (!p.relics.includes('relic_indigo_charm')) p.relics.push('relic_indigo_charm');
      this.player.syncProgressionStats(p);
      this.ui.showToast('Quest Complete: Meera Supply (+75 Essence & Indigo Charm!)');
    }
    if (p.quests.quest_devraj_cipher === 'active' && p.inventoryIds.includes('sunfire_amber') && p.flags.citadelUnlocked) {
      p.quests.quest_devraj_cipher = 'completed';
      p.essence += 120;
      this.ui.showToast('Quest Complete: Arjun & Devraj’s Caravan Trail (+120 Essence!)');
    }
  }

  handleInteract() {
    if (this.state !== 'playing' || !this.activeInteractable) return;
    const obj = this.activeInteractable;
    this.progress.inspectedIds = Array.from(new Set([...this.progress.inspectedIds, obj.id]));
    this.audio.playMaterialInteract(obj.material);

    if (obj.kind === 'inspect') this.player.triggerAction('inspect', 0.45);
    else this.player.triggerAction('interact', 0.4);

    if (obj.id === 'int_neera_door') {
      this.progress.flags.homeDoorInspected = true;
      if (!this.progress.inventoryIds.includes('father_seal_note')) this.progress.inventoryIds.push('father_seal_note');
      this.vfx.emitStoneDust(340, this.level.groundY - 30);
      this.ui.openDialogue([
        { speaker: 'Neera', role: 'Explorer', portrait: 'assets/portraits/portrait_neera_determined.png', text: "Our carved teak door—sun-bleached after seven dry summers. Father’s brass water-seal rests above the lintel." },
        { speaker: 'Neera', role: 'Explorer', portrait: 'assets/portraits/portrait_neera_curious.png', text: "His final note reads: 'To restore Aranyagarh’s Ancient Baori, recover the three Water Symbols across the Whispering Forest, Lost Riverbed, and Silent Temple.'" }
      ], () => this._saveAndSync());
    } else if (obj.id === 'int_clay_matkas') {
      if (!this.progress.inventoryIds.includes('matka_mineral')) this.progress.inventoryIds.push('matka_mineral');
      this.ui.openDialogue([
        { speaker: 'Neera', role: 'Explorer', portrait: 'assets/portraits/portrait_neera_curious.png', text: "Dry terracotta matkas lined with chalky mineral rings—I pocketed a Mineral-Ringed Shard. With Father’s Brass Seal Sketch, I can draft the Monsoon Filter Design in my Satchel [I]!" }
      ], () => this._saveAndSync());
    } else if (obj.id === 'int_cart_supplies') {
      if (!this.progress.flags.cartSearched) {
        this.progress.flags.cartSearched = true;
        this.progress.essence = (this.progress.essence || 0) + 20;
      }
      this.ui.openDialogue([
        { speaker: 'Neera', role: 'Explorer', portrait: 'assets/portraits/portrait_neera_smiling.png', text: "An abandoned farmer’s bullock cart loaded with dry millet sacks and grain spades (+20 Ancient Essence). Even the farm tools wear the brass insignia of Aranyagarh’s old irrigation guild." }
      ], () => this._saveAndSync());
    } else if (obj.id === 'int_loom_station') {
      this.ui.openOverlay('inventory');
      this.ui.showToast('Draft Artisan Designs from collected items below!');
      return;
    } else if (obj.kind === 'workshop') {
      this.ui.openOverlay('inventory');
      this.ui.showToast('Workshop Open — Combine materials to craft Designs!');
      return;
    } else if (obj.id === 'int_notice_board') {
      this.progress.flags.noticeBoardRead = true;
      if (!this.progress.inventoryIds.includes('panchayat_decree')) this.progress.inventoryIds.push('panchayat_decree');
      this.ui.openDialogue([
        { speaker: 'Panchayat Decree', role: 'Notice Board', portrait: 'assets/portraits/portrait_neera_worried.png', text: "'By order of the Village Council: The Great Baori gate shall remain sealed until all three ancestral Water Symbols are reunited.'" }
      ], () => this._saveAndSync());
    } else if (obj.id === 'int_devraj') {
      this.progress.flags.devrajMet = true;
      if (this.progress.quests.quest_devraj_survey === 'unstarted') {
        this.progress.quests.quest_devraj_survey = 'active';
      }
      this.ui.openDialogue([
        { speaker: 'Elder Devraj', role: 'Village Chronicler', portrait: 'assets/portraits/portrait_devraj.png', text: "Ah, Neera! Your father stood beneath this banyan before heading eastward into the Whispering Forest. I have marked a field survey in your Journal (Quests tab) to inspect both stone inscriptions." },
        {
          speaker: 'Elder Devraj', role: 'Village Chronicler', portrait: 'assets/portraits/portrait_devraj.png',
          text: "Beware the constructs guarding them—combo with Right-Click / [F], shoot with Left-Click, block & parry with [V], and grapple ruins with [Q]!",
          choices: [
            {
              label: 'Ask about the Whispering Forest',
              reply: { speaker: 'Elder Devraj', role: 'Village Chronicler', portrait: 'assets/portraits/portrait_devraj.png', text: "Use stone steps, ladders, or grapple rings inside the forest ruins to reach the elevated Cloud-Catcher Shrine." }
            },
            {
              label: 'Ask about the Ancient Baori & Ashen Order',
              reply: { speaker: 'Elder Devraj', role: 'Village Chronicler', portrait: 'assets/portraits/portrait_devraj.png', text: "Our Baori is only one node of a five-region Ancient Water Network. Long ago the Ashen Order tried to seize it." }
            }
          ]
        }
      ], () => { this._checkSideQuests(); this._saveAndSync(); });
    } else if (obj.id === 'int_meera') {
      this.progress.flags.meeraMet = true;
      if (this.progress.quests.quest_meera_conduit === 'unstarted') {
        this.progress.quests.quest_meera_conduit = 'active';
      }
      if (this.progress.quests.quest_meera_tapestry === 'unstarted') {
        this.progress.quests.quest_meera_tapestry = 'active';
      }
      if (!this.progress.inventoryIds.includes('indigo_sample')) this.progress.inventoryIds.push('indigo_sample');
      this.ui.openDialogue([
        { speaker: 'Meera', role: 'Village Weaver', portrait: 'assets/portraits/portrait_meera.png', text: "Stay vigilant past the village wall, Neera. Take my Indigo Cloth Swatch—at my Loom (or inside Satchel [I]) you can weave it with the Panchayat Decree into an Indigo Banner Design!" },
        { speaker: 'Meera', role: 'Village Weaver', portrait: 'assets/portraits/portrait_meera.png', text: "And if you clear the Silt Trap, Check-Valve, and Cistern in the Lost Riverbed, my dye vats will flow again—and I will award my Indigo Guild Charm." }
      ], () => { this._checkSideQuests(); this._saveAndSync(); });
    } else if (obj.id === 'int_act2_devraj') {
      if (this.progress.quests.quest_devraj_cipher === 'unstarted') {
        this.progress.quests.quest_devraj_cipher = 'active';
      }
      this.ui.openDialogue([
        { speaker: 'Elder Devraj', role: 'Expedition Chronicler', portrait: 'assets/portraits/portrait_devraj.png', text: "Thank heavens I caught up at this ruined caravan camp, Neera! Your father Arjun mapped this desert pass years ago before the Ashen Order seized the Sunfire Citadel." },
        { speaker: 'Elder Devraj', role: 'Expedition Chronicler', portrait: 'assets/portraits/portrait_devraj.png', text: "Gather the Sunfire Amber Shard nearby, pull the Citadel lever ahead, and use the Caravan Drafting Table to forge the Solar Prism Design before challenging the Sand Wraith!" }
      ], () => { this._checkSideQuests(); this._saveAndSync(); });
    } else if (obj.id === 'int_act2_amber') {
      if (!this.progress.inventoryIds.includes('sunfire_amber')) {
        this.progress.inventoryIds.push('sunfire_amber');
        this.progress.essence += 30;
      }
      this.ui.openDialogue([
        { speaker: 'Neera', role: 'Explorer', portrait: 'assets/portraits/portrait_neera_curious.png', text: "A luminous Sunfire Amber Shard! Combined with the Aqueduct Viaduct Sketch in my Satchel [I], I can craft the Solar Prism Conduit Design (+30% SP Regeneration)." }
      ], () => { this._checkSideQuests(); this._saveAndSync(); });
    } else if (obj.id === 'int_act3_meera') {
      this.ui.openDialogue([
        { speaker: 'Meera', role: 'Artisan Envoy', portrait: 'assets/portraits/portrait_meera.png', text: "I followed the trade trail once Aranyagarh’s lower sluice opened! The Ashen Order cracked these emerald aqueducts to hoard pressure for their stronghold." },
        { speaker: 'Meera', role: 'Artisan Envoy', portrait: 'assets/portraits/portrait_meera.png', text: "Seek the Emerald Root Resin on the cliff platform ahead—bind it with your Temple Tablet in [I] Satchel to craft our Seven-Step Harmonic Design for your sword!" }
      ], () => { this._saveAndSync(); });
    } else if (obj.id === 'int_act3_resin') {
      if (!this.progress.inventoryIds.includes('emerald_resin')) {
        this.progress.inventoryIds.push('emerald_resin');
        this.progress.essence += 40;
      }
      this.ui.openDialogue([
        { speaker: 'Neera', role: 'Explorer', portrait: 'assets/portraits/portrait_neera_smiling.png', text: "Golden Emerald Root Resin! Open Satchel [I] to draft the Seven-Step Harmonic Design (+20% Sword & Heavy Strike Damage)." }
      ], () => { this._saveAndSync(); });
    } else if (obj.id === 'int_act4_pearl') {
      if (!this.progress.inventoryIds.includes('sunken_pearl')) {
        this.progress.inventoryIds.push('sunken_pearl');
        this.progress.essence += 50;
      }
      this.ui.openDialogue([
        { speaker: 'Neera', role: 'Explorer', portrait: 'assets/portraits/portrait_neera_surprised.png', text: "A Sunken Conduit Pearl condensed from ancient deep pressure! Craft the Sunken Nexus Ward Design in Satchel [I] before climbing to Act 5!" }
      ], () => { this._saveAndSync(); });
    } else if (obj.id === 'int_act5_council') {
      this.ui.openDialogue([
        { speaker: 'Elder Devraj', role: 'Village Chronicler', portrait: 'assets/portraits/portrait_devraj.png', text: "All paths—from Aranyagarh’s banyan square to the Sunken City—end before this Last Gate, Neera." },
        { speaker: 'Meera', role: 'Village Weaver', portrait: 'assets/portraits/portrait_meera.png', text: "We carried Aranyagarh’s banner here with you. Calm the Keeper and the Last Guardian, and choose our civilization’s water destiny." },
        { speaker: 'Neera', role: 'Explorer', portrait: 'assets/portraits/portrait_neera_determined.png', text: "Check our Skills [K] and Designs [I]. Let’s end the Ashen Order’s tyranny once and for all." }
      ], () => { this._saveAndSync(); });
    } else if (obj.id === 'int_village_tablet') {
      this.progress.flags.villageTabletRead = true;
      if (!this.progress.inventoryIds.includes('aqueduct_keystone_note')) this.progress.inventoryIds.push('aqueduct_keystone_note');
      this.ui.openDialogue([
        { speaker: 'Eastern Boundary Stone', role: 'Village Inscription', portrait: 'assets/portraits/portrait_neera_surprised.png', text: "Carved arrows point east: 'Into the Whispering Forest lies the First Seal—thence across the Lost Riverbed to the Silent Temple and the Ancient Baori.'" }
      ], () => { this._checkSideQuests(); this._saveAndSync(); });
    } else if (obj.id === 'int_tablet') {
      this.progress.flags.tabletRead = true;
      if (!this.progress.inventoryIds.includes('seven_steps_rubbing')) this.progress.inventoryIds.push('seven_steps_rubbing');
      this.ui.openDialogue([
        { speaker: 'Ancient Stone Tablet', role: 'Temple Inscription', portrait: 'assets/portraits/portrait_neera_surprised.png', text: "'Seven Steps carry the rain from heaven to earth: (1) Monsoon Sky, (2) Aravalli Ridge, (3) Roof Catchment, (4) Silt Basin, (5) Stone Conduit, (6) Temple Reservoir, (7) Deep Aquifer.' Ascend the Temple steps to the east sanctuary." }
      ], () => { this._checkSideQuests(); this._saveAndSync(); });
    } else if (obj.kind === 'puzzle') {
      this.ui.hideAllOverlays();
      this.state = 'puzzle';
      this.input.clearMovement();
      this._syncTouchControlsUI();
      this.puzzleManager.open(obj.puzzleId, this.progress, (solvedId) => {
        this.progress.puzzles[solvedId] = true;
        this._checkSideQuests();
        this.vfx.emitStoneDust(obj.x, obj.y);
        this.vfx.triggerShake(4, this.settings);
        this.saveSystem.saveProgress(this.progress);
        this._enterPlayingState();
        this.ui.showToast('Mechanism Restored! Collect the Water Symbol.');
      });
    } else if (obj.id === 'int_baori_lever') {
      if (!this.progress.flags.baoriUpperValvePulled) {
        this.progress.flags.baoriUpperValvePulled = true;
        this.player.sp = this.player.maxSp;
        this.audio.playPuzzleSuccess();
        this.vfx.emitStoneDust(obj.x, obj.y);
        this.vfx.triggerShake(4, this.settings);
        this.ui.openDialogue([
          { speaker: 'Neera', role: 'Explorer', portrait: 'assets/portraits/portrait_neera_smiling.png', text: "The upper walkway valve turns freely, venting trapped subterranean mist and restoring your Water Pulse energy!" }
        ], () => this._saveAndSync());
      } else {
        this.ui.showToast('Upper Baori valve is already engaged.');
      }
    } else if (obj.id === 'int_baori_gate') {
      const hasAll = this.progress.symbols.symbol_01 && this.progress.symbols.symbol_02 && this.progress.symbols.symbol_03;
      if (!hasAll) {
        const count = (this.progress.symbols.symbol_01 ? 1 : 0) + (this.progress.symbols.symbol_02 ? 1 : 0) + (this.progress.symbols.symbol_03 ? 1 : 0);
        this.player.triggerAction('react', 0.45);
        this.ui.openDialogue([
          { speaker: 'Great Baori Sluice Gate', role: `Locked (${count}/3 Symbols)`, portrait: 'assets/portraits/portrait_neera_worried.png', text: `Three recessed slots guard the ancient sluice gate. Recover Cloud-Catcher, Aravalli Spring, and Seven Steps first (${count}/3 collected).` }
        ], () => this._saveAndSync());
      } else if (!this.progress.flags.baoriUnlocked) {
        this.progress.flags.baoriUnlocked = true;
        if (this.level.gates && this.level.gates[0]) this.level.gates[0].unlocked = true;
        this.audio.playPuzzleSuccess();
        this.vfx.emitStoneDust(7930, this.level.groundY - 40);
        this.vfx.triggerShake(6, this.settings);
        this.ui.openDialogue([
          { speaker: 'Neera', role: 'Explorer', portrait: 'assets/portraits/portrait_neera_smiling.png', text: "All three Water Symbols lock into place! Descend the Baori steps into the central reservoir to awaken the ancient network." }
        ], () => this._saveAndSync());
      }
    } else if (obj.id === 'int_baori_basin') {
      if (this.progress.flags.baoriUnlocked && !this.progress.flags.baoriBasinAwakened) {
        this.progress.flags.baoriBasinAwakened = true;
        this.audio.playPuzzleSuccess();
        this.vfx.emitSymbolBurst(8340, this.level.groundY + 70);
        this.vfx.triggerShake(5, this.settings);
        this.ui.openDialogue([
          { speaker: 'Neera', role: 'Explorer', portrait: 'assets/portraits/portrait_neera_surprised.png', text: "Ancient spring water surges into the stepwell! Behind the eastern steps, a sealed subterranean chamber opens toward The Forgotten Guardian..." }
        ], () => this._saveAndSync());
      } else if (this.progress.flags.bossDefeated && !this.progress.unlockedActs.includes('act_2')) {
        this.progress.unlockedActs.push('act_2');
        this._saveAndSync();
      }
    } else if (obj.id === 'int_act2_lever') {
      if (!this.progress.flags.citadelUnlocked) {
        this.progress.flags.citadelUnlocked = true;
        if (this.level.gates && this.level.gates[0]) this.level.gates[0].unlocked = true;
        this.audio.playPuzzleSuccess();
        this.vfx.emitStoneDust(obj.x, obj.y);
        this.vfx.triggerShake(4, this.settings);
        this.ui.showToast('Sunfire Citadel Gate Unsealed! Advance East.');
        this._saveAndSync();
      }
    } else if (obj.id === 'int_act2_lore') {
      this.ui.openDialogue([
        { speaker: 'Desert Caravan Log', role: 'Act 2 Archive', portrait: 'assets/portraits/portrait_neera_curious.png', text: "Caravan scribes traced an emerald aqueduct beyond the Sunfire Citadel—where the Ashen Order seized the Broken Kingdom's reservoirs." }
      ], () => this._saveAndSync());
    } else if (obj.id === 'int_act3_lore') {
      this.ui.openDialogue([
        { speaker: 'Betrayal Chronicle', role: 'Act 3 Archive', portrait: 'assets/portraits/portrait_neera_determined.png', text: "The ancient engineers did not vanish in drought—the Ashen Order fractured the dam locks, sinking the lower city to hoard the deep pressure wells." }
      ], () => this._saveAndSync());
    } else if (obj.id === 'int_act4_lore') {
      this.ui.openDialogue([
        { speaker: 'Sunken Core Tablet', role: 'Act 4 Archive', portrait: 'assets/portraits/portrait_neera_surprised.png', text: "All four regional aqueducts converge directly beneath the Last Gate's throne chamber." }
      ], () => this._saveAndSync());
    } else if (obj.kind === 'portal') {
      if (obj.id === 'int_act5_seal') {
        if ((this.progress.defeatedBosses || []).includes('boss_last_guardian')) {
          this.triggerFinalChoiceDialogue();
        } else {
          this.ui.openDialogue([
            { speaker: 'Sacred Water Nexus', role: 'Sealed Altar', portrait: 'assets/portraits/portrait_neera_worried.png', text: "The Last Guardian stands watch before the Nexus. Prove your resolve first." }
          ], () => this._saveAndSync());
        }
      } else if (obj.targetAct) {
        if ((this.progress.unlockedActs || ['act_1']).includes(obj.targetAct)) {
          this.loadAct(obj.targetAct, 200);
        } else {
          this.ui.openDialogue([
            { speaker: 'Regional Gate Sealed', role: 'Boundary Barrier', portrait: 'assets/portraits/portrait_neera_worried.png', text: "Calm this region's Guardian Boss before crossing into the next territory." }
          ], () => this._saveAndSync());
        }
      }
    }
  }

  _saveAndSync() {
    this.saveSystem.saveProgress(this.progress);
    this.ui.updateHUD();
  }

  closeSymbolModal() {
    document.getElementById('symbol-modal').classList.remove('active');
    this._enterPlayingState();
  }

  closePuzzle() {
    if (this.state === 'puzzle') {
      this.puzzleManager.close();
      this._enterPlayingState();
    }
  }

  _updateZoneAndTutorials() {
    const zone = this.level.getZoneAt(this.player.x);
    if (this.progress.currentZone !== zone.id) {
      this.progress.currentZone = zone.id;
      if (!this.progress.visitedZones.includes(zone.id)) this.progress.visitedZones.push(zone.id);
      if (!this.progress.unlockedCheckpoints.includes(zone.checkpointId)) {
        this.progress.unlockedCheckpoints.push(zone.checkpointId);
        this.progress.checkpointId = zone.checkpointId;
        this.progress.checkpointX = zone.checkpointX;
        this.progress.checkpointY = zone.checkpointY;
        this.ui.showToast(`Checkpoint: ${window.TFT.t(`zones.${zone.id}`)}`);
      }
      this.audio.setZone(zone.id);
      this.audio.setMusicState(zone.id);
      this.saveSystem.saveProgress(this.progress);
    }

    // Gradual non-intrusive tutorials (never overlaps any active Boss bar!)
    const tutEl = document.getElementById('tutorial-pill');
    const bossShowing = this.combat && this.combat.bossActive && this.combat.boss && this.combat.boss.state !== 'defeated';
    if (!this.settings.tutorialHints || this.progress.tutorialStage >= 3 || bossShowing) {
      tutEl.classList.add('hidden');
    } else {
      const keys = ['move', 'jump', 'interact'];
      const touchTips = {
        move: 'Drag Left Joystick to walk or push further to sprint; tilt up/down on stairs.',
        jump: 'Tap ▲ Jump to leap, ⚔/💥 Sword, 🏹 Bow to shoot, and 💨 Dodge to roll.',
        interact: 'Tap USE (E) or the glowing TAP prompt above to inspect objects & talk.'
      };
      const curKey = keys[this.progress.tutorialStage];
      document.getElementById('tutorial-text').textContent = this._shouldShowTouchControls()
        ? touchTips[curKey]
        : window.TFT.t(`tutorials.${curKey}`);
      tutEl.classList.remove('hidden');
      if (this.progress.tutorialStage === 0 && Math.abs(this.player.vx) > 20) this.progress.tutorialStage = 1;
      else if (this.progress.tutorialStage === 1 && !this.player.onGround) this.progress.tutorialStage = 2;
      else if (this.progress.tutorialStage === 2 && this.progress.inspectedIds.length > 0) this.progress.tutorialStage = 3;
    }
  }

  _checkCollectiblesAndInteractables() {
    // Auto-collect unlocked Water Symbols when Neera reaches them
    for (const sym of this.level.SYMBOLS) {
      if (this.progress.symbols[sym.id] || !this.progress.puzzles[sym.puzzleId]) continue;
      if (Math.hypot(this.player.x - sym.x, (this.player.y - 45) - sym.y) < 56) {
        this.progress.symbols[sym.id] = true;
        this.audio.playSymbolCollect();
        this.vfx.emitSymbolBurst(sym.x, sym.y);
        this.saveSystem.saveProgress(this.progress);
        this.ui.updateHUD();
        this.ui.showSymbolDiscovery(sym.id);
        return;
      }
    }

    // Nearest valid interactable
    let best = null, bestDist = Infinity;
    for (const obj of this.level.INTERACTABLES) {
      if (obj.id === 'int_baori_gate' && this.progress.flags.baoriUnlocked) continue;
      if (obj.id === 'int_baori_lever' && this.progress.flags.baoriUpperValvePulled) continue;
      if (obj.id === 'int_act2_lever' && this.progress.flags.citadelUnlocked) continue;
      const dx = Math.abs(this.player.x - obj.x);
      const dy = Math.abs((this.player.y - 44) - obj.y);
      if (dx <= obj.radius && dy <= 110 && dx < bestDist) {
        bestDist = dx;
        best = obj;
      }
    }
    this.activeInteractable = best;
  }

  _snapCameraToPlayer() {
    const target = this.player.x - this.viewW * 0.42;
    this.cameraX = Math.max(0, Math.min(Math.max(0, this.level.width - this.viewW), target));
  }

  _updateCamera(dt) {
    if (this.state === 'menu') {
      // Gentle showcase pan across Aranyagarh behind main menu
      const maxX = Math.max(0, this.level.width - this.viewW);
      this.cameraX = (Math.sin(performance.now() * 0.00008) * 0.5 + 0.5) * Math.min(maxX, 1800);
      return;
    }
    if (this.state === 'cinematic') {
      const beat = this.cinematicQueue[this.cinematicIdx];
      if (beat) {
        const clamped = Math.max(0, Math.min(Math.max(0, this.level.width - this.viewW), beat.camTarget));
        this.cameraX += (clamped - this.cameraX) * Math.min(1, dt * 2.2);
      }
      return;
    }
    // Smooth horizontal follow with subtle dead zone
    const ideal = this.player.x + this.player.facing * 75 - this.viewW * 0.45;
    const clamped = Math.max(0, Math.min(Math.max(0, this.level.width - this.viewW), ideal));
    if (Math.abs(clamped - this.cameraX) > 12) {
      this.cameraX += (clamped - this.cameraX) * Math.min(1, dt * 5.8);
    }
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));

    // FPS cap enforcement
    const cap = this.settings.fpsCap;
    if (cap !== 'auto') {
      const minInterval = 1000 / Number(cap);
      if (now - this.lastRenderTime < minInterval - 1.2) return;
    }

    const rawDtMs = now - this.lastTime;
    this.lastTime = now;
    this.lastRenderTime = now;
    if (rawDtMs <= 0) return;

    // Clamp large delta (tab switch / wake safety)
    const dt = Math.min(0.05, rawDtMs / 1000);

    // Performance diagnostics & automatic fallback
    const instFps = 1000 / Math.max(1, rawDtMs);
    this.fpsSamples.push(instFps);
    if (this.fpsSamples.length > 60) this.fpsSamples.shift();
    this.fpsEstimate = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
    this.fpsMin = Math.min(...this.fpsSamples);

    if (instFps < 26 && this.state === 'playing') {
      this.slowFrameStreak++;
      if (this.slowFrameStreak > 45 && this.settings.vfxQuality === 'full') {
        this.settings.vfxQuality = 'reduced';
        this.vfx.applySettings(this.settings);
        this.slowFrameStreak = 0;
      }
    } else {
      this.slowFrameStreak = Math.max(0, this.slowFrameStreak - 1);
    }

    // Fixed-timestep physics accumulator (respects responsive combat hit-pause!)
    if (this.vfx.hitPauseTimer > 0) {
      this.vfx.hitPauseTimer = Math.max(0, this.vfx.hitPauseTimer - dt);
    }
    const canSimulate = (this.state === 'playing' || this.state === 'dialogue' || this.state === 'symbol_modal') && this.vfx.hitPauseTimer <= 0;
    if (canSimulate) {
      this.accumulator += dt;
      let steps = 0;
      const moveInput = this.state === 'playing' ? this.input.pollMoveState() : { left: false, right: false, up: false, down: false, sprint: false };
      while (this.accumulator >= this.FIXED_DT && steps < 4) {
        if (this.level.MOVING_PLATFORMS) {
          for (const mp of this.level.MOVING_PLATFORMS) {
            const oldX = mp.x;
            mp.x = mp.baseX + Math.sin(this.vfx.time * mp.speed) * mp.range;
            mp.dx = mp.x - oldX;
          }
        }
        this.player.fixedUpdate(
          this.FIXED_DT,
          moveInput,
          this.level,
          this.state === 'playing',
          { x: this.progress.checkpointX, y: this.progress.checkpointY }
        );
        if (this.state === 'playing') {
          this.combat.update(this.FIXED_DT, this.player, this.level);
        }
        this.accumulator -= this.FIXED_DT;
        steps++;
      }
      if (steps >= 4) this.accumulator = 0;
      this.progress.playerX = this.player.x;
      this.progress.playerY = this.player.y;
    }

    this._updateCamera(dt);
    const zone = this.level.getZoneAt(this.player.x);
    this.vfx.update(dt, this.viewW, this.viewH, this.cameraX, zone.id);

    if (this.state === 'playing' && this.progress.currentAct === 'act_2') {
      this._sandGustTimer = (this._sandGustTimer || 0) + dt;
      if (this._sandGustTimer >= 2.1) {
        this._sandGustTimer = 0;
        this.vfx.emitSpriteEffect('dvfx_sand_gust', this.player.x + (Math.random() - 0.35) * 420, (this.level.GROUND_Y || 620) - 42, {
          layout: '2x2', size: 136, fps: 9, duration: 0.48, vx: -120
        });
      }
    }

    const waterCount =
      (this.progress.puzzles.cloud_catcher ? 1 : 0) +
      (this.progress.puzzles.aravalli_spring ? 1 : 0) +
      (this.progress.puzzles.seven_steps ? 1 : 0);
    const bossActive = Boolean(this.combat && this.combat.bossActive && this.combat.boss && this.combat.boss.state !== 'defeated');
    const inCombat = Boolean(this.combat && this.combat.enemies && this.combat.enemies.some(en => en.state !== 'dead' && Math.abs(en.x - this.player.x) < 320));
    this.audio.update(dt, waterCount, inCombat, bossActive);

    if (this.state === 'playing') {
      this.progress.playtimeSeconds = (this.progress.playtimeSeconds || 0) + dt;
      this._updateZoneAndTutorials();
      this._checkCollectiblesAndInteractables();
      this.ui.updateHUD();
    }

    const alpha = canSimulate ? (this.accumulator / this.FIXED_DT) : 1;
    this.renderer.render({
      level: this.level,
      player: this.player,
      combat: this.combat,
      cameraX: this.cameraX,
      viewW: this.viewW,
      viewH: this.viewH,
      progress: this.progress,
      activeInteractable: this.activeInteractable,
      settings: this.settings,
      alpha
    });

    if (this.settings.showFpsOverlay) {
      document.getElementById('perf-fps').textContent = Math.round(instFps);
      document.getElementById('perf-avg-min').textContent = `${Math.round(this.fpsEstimate)} / ${Math.round(this.fpsMin)}`;
      document.getElementById('perf-ft').textContent = `${rawDtMs.toFixed(1)} ms`;
      document.getElementById('perf-counts').textContent = `${this.renderer.visibleSpritesDrawn} / ${this.vfx.activeCount}`;
      const mem = performance.memory ? `${Math.round(performance.memory.usedJSHeapSize / 1048576)} MB` : 'N/A';
      document.getElementById('perf-mem').textContent = `${this.loader.getCount()} / ${mem}`;
    }
  }
};

window.addEventListener('DOMContentLoaded', () => {
  new window.TFT.GameEngine();
});
