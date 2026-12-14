window.TFT = window.TFT || {};

window.TFT.UIManager = class UIManager {
  constructor(engine) {
    this.engine = engine;
    this.currentJournalTab = 'story';
    this.settingsReturnTo = 'menu'; // 'menu' | 'pause'
    this.dialogueLines = [];
    this.dialogueIdx = 0;
    this.dialogueOnDone = null;
    this.toastTimer = null;

    this._bindAllButtons();
  }

  _bindAllButtons() {
    const e = this.engine;

    // Main Menu
    document.getElementById('menu-new-game').onclick = () => e.startNewGame();
    document.getElementById('menu-continue').onclick = () => e.continueSavedGame();
    document.getElementById('menu-settings').onclick = () => { this.settingsReturnTo = 'menu'; this.openOverlay('settings'); };
    document.getElementById('menu-controls').onclick = () => { this.settingsReturnTo = 'menu'; this.openOverlay('controls'); };
    document.getElementById('menu-credits').onclick = () => this.openOverlay('credits');
    document.getElementById('menu-lang-toggle').onclick = () => e.toggleLanguage();

    // Cinematic
    document.getElementById('cinematic-next-btn').onclick = () => e.advanceCinematic();
    document.getElementById('cinematic-skip-btn').onclick = () => e.skipCinematic();

    // HUD Quick Buttons
    document.getElementById('hud-skills-btn')?.addEventListener('click', () => e.openModalFromPlay('skills'));
    document.getElementById('hud-journal-btn').onclick = () => e.openModalFromPlay('journal');
    document.getElementById('hud-map-btn').onclick = () => e.openModalFromPlay('map');
    document.getElementById('hud-inventory-btn').onclick = () => e.openModalFromPlay('inventory');
    document.getElementById('hud-fullscreen-btn')?.addEventListener('click', () => e.toggleFullscreen());
    document.getElementById('menu-fullscreen-btn')?.addEventListener('click', () => e.toggleFullscreen());
    document.getElementById('hud-pause-btn').onclick = () => e.pauseGame();
    const pillEl = document.getElementById('hud-interact-pill');
    if (pillEl) {
      pillEl.addEventListener('pointerdown', (ev) => {
        if (ev.pointerType === 'touch') {
          ev.preventDefault();
          ev.stopPropagation();
          e.input.touchDetected = true;
          e.handleInteract();
        }
      }, { passive: false });
      pillEl.onclick = (ev) => {
        if (ev.detail !== 0 || !e._shouldShowTouchControls()) e.handleInteract();
      };
    }
    document.getElementById('hud-btn-sword')?.addEventListener('click', () => {
      if (e.player.switchWeapon('sword')) this.updateHUD();
    });
    document.getElementById('hud-btn-bow')?.addEventListener('click', () => {
      if (e.player.switchWeapon('bow')) this.updateHUD();
    });

    // Dialogue
    document.getElementById('dlg-next-btn').onclick = () => this.advanceDialogue();
    document.getElementById('dlg-prev-btn').onclick = () => this.prevDialogue();

    // Symbol Modal
    document.getElementById('symbol-modal-close').onclick = () => e.closeSymbolModal();

    // Puzzle Modal
    document.getElementById('puzzle-close-btn').onclick = () => e.closePuzzle();
    document.getElementById('puzzle-reset-btn').onclick = () => e.puzzleManager.resetActive();
    document.getElementById('puzzle-activate-btn').onclick = () => e.puzzleManager.testActive();

    // Pause Menu
    document.getElementById('pause-resume').onclick = () => e.resumeGame();
    document.getElementById('pause-skills')?.addEventListener('click', () => { e.subScreenReturnTo = 'pause'; this.openOverlay('skills'); });
    document.getElementById('pause-journal').onclick = () => { e.subScreenReturnTo = 'pause'; this.openOverlay('journal'); };
    document.getElementById('pause-map').onclick = () => { e.subScreenReturnTo = 'pause'; this.openOverlay('map'); };
    document.getElementById('pause-inventory').onclick = () => { e.subScreenReturnTo = 'pause'; this.openOverlay('inventory'); };
    document.getElementById('pause-settings').onclick = () => { this.settingsReturnTo = 'pause'; this.openOverlay('settings'); };
    document.getElementById('pause-restart').onclick = () => {
      document.getElementById('pause-confirm-box').classList.remove('hidden');
    };
    document.getElementById('pause-confirm-yes').onclick = () => {
      document.getElementById('pause-confirm-box').classList.add('hidden');
      e.restartCheckpoint();
    };
    document.getElementById('pause-confirm-no').onclick = () => {
      document.getElementById('pause-confirm-box').classList.add('hidden');
    };
    document.getElementById('pause-main-menu').onclick = () => e.returnToMainMenu();

    // Prevent modal taps from leaking to canvas mouse handlers
    ['dialogue-overlay', 'cinematic-overlay', 'symbol-modal'].forEach(id => {
      const ov = document.getElementById(id);
      if (ov) {
        ov.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      }
    });
    document.getElementById('skills-close-btn')?.addEventListener('click', () => e.closeSubScreen());
    document.getElementById('journal-close-btn').onclick = () => e.closeSubScreen();
    document.querySelectorAll('[data-jtab]').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('[data-jtab]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentJournalTab = btn.getAttribute('data-jtab');
        this.renderJournal();
      };
    });

    // Map / Inventory / Controls / Credits / Completion
    document.getElementById('map-close-btn').onclick = () => e.closeSubScreen();
    this._initAtlasPanZoom();
    document.getElementById('inventory-close-btn').onclick = () => e.closeSubScreen();
    document.getElementById('settings-close-btn')?.addEventListener('click', () => e.closeSubScreen());
    document.getElementById('controls-close-btn').onclick = () => e.closeSubScreen();
    document.getElementById('credits-close-btn').onclick = () => e.closeSubScreen();

    document.getElementById('completion-freeplay-btn').onclick = () => e.continueAfterCompletion();
    document.getElementById('completion-replay-choice-btn')?.addEventListener('click', () => e.triggerFinalChoiceDialogue());
    document.getElementById('completion-menu-btn').onclick = () => e.returnToMainMenu();

    // Settings Controls
    this._bindSettingsControls();
  }

  _bindSettingsControls() {
    const e = this.engine;
    const bindRange = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.oninput = () => {
        e.settings[key] = Number(el.value) / 100;
        e.applySettings();
      };
    };
    bindRange('set-master', 'masterVolume');
    bindRange('set-music', 'musicVolume');
    bindRange('set-ambience', 'ambienceVolume');
    bindRange('set-sfx', 'sfxVolume');

    const bindCheck = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.onchange = () => {
        e.settings[key] = Boolean(el.checked);
        e.applySettings();
      };
    };
    bindCheck('set-mute', 'muted');
    bindCheck('set-fps-overlay', 'showFpsOverlay');
    bindCheck('set-tutorials', 'tutorialHints');
    bindCheck('set-indicators', 'interactionIndicators');
    bindCheck('set-shake', 'screenShake');
    bindCheck('set-subtitles', 'subtitles');
    bindCheck('set-high-contrast', 'highContrast');
    bindCheck('set-reduced-motion', 'reducedMotion');

    const bindSel = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.onchange = () => {
        e.settings[key] = el.value;
        e.applySettings();
        if (key === 'language') this.applyLocalization();
      };
    };
    bindSel('set-quality', 'quality');
    bindSel('set-fps', 'fpsCap');
    bindSel('set-vfx', 'vfxQuality');
    bindSel('set-lighting', 'lightingQuality');
    bindSel('set-lang', 'language');
    bindSel('set-text-size', 'textSize');
    bindSel('set-touch-mode', 'touchMode');
    bindSel('set-touch-handed', 'touchHandedness');
    bindRange('set-joy-size', 'joystickSize');
    bindRange('set-btn-size', 'touchButtonSize');
    bindRange('set-touch-opacity', 'touchOpacity');
    bindRange('set-touch-sens', 'touchSensitivity');

    const touchReset = document.getElementById('set-touch-reset-btn');
    if (touchReset) {
      touchReset.onclick = () => {
        e.settings.touchMode = 'auto';
        e.settings.touchHandedness = 'right';
        e.settings.joystickSize = 1.0;
        e.settings.touchButtonSize = 1.0;
        e.settings.touchOpacity = 0.85;
        e.settings.touchSensitivity = 1.0;
        e.applySettings();
        this.syncSettingsUI();
        this.showToast('Touch controls reset to default');
      };
    }

    document.getElementById('set-fullscreen-btn').onclick = () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => this.showToast('Fullscreen blocked by browser'));
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    };

    document.getElementById('settings-reset-btn').onclick = () => {
      e.settings = window.TFT.SaveSystem.validateSettings(null);
      e.applySettings();
      this.syncSettingsUI();
      this.applyLocalization();
      this.showToast('Settings reset to defaults');
    };
    document.getElementById('settings-done-btn').onclick = () => e.closeSubScreen();

    const bgmToggle = document.getElementById('set-bgm-toggle');
    if (bgmToggle) {
      bgmToggle.onclick = () => {
        e.audio.init(e.settings);
        const playing = e.audio.toggleMusicPlayback();
        bgmToggle.textContent = playing ? 'Pause Music' : 'Play Music';
        this.showToast(playing ? 'Music Resumed' : 'Music Paused');
      };
    }
    const bgmFile = document.getElementById('set-bgm-file');
    if (bgmFile) {
      bgmFile.onchange = (ev) => {
        const f = ev.target.files && ev.target.files[0];
        if (!f) return;
        e.audio.init(e.settings);
        if (e.audio.loadExternalMusicFile(f)) {
          const st = document.getElementById('set-bgm-status');
          if (st) st.textContent = `Active Music: Supplied Track (${f.name})`;
          this.showToast(`Loaded Soundtrack: ${f.name}`);
        }
      };
    }
  }

  syncSettingsUI() {
    const s = this.engine.settings;
    document.getElementById('set-master').value = Math.round(s.masterVolume * 100);
    document.getElementById('set-music').value = Math.round(s.musicVolume * 100);
    document.getElementById('set-ambience').value = Math.round(s.ambienceVolume * 100);
    document.getElementById('set-sfx').value = Math.round(s.sfxVolume * 100);
    document.getElementById('set-mute').checked = s.muted;
    document.getElementById('set-quality').value = s.quality;
    document.getElementById('set-fps').value = s.fpsCap;
    document.getElementById('set-vfx').value = s.vfxQuality;
    document.getElementById('set-lighting').value = s.lightingQuality;
    document.getElementById('set-fps-overlay').checked = s.showFpsOverlay;
    document.getElementById('set-lang').value = s.language;
    document.getElementById('set-tutorials').checked = s.tutorialHints;
    document.getElementById('set-indicators').checked = s.interactionIndicators;
    document.getElementById('set-shake').checked = s.screenShake;
    document.getElementById('set-subtitles').checked = s.subtitles;
    document.getElementById('set-text-size').value = s.textSize;
    document.getElementById('set-high-contrast').checked = s.highContrast;
    document.getElementById('set-reduced-motion').checked = s.reducedMotion;
    const elTouchMode = document.getElementById('set-touch-mode');
    if (elTouchMode) elTouchMode.value = s.touchMode || 'auto';
    const elTouchHanded = document.getElementById('set-touch-handed');
    if (elTouchHanded) elTouchHanded.value = s.touchHandedness || 'right';
    const elJoy = document.getElementById('set-joy-size');
    if (elJoy) elJoy.value = Math.round((s.joystickSize ?? 1.0) * 100);
    const elBtn = document.getElementById('set-btn-size');
    if (elBtn) elBtn.value = Math.round((s.touchButtonSize ?? 1.0) * 100);
    const elOp = document.getElementById('set-touch-opacity');
    if (elOp) elOp.value = Math.round((s.touchOpacity ?? 0.85) * 100);
    const elSens = document.getElementById('set-touch-sens');
    if (elSens) elSens.value = Math.round((s.touchSensitivity ?? 1.0) * 100);

    const remapList = document.getElementById('remap-list');
    remapList.innerHTML = '';
    const labels = {
      left: 'Move Left', right: 'Move Right', jump: 'Jump', sprint: 'Sprint',
      interact: 'Interact', drop: 'Descend / Drop', attack: 'Strike', dodge: 'Dodge', special: 'Water Pulse'
    };
    Object.keys(labels).forEach(action => {
      const row = document.createElement('div');
      row.className = 'remap-row';
      const btn = document.createElement('button');
      btn.className = 'mini-pill';
      btn.textContent = s.keybinds[action];
      btn.onclick = () => {
        btn.textContent = 'Press key...';
        this.engine.input.startRemap(action, (act, code) => {
          if (act && code) {
            s.keybinds[act] = code;
            this.engine.applySettings();
          }
          this.syncSettingsUI();
        });
      };
      row.innerHTML = `<span>${labels[action]}</span>`;
      row.appendChild(btn);
      remapList.appendChild(row);
    });
  }

  applyLocalization() {
    const t = window.TFT.t;
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      const val = t(key);
      if (typeof val === 'string') el.textContent = val;
    });
    this.updateHUD();
  }

  hideAllOverlays() {
    document.querySelectorAll('.screen-overlay').forEach(el => el.classList.remove('active'));
    document.getElementById('dialogue-overlay').classList.remove('active');
    document.getElementById('tutorial-pill').classList.add('hidden');
    document.getElementById('mobile-controls')?.classList.remove('active');
    document.getElementById('rotate-device-banner')?.classList.add('hidden');
  }

  openOverlay(name) {
    this.hideAllOverlays();
    this.engine.audio.playUI('open');
    if (name === 'menu') {
      document.getElementById('main-menu').classList.add('active');
      document.getElementById('gameplay-hud').classList.remove('active');
      document.getElementById('mobile-controls').classList.remove('active');
      this.refreshMenuSaveState();
      this.engine.state = 'menu';
    } else if (name === 'pause') {
      document.getElementById('pause-confirm-box').classList.add('hidden');
      document.getElementById('pause-overlay').classList.add('active');
      this.engine.state = 'pause';
    } else if (name === 'journal') {
      this.renderJournal();
      document.getElementById('journal-overlay').classList.add('active');
      this.engine.state = 'journal';
    } else if (name === 'map') {
      this.renderWorldMap();
      document.getElementById('map-overlay').classList.add('active');
      this.engine.state = 'map';
    } else if (name === 'inventory') {
      this.renderInventory();
      document.getElementById('inventory-overlay').classList.add('active');
      this.engine.state = 'inventory';
    } else if (name === 'skills') {
      this.renderSkills();
      document.getElementById('skills-overlay').classList.add('active');
      this.engine.state = 'skills';
    } else if (name === 'settings') {
      this.syncSettingsUI();
      document.getElementById('settings-overlay').classList.add('active');
      this.engine.state = 'settings';
    } else if (name === 'controls') {
      document.getElementById('controls-overlay').classList.add('active');
      this.engine.state = 'controls';
    } else if (name === 'credits') {
      document.getElementById('credits-overlay').classList.add('active');
      this.engine.state = 'credits';
    } else if (name === 'completion') {
      this.renderCompletion();
      document.getElementById('completion-overlay').classList.add('active');
      this.engine.state = 'completion';
    }
  }

  refreshMenuSaveState() {
    const contBtn = document.getElementById('menu-continue');
    const summary = document.getElementById('menu-save-summary');
    const saved = window.TFT.SaveSystem.loadProgress();
    if (saved) {
      contBtn.disabled = false;
      const count = (saved.symbols.symbol_01 ? 1 : 0) + (saved.symbols.symbol_02 ? 1 : 0) + (saved.symbols.symbol_03 ? 1 : 0);
      const zName = window.TFT.t(`zones.${saved.currentZone}`);
      summary.textContent = `Saved: ${zName} • Water Symbols ${count}/3`;
    } else {
      contBtn.disabled = true;
      summary.textContent = 'No saved journey yet';
    }
  }

  updateHUD() {
    const e = this.engine;
    const p = e.progress;
    const zone = e.level.getZoneAt(e.player.x);
    document.getElementById('hud-location-name').textContent = window.TFT.t(`zones.${zone.id}`);

    const objKey = e.getCurrentObjectiveKey();
    const objEl = document.getElementById('hud-objective-text');
    const nextObj = window.TFT.t(`objectives.${objKey}`);
    if (objEl.textContent !== nextObj) {
      objEl.textContent = nextObj;
      const card = document.getElementById('hud-objective-card');
      card.classList.add('pulse');
      setTimeout(() => card.classList.remove('pulse'), 450);
    }

    const s1 = p.symbols.symbol_01;
    const s2 = p.symbols.symbol_02;
    const s3 = p.symbols.symbol_03;
    const total = (s1 ? 1 : 0) + (s2 ? 1 : 0) + (s3 ? 1 : 0);
    document.getElementById('hud-symbol-counter').textContent = `${total}/3`;

    // Player Vitals (HP, SP, Weapon Mode & Arrow Quiver)
    const hpPct = Math.max(0, Math.min(100, (e.player.hp / Math.max(1, e.player.maxHp)) * 100));
    const spPct = Math.max(0, Math.min(100, (e.player.sp / Math.max(1, e.player.maxSp)) * 100));
    const hpEl = document.getElementById('hud-hp-fill');
    const spEl = document.getElementById('hud-sp-fill');
    if (hpEl) hpEl.style.width = `${hpPct}%`;
    if (spEl) spEl.style.width = `${spPct}%`;
    const hpTxt = document.getElementById('hud-hp-text');
    const spTxt = document.getElementById('hud-sp-text');
    if (hpTxt) hpTxt.textContent = Math.ceil(e.player.hp);
    if (spTxt) spTxt.textContent = Math.floor(e.player.sp);

    const btnSw = document.getElementById('hud-btn-sword');
    const btnBw = document.getElementById('hud-btn-bow');
    const arrEl = document.getElementById('hud-arrows');
    const hvyEl = document.getElementById('hud-heavy-tag');
    if (btnSw) btnSw.classList.toggle('active', e.player.weaponMode === 'sword');
    if (btnBw) btnBw.classList.toggle('active', e.player.weaponMode === 'bow');
    if (arrEl) arrEl.textContent = e.player.reloading ? 'Reload' : `${e.player.arrows}/${e.player.maxArrows}`;
    if (hvyEl) {
      if (e.player.weaponMode === 'bow') {
        const aLabels = { hydro: 'Hydro [4]', explosive: 'Explosive [5]', sunfire: 'Explosive [5]', fire: 'Fire [6]', rope: 'Rope [7]', normal: 'Cedar [3]' };
        const aName = aLabels[e.player.arrowType] || 'Cedar [3]';
        hvyEl.classList.remove('cooldown');
        hvyEl.textContent = aName;
      } else {
        const onCd = e.player.heavyCooldown > 0 || e.player.sp < 30;
        hvyEl.classList.toggle('cooldown', onCd);
        hvyEl.textContent = e.player.heavyCooldown > 0 ? `Heavy ${e.player.heavyCooldown.toFixed(1)}s` : (e.player.sp < 30 ? 'Need 30 SP' : 'Heavy [G]');
      }
    }

    // Boss Health Bar (Shown during any of the 8 campaign boss encounters)
    const bossBar = document.getElementById('hud-boss-bar');
    if (bossBar && e.combat) {
      const b = e.combat.boss;
      const showBoss = Boolean(b && e.combat.bossActive && b.state !== 'defeated' && e.state === 'playing');
      bossBar.classList.toggle('hidden', !showBoss);
      if (showBoss) {
        const nameEl = document.getElementById('hud-boss-name');
        if (nameEl) nameEl.textContent = (b.name || 'THE FORGOTTEN GUARDIAN').toUpperCase();
        const roman = b.phase === 3 ? 'PHASE III — WRATH OF THE ANCIENTS' : b.phase === 2 ? 'PHASE II — AWAKENED POWER' : 'PHASE I — AWAKENING';
        document.getElementById('hud-boss-phase').textContent = roman;
        document.getElementById('hud-boss-fill').style.width = `${Math.max(0, (b.hp / Math.max(1, b.maxHp)) * 100)}%`;
      }
    }

    this._setSlotState('hud-sym-0', s1, p.puzzles.cloud_catcher);
    this._setSlotState('hud-sym-1', s2, p.puzzles.aravalli_spring);
    this._setSlotState('hud-sym-2', s3, p.puzzles.seven_steps);

    // Contextual interaction prompt + object usage note
    const pill = document.getElementById('hud-interact-pill');
    const keyBadge = document.getElementById('hud-interact-key');
    const noteEl = document.getElementById('hud-interact-note');
    const touchInt = document.getElementById('touch-interact');
    const isTouchUI = e._shouldShowTouchControls();
    if (keyBadge) keyBadge.textContent = isTouchUI ? 'TAP' : 'E';
    if (e.activeInteractable && e.state === 'playing' && e.settings.interactionIndicators) {
      pill.classList.add('visible');
      document.getElementById('hud-interact-label').textContent = e.activeInteractable.prompt;
      if (noteEl) {
        if (e.activeInteractable.usageNote) {
          noteEl.textContent = e.activeInteractable.usageNote;
          noteEl.classList.remove('hidden');
        } else {
          noteEl.classList.add('hidden');
        }
      }
      touchInt?.classList.add('ready');
    } else {
      pill.classList.remove('visible');
      if (noteEl) noteEl.classList.add('hidden');
      touchInt?.classList.remove('ready');
    }
  }

  _setSlotState(elId, collected, available) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.classList.remove('locked', 'available', 'collected');
    if (collected) el.classList.add('collected');
    else if (available) el.classList.add('available');
    else el.classList.add('locked');
  }

  openDialogue(lines, onDone) {
    this.hideAllOverlays();
    document.getElementById('gameplay-hud').classList.remove('active');
    this.engine.state = 'dialogue';
    this.engine.input.clearMovement();
    this.dialogueLines = lines;
    this.dialogueIdx = 0;
    this.dialogueOnDone = onDone;
    document.getElementById('dialogue-overlay').classList.add('active');
    this._renderDialogueLine();
  }

  _renderDialogueLine() {
    const line = this.dialogueLines[this.dialogueIdx];
    if (!line) return;
    document.getElementById('dlg-speaker-name').textContent = line.speaker;
    document.getElementById('dlg-speaker-role').textContent = line.role || '';
    document.getElementById('dlg-text').textContent = line.text;
    document.getElementById('dlg-page-count').textContent = `${this.dialogueIdx + 1} / ${this.dialogueLines.length}`;
    document.getElementById('dlg-portrait-img').src = line.portrait || 'assets/portraits/portrait_neera_determined.png';
    document.getElementById('dlg-prev-btn').disabled = this.dialogueIdx === 0;
    const isTouchUI = this.engine._shouldShowTouchControls();
    const isLast = this.dialogueIdx === this.dialogueLines.length - 1;
    document.getElementById('dlg-next-btn').textContent = isTouchUI
      ? (isLast ? 'Continue ✓' : 'Continue ▶')
      : (isLast ? 'Close [E]' : 'Next [E]');

    const choicesBox = document.getElementById('dlg-choices');
    choicesBox.innerHTML = '';
    if (line.choices && line.choices.length > 0) {
      document.getElementById('dlg-next-btn').style.display = 'none';
      line.choices.forEach(c => {
        const b = document.createElement('button');
        b.className = 'choice-btn';
        b.textContent = c.label;
        b.onclick = () => {
          this.engine.audio.playUI('click');
          if (c.onChoose) c.onChoose();
          if (c.reply) {
            this.dialogueLines.splice(this.dialogueIdx + 1, 0, c.reply);
          }
          this.dialogueIdx++;
          this._renderDialogueLine();
        };
        choicesBox.appendChild(b);
      });
    } else {
      document.getElementById('dlg-next-btn').style.display = 'inline-block';
    }
    this.engine.audio.playDialogueCue(line.speaker);
  }

  prevDialogue() {
    if (this.dialogueIdx > 0) {
      this.dialogueIdx--;
      this._renderDialogueLine();
    }
  }

  advanceDialogue() {
    const cur = this.dialogueLines[this.dialogueIdx];
    if (cur && cur.choices && cur.choices.length > 0) return;
    if (this.dialogueIdx < this.dialogueLines.length - 1) {
      this.dialogueIdx++;
      this._renderDialogueLine();
    } else {
      document.getElementById('dialogue-overlay').classList.remove('active');
      const cb = this.dialogueOnDone;
      this.dialogueOnDone = null;
      this.engine.state = 'playing';
      if (cb) cb();
      if (this.engine.state === 'playing') {
        this.engine._enterPlayingState();
      }
    }
  }

  showSymbolDiscovery(symId) {
    this.hideAllOverlays();
    this.engine.state = 'symbol_modal';
    this.engine.input.clearMovement();
    this.engine._syncTouchControlsUI();
    document.getElementById('game-toast').classList.remove('show');
    document.getElementById('tutorial-pill').classList.add('hidden');
    const map = {
      symbol_01: { key: 'cloud_catcher', img: 'assets/props/prop_water_symbol_hero.png' },
      symbol_02: { key: 'aravalli_spring', img: 'assets/props/prop_collectible_symbol.png' },
      symbol_03: { key: 'seven_steps', img: 'assets/props/prop_carved_symbol.png' }
    };
    const info = map[symId];
    const p = this.engine.progress;
    const count = (p.symbols.symbol_01 ? 1 : 0) + (p.symbols.symbol_02 ? 1 : 0) + (p.symbols.symbol_03 ? 1 : 0);
    document.getElementById('symbol-modal-img').src = info.img;
    document.getElementById('symbol-modal-title').textContent = window.TFT.t(`symbols.${info.key}.name`);
    document.getElementById('symbol-modal-desc').textContent = window.TFT.t(`symbols.${info.key}.desc`);
    document.getElementById('symbol-modal-progress').textContent = `WATER SYMBOLS: ${count}/3`;
    document.getElementById('symbol-modal').classList.add('active');
  }

  renderJournal() {
    const body = document.getElementById('journal-body');
    const p = this.engine.progress;
    body.innerHTML = '';

    const entries = [];
    if (this.currentJournalTab === 'story') {
      entries.push({ t: "Arrival in Aranyagarh", d: "Neera enters the silent sandstone village of Aranyagarh seeking why its ancient water network ran dry—and what became of her father Arjun's research." });
      if (p.flags.devrajMet) entries.push({ t: "Elder Devraj's Account", d: "Devraj remembers when the Cloud-Catcher channels and Aravalli Spring fed every courtyard and stepwell. Three sacred Water Symbols once sealed the Great Baori." });
      if (p.flags.meeraMet) entries.push({ t: "The Weaver's Memory", d: "Meera stayed in the bazaar tending the last looms, preserving indigo dyeing and crafting guild designs from salvaged water relics." });
      if (p.flags.baoriUnlocked) entries.push({ t: "The Great Baori Awakens", d: "With all three Water Symbols reunited, the sandstone sluice lifted and clear subterranean spring water surged into the multi-floor stepwell basin." });
      if (p.flags.bossDefeated) entries.push({ t: "Act 1 → The Eastern Road", d: "The Forgotten Guardian unmasked the Ashen Order's plot, revealing that Aranyagarh's Baori connects across five vast regions." });
      if ((p.unlockedActs || []).includes('act_3')) entries.push({ t: "Act 2 → Beyond Sunfire Citadel", d: "After calming the Sand Wraith, Neera uncovered the Ashen Order's sabotage of the Broken Kingdom's aqueducts." });
      if ((p.unlockedActs || []).includes('act_4')) entries.push({ t: "Act 3 → Roots of the Emerald Ruins", d: "Meera joined the eastern outpost while Neera felled three Stronghold Guardians to reach the Sunken City." });
      if ((p.unlockedActs || []).includes('act_5')) entries.push({ t: "Act 4 → Heart of the Sunken City", d: "All four regional channels converged beneath the Last Gate's throne chamber." });
      if (p.finalChoice) entries.push({ t: "Act 5 → Destiny of the Network", d: `Final Decree Chosen: ${p.finalChoice.toUpperCase()} — The Five-Region Water Network entered a new era under Neera, Devraj & Meera.` });
    } else if (this.currentJournalTab === 'characters') {
      entries.push({ t: "Neera (19, Explorer)", d: "Determined field researcher carrying her father Arjun's leather satchel, Talwar sword, recursive bow, and Artisan Designs across all five regions." });
      entries.push({ t: "Arjun (Missing Father & Hydrologist)", d: "Mapped Aranyagarh's five-region network before vanishing eastward; his brass lintel seal launched Neera's quest." });
      if (p.flags.devrajMet) entries.push({ t: "Elder Devraj (Village & Expedition Chronicler)", d: "Arjun's oldest friend. Guides Neera from Banyan Square to the Caravan Camp in Act 2 and stands beside her at the Last Gate in Act 5." });
      if (p.flags.meeraMet) entries.push({ t: "Meera (Master Weaver & Guild Artisan)", d: "Keeper of the Old Spice & Loom Bazaar who follows the restored trail into Act 3 and brings Aranyagarh's banner to Act 5." });
      if (p.flags.bossDefeated) entries.push({ t: "The Forgotten Guardian", d: "Not an enemy of the village—an ancient sentinel sworn to keep the Ashen Order from weaponizing the subterranean springs." });
      if ((p.defeatedBosses || []).length > 1) entries.push({ t: "Wardens of the Trail", d: `Defeated Bosses: ${(p.defeatedBosses || []).length}/8 across Aranyagarh, Sunfire Citadel, Emerald Ruins, Sunken Palace & The Last Gate.` });
    } else if (this.currentJournalTab === 'discoveries') {
      if (p.flags.homeDoorInspected) entries.push({ t: "Father's Brass Seal", d: "Found above Neera's carved teak door—pointing east toward the Great Baori." });
      if (p.flags.noticeBoardRead) entries.push({ t: "Panchayat Monsoon Decree", d: "An old village decree sealing the lower wards until the ancient water channels are restored." });
      if (p.flags.tabletRead) entries.push({ t: "Temple Hydrological Tablet", d: "Records the seven descending tiers from Monsoon Sky down to the Deep Aquifer." });
      if (entries.length === 0) entries.push({ t: "No Discoveries Logged Yet", d: "Inspect doors, notice boards, clay vessels, and ancient stone tablets to record clues." });
    } else if (this.currentJournalTab === 'symbols') {
      entries.push({ t: `1. Cloud-Catcher — ${p.symbols.symbol_01 ? 'Collected' : 'Undiscovered'}`, d: p.symbols.symbol_01 ? window.TFT.t('symbols.cloud_catcher.desc') : 'Hidden above the rooftops of Banyan Square.' });
      entries.push({ t: `2. Aravalli Spring — ${p.symbols.symbol_02 ? 'Collected' : 'Undiscovered'}`, d: p.symbols.symbol_02 ? window.TFT.t('symbols.aravalli_spring.desc') : 'Sealed inside the Old Spice & Loom Bazaar.' });
      entries.push({ t: `3. Seven Steps — ${p.symbols.symbol_03 ? 'Collected' : 'Undiscovered'}`, d: p.symbols.symbol_03 ? window.TFT.t('symbols.seven_steps.desc') : 'Guarded by the ruined Temple stone mechanism.' });
    } else if (this.currentJournalTab === 'objectives') {
      const curKey = this.engine.getCurrentObjectiveKey();
      entries.push({ t: "Current Objective", d: window.TFT.t(`objectives.${curKey}`) });
      if (p.puzzles.cloud_catcher) entries.push({ t: "✓ Cloud-Catcher Channels Restored", d: "Rainwater channels above Banyan Square flow again." });
      if (p.puzzles.aravalli_spring) entries.push({ t: "✓ Aravalli Spring Unsealed", d: "Bazaar water conduit is active." });
      if (p.puzzles.seven_steps) entries.push({ t: "✓ Seven Steps Aligned", d: "Temple mechanism activated." });
    } else if (this.currentJournalTab === 'notes') {
      entries.push({ t: "Field Note: Architecture & Water", d: "Every house roof, bazaar trough, and temple terrace in Aranyagarh was engineered to channel scarce desert rainfall into the Great Baori." });
    } else if (this.currentJournalTab === 'quests') {
      const quests = window.TFT.CampaignRegistry?.SIDE_QUESTS || [];
      quests.forEach(q => {
        const st = p.quests[q.id] || 'unstarted';
        const tag = st === 'completed' ? '✓ COMPLETED' : (st === 'active' ? '• ACTIVE' : 'Unstarted');
        entries.push({ t: `${q.title} [${tag}]`, d: `${q.desc} — Reward: +${q.rewardEssence} Essence & Ancient Relic.` });
      });
      const relics = window.TFT.CampaignRegistry?.RELICS || [];
      relics.forEach(r => {
        const owned = (p.relics || []).includes(r.id);
        entries.push({ t: `Relic: ${r.name} [${owned ? 'Owned' : 'Undiscovered'}]`, d: r.desc });
      });
    }

    entries.forEach(item => {
      const div = document.createElement('div');
      div.className = 'journal-entry';
      div.innerHTML = `<h4>${item.t}</h4><p>${item.d}</p>`;
      body.appendChild(div);
    });
  }

  renderSkills() {
    const p = this.engine.progress;
    const reg = window.TFT.CampaignRegistry;
    document.getElementById('skills-essence-count').textContent = p.essence || 0;

    const forgeRow = document.getElementById('skills-forge-row');
    forgeRow.innerHTML = '';
    const weapons = [
      { key: 'swordTier', label: 'Talwar Blade Forge', cur: p.swordTier || 1, cost: 45 * (p.swordTier || 1), bonus: '+25% Sword Combo & Heavy Dmg' },
      { key: 'bowTier',   label: 'Recursive Bow Forge', cur: p.bowTier || 1,   cost: 45 * (p.bowTier || 1),   bonus: '+25% Bow & Arrow Dmg' }
    ];
    weapons.forEach(w => {
      const card = document.createElement('div');
      card.className = 'forge-card';
      const maxed = w.cur >= 3;
      card.innerHTML = `<h4>${w.label} (Tier ${w.cur}/3)</h4><p>${w.bonus}</p>`;
      const btn = document.createElement('button');
      btn.className = 'tft-btn small';
      btn.disabled = maxed || (p.essence || 0) < w.cost;
      btn.textContent = maxed ? 'Max Tier' : `Upgrade (${w.cost} Essence)`;
      btn.onclick = () => {
        if (maxed || (p.essence || 0) < w.cost) return;
        p.essence -= w.cost;
        p[w.key] = w.cur + 1;
        this.engine.player.syncProgressionStats(p);
        this.engine.audio.playPuzzleSuccess();
        this.engine.saveSystem.saveProgress(p);
        this.renderSkills();
        this.updateHUD();
      };
      card.appendChild(btn);
      forgeRow.appendChild(card);
    });

    const grid = document.getElementById('skills-grid');
    grid.innerHTML = '';
    (reg?.SKILLS || []).forEach(sk => {
      const unlocked = (p.unlockedSkills || []).includes(sk.id);
      const card = document.createElement('div');
      card.className = 'skill-card' + (unlocked ? ' unlocked' : '');
      card.innerHTML = `<span class="skill-branch">${sk.branch}</span><h4>${sk.name}</h4><p>${sk.desc}</p>`;
      const btn = document.createElement('button');
      btn.className = unlocked ? 'tft-btn secondary small' : 'tft-btn small';
      btn.disabled = unlocked || (p.essence || 0) < sk.cost;
      btn.textContent = unlocked ? 'Unlocked' : `Unlock (${sk.cost} Essence)`;
      btn.onclick = () => {
        if (unlocked || (p.essence || 0) < sk.cost) return;
        p.essence -= sk.cost;
        p.unlockedSkills.push(sk.id);
        this.engine.player.syncProgressionStats(p);
        this.engine.audio.playSymbolCollect();
        this.engine.saveSystem.saveProgress(p);
        this.renderSkills();
        this.updateHUD();
      };
      card.appendChild(btn);
      grid.appendChild(card);
    });
  }

  _initAtlasPanZoom() {
    this.atlasZoom = 1;
    this.atlasPanX = 0;
    this.atlasPanY = 0;
    const vp = document.getElementById('atlas-viewport');
    const svg = document.getElementById('rajasthan-atlas-svg');
    const apply = () => {
      if (svg) svg.style.transform = `translate(${this.atlasPanX}px, ${this.atlasPanY}px) scale(${this.atlasZoom})`;
    };
    document.getElementById('map-zoom-in')?.addEventListener('click', () => {
      this.atlasZoom = Math.min(2.2, +(this.atlasZoom + 0.25).toFixed(2));
      apply();
    });
    document.getElementById('map-zoom-out')?.addEventListener('click', () => {
      this.atlasZoom = Math.max(0.8, +(this.atlasZoom - 0.25).toFixed(2));
      apply();
    });
    document.getElementById('map-zoom-reset')?.addEventListener('click', () => {
      this.atlasZoom = 1; this.atlasPanX = 0; this.atlasPanY = 0;
      apply();
    });
    if (vp) {
      let dragging = false, sx = 0, sy = 0, ox = 0, oy = 0;
      vp.addEventListener('pointerdown', (ev) => {
        if (ev.target.closest('.atlas-node')) return;
        dragging = true; sx = ev.clientX; sy = ev.clientY; ox = this.atlasPanX; oy = this.atlasPanY;
      });
      window.addEventListener('pointermove', (ev) => {
        if (!dragging) return;
        this.atlasPanX = Math.max(-280, Math.min(280, ox + (ev.clientX - sx)));
        this.atlasPanY = Math.max(-110, Math.min(110, oy + (ev.clientY - sy)));
        apply();
      });
      window.addEventListener('pointerup', () => { dragging = false; });
    }
  }

  _renderRajasthanAtlasSVG(activeActId) {
    const svg = document.getElementById('rajasthan-atlas-svg');
    if (!svg) return;
    const p = this.engine.progress;
    const unlockedActs = p.unlockedActs || ['act_1'];
    const regLevels = window.TFT.CampaignRegistry?.LEVELS || [];
    const pts = [
      // Act 1 (01-06)
      { x: 54, y: 158 }, { x: 102, y: 120 }, { x: 148, y: 162 }, { x: 194, y: 112 }, { x: 238, y: 170 }, { x: 282, y: 146 },
      // Act 2 (07-10)
      { x: 356, y: 152 }, { x: 408, y: 114 }, { x: 462, y: 164 }, { x: 516, y: 122 },
      // Act 3 (11-14)
      { x: 590, y: 148 }, { x: 642, y: 104 }, { x: 696, y: 158 }, { x: 748, y: 116 },
      // Act 4 (15-18)
      { x: 820, y: 168 }, { x: 868, y: 196 }, { x: 918, y: 164 }, { x: 966, y: 190 },
      // Act 5 (19-20)
      { x: 1030, y: 126 }, { x: 1078, y: 92 }
    ];

    let routeD = '';
    pts.forEach((pt, idx) => { routeD += (idx === 0 ? `M ${pt.x} ${pt.y}` : ` L ${pt.x} ${pt.y}`); });

    const bgRegions = `
      <defs>
        <linearGradient id="parchGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#3c2a1b"/><stop offset="28%" stop-color="#4e341e"/>
          <stop offset="52%" stop-color="#273a2b"/><stop offset="76%" stop-color="#1b3a46"/>
          <stop offset="100%" stop-color="#361c19"/>
        </linearGradient>
      </defs>
      <rect width="1120" height="280" fill="url(#parchGrad)" />
      <!-- Regional Geography Silhouettes: Aravalli Mountains, Dunes, Emerald Forest, Sunken Basin, Ashen Peaks -->
      <path d="M0 190 L55 110 L115 155 L185 88 L260 150 L315 185 L315 280 L0 280 Z" fill="rgba(218,168,104,0.16)" />
      <path d="M315 190 Q415 125 545 182 L545 280 L315 280 Z" fill="rgba(232,184,96,0.16)" />
      <path d="M545 195 Q645 92 780 185 L780 280 L545 280 Z" fill="rgba(104,196,120,0.15)" />
      <path d="M780 160 Q890 230 995 168 L995 280 L780 280 Z" fill="rgba(86,204,228,0.18)" />
      <path d="M995 170 L1045 64 L1095 115 L1120 75 L1120 280 L995 280 Z" fill="rgba(232,98,64,0.18)" />
      <!-- Underground Water Network Artery -->
      <path d="M 48 228 Q 340 248 640 226 T 1080 218" fill="none" stroke="rgba(116,224,247,0.38)" stroke-width="4" stroke-dasharray="9 7" />
      <!-- Act Labels -->
      <text x="165" y="26" fill="#ebd098" font-size="11" font-family="Cinzel, serif" text-anchor="middle">ACT 1 • ARANYAGARH</text>
      <text x="435" y="26" fill="#ebd098" font-size="11" font-family="Cinzel, serif" text-anchor="middle">ACT 2 • KINGDOM OF SAND</text>
      <text x="668" y="26" fill="#a7e8b2" font-size="11" font-family="Cinzel, serif" text-anchor="middle">ACT 3 • EMERALD RUINS</text>
      <text x="895" y="26" fill="#7be0f5" font-size="11" font-family="Cinzel, serif" text-anchor="middle">ACT 4 • SUNKEN CITY</text>
      <text x="1055" y="26" fill="#ff9e7d" font-size="11" font-family="Cinzel, serif" text-anchor="middle">ACT 5 • LAST GATE</text>
      <path d="${routeD}" fill="none" stroke="rgba(224,180,92,0.45)" stroke-width="2.5" stroke-dasharray="5 5" />
    `;

    let nodesSvg = '';
    regLevels.forEach((lvl, idx) => {
      const pt = pts[idx];
      if (!pt) return;
      const actUnlocked = unlockedActs.includes(lvl.act);
      const isCur = p.currentZone === lvl.id && (p.currentAct || 'act_1') === lvl.act;
      const visited = (p.visitedZones || []).includes(lvl.id);
      const fill = isCur ? '#ffe399' : (visited ? '#7eb77f' : (actUnlocked ? '#c49854' : '#4a3d33'));
      const stroke = lvl.act === activeActId ? '#ffffff' : '#2a1a10';
      const numTxt = String(lvl.num).padStart(2, '0');
      const bossTag = lvl.boss ? `<text x="${pt.x}" y="${pt.y - 16}" fill="#ffb86c" font-size="9" text-anchor="middle">⚔</text>` : '';
      nodesSvg += `
        <g class="atlas-node ${actUnlocked ? '' : 'locked'}" data-act="${lvl.act}" data-zone="${lvl.id}">
          ${bossTag}
          <circle cx="${pt.x}" cy="${pt.y}" r="${isCur ? 11 : 8.5}" fill="${fill}" stroke="${stroke}" stroke-width="${isCur ? 2.5 : 1.6}" />
          <text x="${pt.x}" y="${pt.y + 3.2}" fill="#1a1009" font-size="8.5" font-weight="700" text-anchor="middle">${numTxt}</text>
        </g>
      `;
    });

    svg.innerHTML = bgRegions + nodesSvg;
    svg.querySelectorAll('.atlas-node').forEach(gEl => {
      gEl.addEventListener('click', () => {
        const act = gEl.getAttribute('data-act');
        const zid = gEl.getAttribute('data-zone');
        if (act !== activeActId) this.renderWorldMap(act);
        const actLvl = window.TFT.RegionLevels ? window.TFT.RegionLevels.getActLevel(act) : this.engine.level;
        const zObj = (actLvl.ZONES || []).find(z => z.id === zid);
        if (zObj) this.engine.fastTravelToCheckpoint(zObj, act);
      });
    });
  }

  renderWorldMap(selectedActId = null) {
    const acts = window.TFT.CampaignRegistry?.ACTS || [{ id: 'act_1', title: 'Act 1 — Aranyagarh' }];
    const p = this.engine.progress;
    const activeActId = selectedActId || this.selectedMapAct || p.currentAct || 'act_1';
    this.selectedMapAct = activeActId;
    this._renderRajasthanAtlasSVG(activeActId);

    const tabsEl = document.getElementById('map-act-tabs');
    if (tabsEl) {
      tabsEl.innerHTML = '';
      acts.forEach(a => {
        const b = document.createElement('button');
        const actUnlocked = (p.unlockedActs || ['act_1']).includes(a.id);
        b.className = 'tab-btn' + (a.id === activeActId ? ' active' : '');
        b.textContent = actUnlocked ? `Act ${a.num}` : `🔒 Act ${a.num}`;
        b.onclick = () => this.renderWorldMap(a.id);
        tabsEl.appendChild(b);
      });
    }

    const noteEl = document.getElementById('map-region-note');
    const actObj = acts.find(a => a.id === activeActId) || acts[0];
    const actUnlocked = (p.unlockedActs || ['act_1']).includes(activeActId);
    if (noteEl) {
      if (activeActId === 'act_1') {
        noteEl.textContent = `${actObj.title} — Checkpoints active. Baori gate requires 3/3 Symbols; Act 2 opens after defeating The Forgotten Guardian.`;
      } else if (actUnlocked) {
        noteEl.textContent = `${actObj.title} — Region Unlocked! Travel to any unlocked checkpoint or enter the region start.`;
      } else {
        noteEl.textContent = `${actObj.title} — Defeat the previous region's final Guardian Boss to unseal the border portal.`;
      }
    }

    const strip = document.getElementById('world-map-strip');
    strip.innerHTML = '';

    const regLevels = (window.TFT.CampaignRegistry?.LEVELS || []).filter(l => l.act === activeActId);
    const actLevel = window.TFT.RegionLevels ? window.TFT.RegionLevels.getActLevel(activeActId) : this.engine.level;
    const zones = actLevel.ZONES || [];

    zones.forEach((z, idx) => {
      const visited = p.visitedZones.includes(z.id);
      const cpUnlocked = p.unlockedCheckpoints.includes(z.checkpointId) || (actUnlocked && idx === 0);
      const isCur = p.currentZone === z.id && (p.currentAct || 'act_1') === activeActId;
      const baoriLocked = activeActId === 'act_1' && (z.id === 'level_05' || z.id === 'level_06') && !(p.symbols.symbol_01 && p.symbols.symbol_02 && p.symbols.symbol_03);
      const meta = regLevels[idx];
      const bossNote = meta && meta.boss ? `Boss: ${meta.boss} • ` : '';

      const node = document.createElement('div');
      node.className = 'map-node' + (isCur ? ' current' : '') + (!actUnlocked || (!visited && !cpUnlocked) ? ' locked' : '');
      const statusTxt = isCur ? 'Current Location'
        : (!actUnlocked ? `${bossNote}Defeat previous Act Guardian to unlock`
        : (baoriLocked ? 'Sluice Sealed (Need 3/3 Symbols)'
        : (cpUnlocked ? `${bossNote}Checkpoint Ready` : `${bossNote}Unexplored`)));

      node.innerHTML = `<h4>${meta ? meta.title : window.TFT.t(`zones.${z.id}`)}</h4><p>${statusTxt}</p>`;

      if (actUnlocked && cpUnlocked && !isCur && !baoriLocked) {
        const btn = document.createElement('button');
        btn.className = 'tft-btn secondary small';
        btn.textContent = activeActId !== (p.currentAct || 'act_1') ? `Enter ${window.TFT.t(`zones.${z.id}`).split('—')[0].trim()}` : 'Travel to Checkpoint';
        btn.onclick = () => this.engine.fastTravelToCheckpoint(z, activeActId);
        node.appendChild(btn);
      }
      strip.appendChild(node);
    });
  }

  renderInventory() {
    const p = this.engine.progress;
    const reg = window.TFT.CampaignRegistry || {};
    const materials = reg.MATERIALS || [];
    const designs = reg.DESIGNS || [];

    p.craftedDesigns = p.craftedDesigns || [];
    p.activeDesigns = p.activeDesigns || [];

    const workshop = document.getElementById('design-workshop-grid');
    if (workshop) {
      workshop.innerHTML = '';
      designs.forEach(d => {
        const crafted = p.craftedDesigns.includes(d.id);
        const equipped = p.activeDesigns.includes(d.id);
        const hasAll = d.ingredients.every(ing => p.inventoryIds.includes(ing));
        const reqHtml = d.ingredients.map(ing => {
          const mat = materials.find(m => m.id === ing);
          const own = p.inventoryIds.includes(ing);
          return `<span class="req-pill ${own ? 'have' : ''}">${own ? '✓' : '•'} ${mat ? mat.name : ing}</span>`;
        }).join('');

        const card = document.createElement('div');
        card.className = 'design-card' + (equipped ? ' active-design' : '');
        card.innerHTML = `
          <div class="design-head">
            <img src="${d.img}" alt="${d.name}" />
            <div>
              <h4>${d.name}</h4>
              <div class="design-buff">${d.buffText}</div>
            </div>
          </div>
          <p style="margin:0;font-size:0.78rem;color:var(--parchment);line-height:1.35;">${d.howToUse}</p>
          <div class="design-reqs">${reqHtml}</div>
        `;
        const btn = document.createElement('button');
        btn.className = equipped ? 'tft-btn secondary small' : 'tft-btn small';
        if (!crafted) {
          btn.disabled = !hasAll;
          btn.textContent = hasAll ? `Draft & Equip Design (+${d.bonusEssence} Essence)` : 'Collect Materials to Draft';
          btn.onclick = () => {
            if (!hasAll) return;
            if (!p.craftedDesigns.includes(d.id)) p.craftedDesigns.push(d.id);
            if (!p.activeDesigns.includes(d.id)) p.activeDesigns.push(d.id);
            p.essence = (p.essence || 0) + d.bonusEssence;
            if (p.quests && p.quests.quest_meera_tapestry !== 'completed') {
              p.quests.quest_meera_tapestry = 'completed';
              p.essence += 95;
            }
            this.engine.player.syncProgressionStats(p);
            this.engine.audio.playSymbolCollect();
            this.engine.saveSystem.saveProgress(p);
            this.showToast(`Crafted & Activated: ${d.name}!`);
            this.renderInventory();
            this.updateHUD();
          };
        } else {
          btn.textContent = equipped ? '✓ Active Design (Click to Unequip)' : 'Activate Design';
          btn.onclick = () => {
            if (equipped) {
              p.activeDesigns = p.activeDesigns.filter(x => x !== d.id);
            } else {
              p.activeDesigns.push(d.id);
            }
            this.engine.player.syncProgressionStats(p);
            this.engine.audio.playUI('click');
            this.engine.saveSystem.saveProgress(p);
            this.renderInventory();
            this.updateHUD();
          };
        }
        card.appendChild(btn);
        workshop.appendChild(card);
      });
    }

    const grid = document.getElementById('inventory-grid');
    grid.innerHTML = '';
    materials.forEach(item => {
      if (!p.inventoryIds.includes(item.id)) return;
      const card = document.createElement('div');
      card.className = 'inv-item';
      card.innerHTML = `<img src="${item.img}" alt="${item.name}" /><div><h4>${item.name}</h4><p>${item.desc}</p><div class="inv-use-hint">How to Use: ${item.useHint}</div></div>`;
      grid.appendChild(card);
    });
  }

  renderCompletion() {
    const p = this.engine.progress;
    const eyebrow = document.getElementById('completion-eyebrow');
    const titleEl = document.getElementById('completion-title');
    const sumEl = document.getElementById('completion-summary-text');
    const voicesEl = document.getElementById('completion-voices');
    if (p.finalChoice === 'seal') {
      if (eyebrow) eyebrow.textContent = 'ENDING 2 OF 3 — SACRED SEAL';
      if (titleEl) titleEl.textContent = 'GUARDIAN OF THE DEEP SPRING';
      if (sumEl) sumEl.textContent = "Neera sealed the Last Gate sanctum beneath sacred silence, protecting the deep aquifer from the Ashen Order forever.";
      if (voicesEl) voicesEl.textContent = "Devraj guards Aranyagarh's surface cisterns while Meera weaves the Charter of Quiet Waters.";
    } else if (p.finalChoice === 'balance') {
      if (eyebrow) eyebrow.textContent = 'ENDING 3 OF 3 — HARMONY OF SKY AND STONE';
      if (titleEl) titleEl.textContent = 'A NEW BALANCE ACROSS FIVE REGIONS';
      if (voicesEl) voicesEl.textContent = "Devraj inscribes the Shared Covenant while Meera weaves your Artisan Designs into Aranyagarh's living guild banner.";
      if (sumEl) sumEl.textContent = "Neera unified surface monsoon harvesting with protected subterranean sanctuaries under village stewardship.";
    } else {
      if (eyebrow) eyebrow.textContent = 'ENDING 1 OF 3 — NETWORK RESTORED';
      if (titleEl) titleEl.textContent = 'THE LIVING WATERS OF RAJASTHAN';
      if (voicesEl) voicesEl.textContent = "Aranyagarh's stepwell mirrors sunrise once more—Devraj and Meera welcome Neera home as Keeper of the Living Trail.";
      if (sumEl) sumEl.textContent = "Neera awakened all five regional aqueducts from Aranyagarh to the Sunken City, restoring crystal spring water across the desert!";
    }
    const mins = Math.floor((p.playtimeSeconds || 0) / 60);
    const secs = Math.floor((p.playtimeSeconds || 0) % 60);
    const timeStr = `${mins}m ${String(secs).padStart(2, '0')}s`;
    const questDone = Object.values(p.quests || {}).filter(v => v === 'completed').length;
    const questTotal = Object.keys(p.quests || {}).length || 4;
    const designCount = (p.craftedDesigns || []).length;
    document.getElementById('completion-stats').textContent =
      `Water Symbols: 3/3 • Bosses: ${(p.defeatedBosses || []).length}/8 • Designs Crafted: ${designCount}/5 • Quests: ${questDone}/${questTotal} • Relics: ${(p.relics || []).length}/3 • Time: ${timeStr} • Full Campaign (20/20 Levels)`;
  }

  showToast(msg) {
    const el = document.getElementById('game-toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
  }
};
