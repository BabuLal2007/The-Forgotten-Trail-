window.TFT = window.TFT || {};

window.TFT.AudioManager = class AudioManager {
  constructor() {
    this.ctx = null;
    this.initialized = false;
    this.buses = {};
    this.reverbNode = null;
    this.reverbSend = null;
    this.noiseBuffer = null;
    this.windFilter = null;
    this.windGain = null;
    this.waterGain = null;
    this.dripTimer = 0;
    this.birdTimer = 3.2;
    this.musicTimer = 0;
    this.percTimer = 0;
    this.padTimer = 0;
    this.musicStep = 0;
    this.percStep = 0;
    this.currentMusicState = 'menu';
    this.currentZone = 'west_lane';
    this.droneOsc1 = null;
    this.droneOsc2 = null;
    this.droneOsc3 = null;
    this.droneGain = null;
    this.lastSoundTimes = new Map();
    this.settings = null;
    this.prevMelodyFreq = 293.66;

    // Multi-track soundtrack system (3 supplied MP3 themes + Web Audio mood crossfading)
    this.bgmTracks = {};
    this.bgmAudioEl = null;
    this.customBgmTrack = null;
    this.activeBgmMood = 'exploration';
    this.externalBgmReady = false;
    this.externalBgmPaused = false;
    this.externalBgmSourceName = null;
    this.combatLockTimer = 0;

    this.externalAudioSlots = {
      exploration: { path: 'assets/audio/bgm_exploration.mp3', label: 'Aranyagarh Exploration Groove (01:44)' },
      mysterious:  { path: 'assets/audio/bgm_mysterious.mp3',  label: 'Sacred Ruins Solo Bansuri (01:44)' },
      combat:      { path: 'assets/audio/bgm_combat.mp3',      label: 'Battle of the Ancient Network (06:34)' }
    };
  }

  applySettings(settings) {
    this.settings = settings;
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const muted = Boolean(settings.muted);
    const master = muted ? 0 : settings.masterVolume;
    const music = settings.musicVolume;
    const amb = settings.ambienceVolume;
    const sfx = settings.sfxVolume;

    this.buses.master.gain.setTargetAtTime(master, now, 0.08);
    this.buses.music.gain.setTargetAtTime(this.externalBgmPaused ? 0 : music, now, 0.12);
    this.buses.ambience.gain.setTargetAtTime(amb, now, 0.12);
    this.buses.character.gain.setTargetAtTime(sfx, now, 0.08);
    this.buses.dialogue.gain.setTargetAtTime(sfx * 0.85, now, 0.08);
    this.buses.interaction.gain.setTargetAtTime(sfx, now, 0.08);
    this.buses.puzzle.gain.setTargetAtTime(sfx, now, 0.08);
    this.buses.ui.gain.setTargetAtTime(sfx * 0.8, now, 0.08);
    this.buses.vfx.gain.setTargetAtTime(sfx * 0.9, now, 0.08);

    // Also sync direct-volume fallback tracks when mediaElementSource isn't used (e.g. file:// without embedded data URL)
    const effectiveMusic = (muted || this.externalBgmPaused) ? 0 : Math.max(0, Math.min(1, master * music * 0.72));
    Object.keys(this.bgmTracks).forEach(mood => {
      const tr = this.bgmTracks[mood];
      if (!tr || !tr.el || tr.routedToBus) return;
      tr.el.volume = mood === this.activeBgmMood ? effectiveMusic : 0;
    });
    if (this.customBgmTrack && this.customBgmTrack.el && !this.customBgmTrack.routedToBus) {
      this.customBgmTrack.el.volume = effectiveMusic;
    }
  }

  init(settings) {
    if (settings) this.settings = settings;
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this._syncTrackPlaybackState();
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Master compressor for balanced cinematic headroom
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.01;
      comp.release.value = 0.22;
      comp.connect(this.ctx.destination);

      const master = this.ctx.createGain();
      master.connect(comp);
      this.buses.master = master;

      const names = ['music', 'ambience', 'character', 'dialogue', 'interaction', 'puzzle', 'ui', 'vfx'];
      for (const n of names) {
        const g = this.ctx.createGain();
        g.connect(master);
        this.buses[n] = g;
      }

      this._createNoiseBuffer();
      this._createSandstoneReverb();
      this._startAmbienceLoop();
      this._startAdaptiveDrone();

      this.initialized = true;
      if (this.settings) this.applySettings(this.settings);
      this._initAllExternalBgmTracks();
    } catch {
      this.initialized = false;
    }
  }

  _resolveAudioUrl(mood, slotPath) {
    const emb = window.__EMBEDDED_AUDIO__;
    if (emb && emb[mood]) return emb[mood];
    if (window.location.protocol === 'file:' && !slotPath.startsWith('data:') && !slotPath.startsWith('blob:')) {
      return null;
    }
    if (window.location.pathname && window.location.pathname.includes('/build/')) {
      return '../' + slotPath;
    }
    return slotPath;
  }

  _initAllExternalBgmTracks() {
    Object.keys(this.externalAudioSlots).forEach(mood => {
      const slot = this.externalAudioSlots[mood];
      const url = this._resolveAudioUrl(mood, slot.path);
      if (!url) return;
      this._attachExternalMoodTrack(mood, url, slot.label);
    });
  }

  _attachExternalMoodTrack(mood, url, label) {
    if (this.bgmTracks[mood]) return;
    try {
      const audio = new Audio();
      audio.src = url;
      audio.loop = true;
      audio.preload = mood === 'exploration' ? 'auto' : 'none';
      if (!url.startsWith('data:') && !url.startsWith('blob:')) audio.crossOrigin = 'anonymous';
      const gain = this.ctx ? this.ctx.createGain() : null;
      if (gain && this.buses.music) {
        gain.gain.value = 0;
        gain.connect(this.buses.music);
      }
      const tr = { el: audio, gain, ready: false, routedToBus: false, label, currentWeight: 0 };
      this.bgmTracks[mood] = tr;

      audio.addEventListener('canplaythrough', () => {
        if (tr.ready) return;
        tr.ready = true;
        this.externalBgmReady = true;
        if (this.ctx && gain && !tr.routedToBus) {
          try {
            const src = this.ctx.createMediaElementSource(audio);
            src.connect(gain);
            tr.routedToBus = true;
          } catch {
            tr.routedToBus = false;
          }
        }
        if (this.droneGain && this.ctx) {
          this.droneGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
        }
        this._syncTrackPlaybackState();
      }, { once: true });

      audio.addEventListener('error', () => {
        tr.ready = false;
      }, { once: true });
    } catch {
      // Keep procedural fallback if browser blocks media construction
    }
  }

  _moodForState(state, inCombat = false, bossActive = false) {
    if (bossActive || inCombat || ['level_06', 'level_10', 'level_12', 'level_14', 'level_17', 'level_19', 'level_20', 'baori_depths'].includes(state)) {
      return 'combat';
    }
    if (['cinematic', 'puzzle', 'level_04', 'level_05', 'level_15', 'level_16', 'level_18', 'temple_ruins', 'great_baori'].includes(state)) {
      return 'mysterious';
    }
    return 'exploration';
  }

  _syncTrackPlaybackState() {
    if (!this.initialized) return;
    const statusEl = document.getElementById('set-bgm-status');

    if (this.customBgmTrack && this.customBgmTrack.ready) {
      Object.values(this.bgmTracks).forEach(t => { if (t.el && !t.el.paused) t.el.pause(); });
      if (this.externalBgmPaused) {
        this.customBgmTrack.el.pause();
      } else {
        this.customBgmTrack.el.play().catch(() => {});
      }
      if (statusEl) statusEl.textContent = `Active Score: Custom Track (${this.customBgmTrack.label})`;
      return;
    }

    const active = this.bgmTracks[this.activeBgmMood];
    if (active && active.el && !active.ready && active.el.preload === 'none') {
      active.el.preload = 'auto';
      active.el.load();
    }
    if (active && active.ready && !this.externalBgmPaused && active.el.paused) {
      active.el.play().catch(() => {});
    }
    if (statusEl && active && active.ready) {
      this.externalBgmSourceName = active.label;
      statusEl.textContent = `Active Score: ${active.label}`;
    }
  }

  loadExternalMusicFile(file) {
    if (!file) return false;
    this.init(this.settings);
    const url = URL.createObjectURL(file);
    Object.values(this.bgmTracks).forEach(t => { if (t.el) t.el.pause(); });
    if (this.customBgmTrack && this.customBgmTrack.el) {
      this.customBgmTrack.el.pause();
      this.customBgmTrack.el.src = url;
      this.customBgmTrack.label = file.name;
    } else {
      const audio = new Audio(url);
      audio.loop = true;
      const gain = this.ctx ? this.ctx.createGain() : null;
      let routed = false;
      if (gain && this.buses.music) {
        gain.gain.value = 0.72;
        gain.connect(this.buses.music);
        try {
          const src = this.ctx.createMediaElementSource(audio);
          src.connect(gain);
          routed = true;
        } catch {}
      }
      this.customBgmTrack = { el: audio, gain, ready: true, routedToBus: routed, label: file.name };
    }
    this.externalBgmReady = true;
    this.externalBgmSourceName = file.name;
    this.externalBgmPaused = false;
    if (this.droneGain && this.ctx) this.droneGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
    this._syncTrackPlaybackState();
    return true;
  }

  toggleMusicPlayback() {
    this.externalBgmPaused = !this.externalBgmPaused;
    if (this.externalBgmPaused) {
      Object.values(this.bgmTracks).forEach(t => { if (t.el && !t.el.paused) t.el.pause(); });
      if (this.customBgmTrack && this.customBgmTrack.el) this.customBgmTrack.el.pause();
    } else {
      this._syncTrackPlaybackState();
    }
    if (this.buses.music && this.ctx) {
      const target = this.externalBgmPaused ? 0 : (this.settings ? this.settings.musicVolume : 0.65);
      this.buses.music.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
    }
    return !this.externalBgmPaused;
  }

  _createNoiseBuffer() {
    const sr = this.ctx.sampleRate;
    const len = sr * 3;
    const buf = this.ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.04 * w) / 1.04;
      ch[i] = last * 2.4;
    }
    this.noiseBuffer = buf;
  }

  _createSandstoneReverb() {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 1.65);
    const ir = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const decay = Math.pow(1 - i / len, 2.6);
        data[i] = (Math.random() * 2 - 1) * decay * 0.45;
      }
    }
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = ir;

    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 0.34;
    this.reverbNode.connect(this.reverbSend);
    this.reverbSend.connect(this.buses.music);
  }

  _startAmbienceLoop() {
    // Desert wind layer
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 320;
    this.windFilter.Q.value = 1.3;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.045;

    src.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.buses.ambience);
    src.start();

    // Subtle flowing water bed (scales up when water channels / Baori active)
    const wSrc = this.ctx.createBufferSource();
    wSrc.buffer = this.noiseBuffer;
    wSrc.loop = true;
    const wFilt = this.ctx.createBiquadFilter();
    wFilt.type = 'bandpass';
    wFilt.frequency.value = 920;
    wFilt.Q.value = 0.9;
    this.waterGain = this.ctx.createGain();
    this.waterGain.gain.value = 0.0;
    wSrc.connect(wFilt);
    wFilt.connect(this.waterGain);
    this.waterGain.connect(this.buses.ambience);
    wSrc.start();
  }

  _startAdaptiveDrone() {
    const now = this.ctx.currentTime;
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.025;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 460;

    // Rich tanpura-style fifth + octave harmonic blend (D3, A3, D4)
    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.setValueAtTime(146.83, now);

    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.setValueAtTime(220.0, now);

    this.droneOsc3 = this.ctx.createOscillator();
    this.droneOsc3.type = 'sine';
    this.droneOsc3.frequency.setValueAtTime(293.66, now);

    const g1 = this.ctx.createGain(); g1.gain.value = 0.35;
    const g2 = this.ctx.createGain(); g2.gain.value = 0.4;
    const g3 = this.ctx.createGain(); g3.gain.value = 0.25;

    this.droneOsc1.connect(g1); g1.connect(lp);
    this.droneOsc2.connect(g2); g2.connect(lp);
    this.droneOsc3.connect(g3); g3.connect(lp);
    lp.connect(this.droneGain);
    this.droneGain.connect(this.buses.music);
    if (this.reverbNode) this.droneGain.connect(this.reverbNode);

    this.droneOsc1.start();
    this.droneOsc2.start();
    this.droneOsc3.start();
  }

  setMusicState(state) {
    if (this.currentMusicState === state) return;
    this.currentMusicState = state;
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const targetDrone = ['great_baori', 'baori_depths', 'level_05', 'level_06', 'level_15', 'level_17', 'level_18', 'level_19', 'level_20'].includes(state) ? 0.034 : (state === 'puzzle' ? 0.026 : 0.02);
    if (!this.externalBgmReady) {
      this.droneGain.gain.setTargetAtTime(targetDrone, now, 0.9);
    }
    if (this.reverbSend) {
      const wet = ['temple_ruins', 'great_baori', 'baori_depths', 'level_04', 'level_05', 'level_06', 'level_14', 'level_15', 'level_16', 'level_17', 'level_18', 'level_19', 'level_20'].includes(state) ? 0.52 : 0.32;
      this.reverbSend.gain.setTargetAtTime(wet, now, 0.8);
    }
  }

  setZone(zoneId) {
    if (this.currentZone === zoneId) return;
    this.currentZone = zoneId;
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const freqMap = {
      level_01: 360, level_02: 430, level_03: 520, level_04: 260, level_05: 195, level_06: 160,
      level_07: 490, level_08: 550, level_09: 460, level_10: 380,
      level_11: 310, level_12: 340, level_13: 410, level_14: 350,
      level_15: 220, level_16: 210, level_17: 190, level_18: 175,
      level_19: 280, level_20: 155,
      west_lane: 310, banyan_square: 400, bazaar: 480, kiln_gardens: 360,
      aqueduct_pass: 520, temple_ruins: 260, great_baori: 195, baori_depths: 165
    };
    const gainMap = {
      level_01: 0.04, level_02: 0.045, level_03: 0.06, level_04: 0.05, level_05: 0.055, level_06: 0.048,
      level_07: 0.055, level_08: 0.062, level_09: 0.052, level_10: 0.048,
      level_11: 0.046, level_12: 0.05, level_13: 0.042, level_14: 0.04,
      level_15: 0.055, level_16: 0.052, level_17: 0.05, level_18: 0.056,
      level_19: 0.058, level_20: 0.062,
      west_lane: 0.042, banyan_square: 0.038, bazaar: 0.03, kiln_gardens: 0.045,
      aqueduct_pass: 0.062, temple_ruins: 0.052, great_baori: 0.055, baori_depths: 0.048
    };
    this.windFilter.frequency.setTargetAtTime(freqMap[zoneId] || 320, now, 0.9);
    this.windGain.gain.setTargetAtTime(gainMap[zoneId] || 0.045, now, 0.9);
  }

  update(dt, waterActiveCount = 0, inCombat = false, bossActive = false) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;

    // Smooth ambient water bed based on active channels & Baori depth
    const isBaori = ['level_05', 'level_06', 'level_15', 'level_16', 'level_17', 'level_18', 'great_baori', 'baori_depths'].includes(this.currentZone);
    const targetWater = isBaori ? (0.028 + waterActiveCount * 0.014) : (waterActiveCount * 0.012);
    this.waterGain.gain.setTargetAtTime(Math.min(0.08, targetWater), this.ctx.currentTime, 0.4);

    // Combat hysteresis so intense music stays steady across skirmishes
    if (inCombat || bossActive) this.combatLockTimer = 3.2;
    else this.combatLockTimer = Math.max(0, this.combatLockTimer - dt);

    const desiredMood = this._moodForState(this.currentMusicState, this.combatLockTimer > 0, bossActive);
    if (desiredMood !== this.activeBgmMood) {
      this.activeBgmMood = desiredMood;
      this._syncTrackPlaybackState();
    }

    // Smooth crossfade between the 3 external supplied soundtracks
    if (this.externalBgmReady && !this.externalBgmPaused && !(this.customBgmTrack && this.customBgmTrack.ready)) {
      const muted = this.settings && this.settings.muted;
      const master = muted ? 0 : (this.settings ? this.settings.masterVolume : 0.8);
      const musicVol = this.settings ? this.settings.musicVolume : 0.65;
      Object.keys(this.bgmTracks).forEach(mood => {
        const tr = this.bgmTracks[mood];
        if (!tr || !tr.el) return;
        const targetW = (mood === this.activeBgmMood && tr.ready) ? 1 : 0;
        tr.currentWeight += (targetW - tr.currentWeight) * Math.min(1, dt * 2.1);
        if (tr.routedToBus && tr.gain) {
          tr.gain.gain.setTargetAtTime(tr.currentWeight * 0.78, this.ctx.currentTime, 0.08);
        } else {
          tr.el.volume = Math.max(0, Math.min(1, tr.currentWeight * master * musicVol * 0.72));
        }
        if (tr.currentWeight > 0.02 && tr.ready && tr.el.paused) {
          tr.el.play().catch(() => {});
        } else if (tr.currentWeight <= 0.015 && !tr.el.paused && targetW === 0) {
          tr.el.pause();
        }
      });
    }

    // Expressive Bansuri / Sarangi melody phrases (fallback only when no external track is active)
    if (!this.externalBgmReady && !this.externalBgmPaused) {
      this.musicTimer -= dt;
      if (this.musicTimer <= 0) {
        this._playNextMusicNote();
        const tempoMap = {
          menu: 1.55, level_01: 1.05, level_02: 0.95, level_03: 1.05, level_04: 1.25, level_05: 1.35, level_06: 0.85,
          level_07: 1.0, level_08: 0.9, level_09: 0.95, level_10: 0.78,
          level_11: 0.95, level_12: 0.85, level_13: 1.05, level_14: 0.82,
          level_15: 1.25, level_16: 1.15, level_17: 0.95, level_18: 0.82,
          level_19: 0.78, level_20: 0.72, bazaar: 0.72, puzzle: 1.15, finale: 1.1
        };
        this.musicTimer = (tempoMap[this.currentMusicState] || 1.1) + Math.random() * 0.25;
      }

      // Warm string chord swell every ~5.5 seconds
      this.padTimer -= dt;
      if (this.padTimer <= 0) {
        this._playWarmPadChord();
        this.padTimer = 5.2;
      }

      // Gentle Tabla / Hand-drum groove in exploration & boss phases
      if (['west_lane', 'banyan_square', 'bazaar', 'kiln_gardens', 'level_01', 'level_02', 'level_03', 'level_06',
        'level_08', 'level_10', 'level_12', 'level_14', 'level_17', 'level_18', 'level_19', 'level_20'].includes(this.currentMusicState)) {
        this.percTimer -= dt;
        if (this.percTimer <= 0) {
          this._playTablaPulse(this.percStep % 8);
          this.percStep++;
          const fastPerc = ['bazaar', 'level_06', 'level_10', 'level_14', 'level_18', 'level_19', 'level_20'].includes(this.currentMusicState);
          this.percTimer = fastPerc ? 0.36 : 0.52;
        }
      }
    }

    // Birds in open village / forest
    if (['level_01', 'level_02', 'west_lane', 'banyan_square', 'kiln_gardens'].includes(this.currentZone)) {
      this.birdTimer -= dt;
      if (this.birdTimer <= 0) {
        this._playBirdChirp();
        this.birdTimer = 4.5 + Math.random() * 5.5;
      }
    }

    // Water drips in Temple / Baori / Sanctum / active water
    if (['level_04', 'level_05', 'level_06', 'great_baori', 'baori_depths', 'temple_ruins'].includes(this.currentZone) || waterActiveCount > 0) {
      this.dripTimer -= dt;
      if (this.dripTimer <= 0) {
        const deep = ['level_05', 'level_06', 'baori_depths'].includes(this.currentZone);
        this._playWaterDrip(deep ? 0.065 : 0.035);
        this.dripTimer = deep ? (1.1 + Math.random() * 1.8) : (2.2 + Math.random() * 2.6);
      }
    }
  }

  _playNextMusicNote() {
    // Raga Desh / Mand / Yaman / Bhairav scales
    const scales = {
      menu:          [293.66, 369.99, 440.0, 523.25, 493.88, 440.0, 329.63, 293.66],
      level_01:      [293.66, 329.63, 440.0, 369.99, 329.63, 293.66, 220.0, 293.66],
      level_02:      [369.99, 440.0, 493.88, 587.33, 493.88, 440.0, 369.99, 329.63],
      level_03:      [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 293.66],
      level_04:      [293.66, 311.13, 369.99, 440.0, 369.99, 311.13, 293.66],
      level_05:      [220.0, 261.63, 293.66, 329.63, 293.66, 220.0, 196.0],
      level_06:      [220.0, 293.66, 349.23, 329.63, 261.63, 220.0],
      level_07:      [293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0],
      level_08:      [293.66, 311.13, 392.0, 440.0, 493.88, 392.0, 311.13],
      level_09:      [261.63, 293.66, 349.23, 392.0, 349.23, 293.66],
      level_10:      [220.0, 277.18, 329.63, 440.0, 329.63, 277.18, 220.0],
      level_11:      [246.94, 293.66, 369.99, 440.0, 369.99, 293.66],
      level_12:      [220.0, 246.94, 311.13, 392.0, 311.13, 246.94],
      level_13:      [293.66, 369.99, 440.0, 523.25, 440.0, 369.99],
      level_14:      [293.66, 349.23, 440.0, 587.33, 523.25, 440.0],
      level_15:      [196.0, 246.94, 293.66, 329.63, 293.66, 246.94],
      level_16:      [220.0, 261.63, 329.63, 392.0, 329.63, 261.63],
      level_17:      [196.0, 233.08, 293.66, 349.23, 293.66, 233.08],
      level_18:      [196.0, 261.63, 311.13, 392.0, 349.23, 261.63],
      level_19:      [220.0, 233.08, 293.66, 349.23, 311.13, 220.0],
      level_20:      [220.0, 277.18, 349.23, 440.0, 523.25, 440.0, 293.66],
      west_lane:     [293.66, 329.63, 440.0, 369.99, 329.63, 293.66, 220.0, 293.66],
      banyan_square: [369.99, 440.0, 493.88, 587.33, 493.88, 440.0, 369.99, 329.63],
      bazaar:        [440.0, 493.88, 587.33, 523.25, 493.88, 440.0, 369.99, 440.0],
      kiln_gardens:  [329.63, 369.99, 440.0, 493.88, 440.0, 369.99, 293.66],
      aqueduct_pass: [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 293.66],
      temple_ruins:  [293.66, 311.13, 369.99, 440.0, 369.99, 311.13, 293.66],
      great_baori:   [220.0, 261.63, 293.66, 329.63, 293.66, 220.0, 196.0],
      baori_depths:  [220.0, 293.66, 349.23, 329.63, 261.63, 220.0],
      puzzle:        [293.66, 349.23, 440.0, 392.0, 349.23],
      finale:        [293.66, 369.99, 440.0, 587.33, 659.25, 739.99, 587.33]
    };
    const seq = scales[this.currentMusicState] || scales.level_01;
    const freq = seq[this.musicStep % seq.length];
    this.musicStep++;

    // Rest occasionally for natural phrasing
    if (this.musicStep % 7 === 0) return;

    const now = this.ctx.currentTime;
    const dur = 1.45;
    const osc = this.ctx.createOscillator();
    const oscSub = this.ctx.createOscillator();
    const vibrato = this.ctx.createOscillator();
    const vibGain = this.ctx.createGain();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    // Bansuri-like breathy flute + warm sarangi overtone with gentle portamento
    osc.type = 'sine';
    oscSub.type = 'triangle';
    osc.frequency.setValueAtTime(this.prevMelodyFreq, now);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.08);
    oscSub.frequency.setValueAtTime(this.prevMelodyFreq, now);
    oscSub.frequency.exponentialRampToValueAtTime(freq, now + 0.08);
    this.prevMelodyFreq = freq;

    vibrato.frequency.value = 5.2;
    vibGain.gain.value = freq * 0.008;
    vibrato.connect(vibGain);
    vibGain.connect(osc.frequency);
    vibGain.connect(oscSub.frequency);

    filt.type = 'lowpass';
    filt.frequency.value = 1450;

    const subG = this.ctx.createGain();
    subG.gain.value = 0.28;

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.042, now + 0.16);
    g.gain.setValueAtTime(0.036, now + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0005, now + dur);

    osc.connect(filt);
    oscSub.connect(subG); subG.connect(filt);
    filt.connect(g);
    g.connect(this.buses.music);
    if (this.reverbNode) g.connect(this.reverbNode);

    vibrato.start(now);
    osc.start(now);
    oscSub.start(now);
    vibrato.stop(now + dur + 0.05);
    osc.stop(now + dur + 0.05);
    oscSub.stop(now + dur + 0.05);
  }

  _playWarmPadChord() {
    const now = this.ctx.currentTime;
    const dur = 5.0;
    const notes = (this.currentMusicState === 'temple_ruins' || this.currentMusicState === 'great_baori' || this.currentMusicState === 'baori_depths')
      ? [146.83, 220.0, 261.63] // Dm
      : [146.83, 220.0, 369.99]; // Dmaj/open

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 620;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.022, now + 1.4);
    g.gain.exponentialRampToValueAtTime(0.0004, now + dur);

    lp.connect(g);
    g.connect(this.buses.music);
    if (this.reverbNode) g.connect(this.reverbNode);

    for (const f of notes) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, now);
      o.connect(lp);
      o.start(now);
      o.stop(now + dur + 0.05);
    }
  }

  _playTablaPulse(beat) {
    // 8-beat Kaharwa-inspired soft hand percussion (1: Bayan+Dayan, 3: Dayan, 5: Bayan, 7: Na)
    const now = this.ctx.currentTime;
    if (beat === 0 || beat === 4) {
      // Soft Bayan bass
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(beat === 0 ? 112 : 98, now);
      o.frequency.exponentialRampToValueAtTime(64, now + 0.16);
      g.gain.setValueAtTime(0.028, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);
      o.connect(g); g.connect(this.buses.music);
      o.start(now); o.stop(now + 0.2);
    }
    if (beat === 0 || beat === 2 || beat === 5 || beat === 6) {
      // Soft Dayan rim tap
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(beat === 2 ? 330 : 294, now);
      o.frequency.exponentialRampToValueAtTime(220, now + 0.06);
      g.gain.setValueAtTime(0.015, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.08);
      o.connect(g); g.connect(this.buses.music);
      o.start(now); o.stop(now + 0.09);
    }
  }

  _playBirdChirp() {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 1850 + Math.random() * 700;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.38, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(base * 0.92, now + 0.12);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.014, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.14);
    osc.connect(g);
    g.connect(this.buses.ambience);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  _playWaterDrip(vol = 0.04) {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const f = 680 + Math.random() * 320;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 1.65, now + 0.05);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.085);
    osc.connect(g);
    g.connect(this.buses.vfx);
    if (this.reverbNode) g.connect(this.reverbNode);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  _canPlay(key, minGapMs = 60) {
    const now = performance.now();
    const prev = this.lastSoundTimes.get(key) || 0;
    if (now - prev < minGapMs) return false;
    this.lastSoundTimes.set(key, now);
    return true;
  }

  playFootstep(surface = 'sandstone', isRunning = false) {
    if (!this.initialized || !this.ctx || !this.noiseBuffer || !this._canPlay('step', isRunning ? 130 : 200)) return;
    const now = this.ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    // 1. Surface heel impact (low body thump)
    const thump = this.ctx.createOscillator();
    const thumpG = this.ctx.createGain();
    const baseHz = ({ sandstone: 112, soil: 84, wood: 145, stone: 126, stairs: 136 }[surface] || 105) * jitter;
    thump.type = surface === 'wood' ? 'triangle' : 'sine';
    thump.frequency.setValueAtTime(baseHz * (isRunning ? 1.15 : 1.0), now);
    thump.frequency.exponentialRampToValueAtTime(36, now + 0.07);
    thumpG.gain.setValueAtTime(isRunning ? 0.11 : 0.068, now);
    thumpG.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    thump.connect(thumpG);
    thumpG.connect(this.buses.character);
    thump.start(now);
    thump.stop(now + 0.085);

    // 2. Crisp sandstone/dirt grit scuffle (bandpassed noise burst)
    const grit = this.ctx.createBufferSource();
    grit.buffer = this.noiseBuffer;
    const gritF = this.ctx.createBiquadFilter();
    gritF.type = 'bandpass';
    gritF.frequency.value = (surface === 'soil' ? 950 : 1850) * jitter;
    gritF.Q.value = 1.4;
    const gritG = this.ctx.createGain();
    gritG.gain.setValueAtTime(isRunning ? 0.085 : 0.048, now);
    gritG.gain.exponentialRampToValueAtTime(0.001, now + (isRunning ? 0.07 : 0.055));
    grit.connect(gritF);
    gritF.connect(gritG);
    gritG.connect(this.buses.character);
    grit.start(now, Math.random() * 1.5, 0.09);

    // 3. Subtle leather satchel / cloth swish when running
    if (isRunning) {
      const cloth = this.ctx.createBufferSource();
      cloth.buffer = this.noiseBuffer;
      const cf = this.ctx.createBiquadFilter();
      cf.type = 'highpass';
      cf.frequency.value = 2600;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.022, now);
      cg.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
      cloth.connect(cf); cf.connect(cg); cg.connect(this.buses.character);
      cloth.start(now, Math.random() * 1.2, 0.1);
    }
  }

  playLadderStep() {
    if (!this.initialized || !this.ctx || !this._canPlay('ladder', 180)) return;
    this.playFootstep('wood', false);
    this.playMaterialInteract('wood');
  }

  playJump() {
    if (!this.initialized || !this.ctx || !this.noiseBuffer || !this._canPlay('jump', 120)) return;
    const now = this.ctx.currentTime;

    // Push-off heel impulse
    const push = this.ctx.createOscillator();
    const pushG = this.ctx.createGain();
    push.type = 'sine';
    push.frequency.setValueAtTime(145, now);
    push.frequency.exponentialRampToValueAtTime(280, now + 0.11);
    pushG.gain.setValueAtTime(0.075, now);
    pushG.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    push.connect(pushG); pushG.connect(this.buses.character);
    push.start(now); push.stop(now + 0.14);

    // Cloth/dupatta whoosh
    const whoosh = this.ctx.createBufferSource();
    whoosh.buffer = this.noiseBuffer;
    const wf = this.ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.setValueAtTime(650, now);
    wf.frequency.exponentialRampToValueAtTime(1600, now + 0.14);
    const wg = this.ctx.createGain();
    wg.gain.setValueAtTime(0.055, now);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    whoosh.connect(wf); wf.connect(wg); wg.connect(this.buses.character);
    whoosh.start(now, Math.random(), 0.18);
  }

  playLand(surface = 'sandstone') {
    if (!this.initialized || !this.ctx || !this.noiseBuffer || !this._canPlay('land', 100)) return;
    const now = this.ctx.currentTime;

    // Two-layer heavy landing impact + grit scatter
    const thud = this.ctx.createOscillator();
    const thudG = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(surface === 'wood' ? 132 : 102, now);
    thud.frequency.exponentialRampToValueAtTime(28, now + 0.14);
    thudG.gain.setValueAtTime(0.14, now);
    thudG.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    thud.connect(thudG); thudG.connect(this.buses.character);
    thud.start(now); thud.stop(now + 0.17);

    const grit = this.ctx.createBufferSource();
    grit.buffer = this.noiseBuffer;
    const gf = this.ctx.createBiquadFilter();
    gf.type = 'bandpass';
    gf.frequency.value = surface === 'soil' ? 820 : 1500;
    const gg = this.ctx.createGain();
    gg.gain.setValueAtTime(0.095, now);
    gg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    grit.connect(gf); gf.connect(gg); gg.connect(this.buses.character);
    grit.start(now, Math.random(), 0.16);
  }

  playMaterialInteract(material = 'stone') {
    if (!this.initialized || !this.ctx || !this._canPlay('interact_' + material, 80)) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    if (material === 'pot') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.1);
      g.gain.setValueAtTime(0.075, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    } else if (material === 'wood') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(205, now);
      osc.frequency.linearRampToValueAtTime(140, now + 0.12);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    } else if (material === 'metal') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(710, now + 0.25);
      g.gain.setValueAtTime(0.07, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    } else if (material === 'water') {
      this._playWaterDrip(0.085);
      return;
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(124, now);
      osc.frequency.exponentialRampToValueAtTime(46, now + 0.22);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      if (this.noiseBuffer) {
        const scrape = this.ctx.createBufferSource();
        scrape.buffer = this.noiseBuffer;
        const sf = this.ctx.createBiquadFilter();
        sf.type = 'lowpass'; sf.frequency.value = 650;
        const sg = this.ctx.createGain();
        sg.gain.setValueAtTime(0.06, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        scrape.connect(sf); sf.connect(sg); sg.connect(this.buses.interaction);
        scrape.start(now, 0, 0.24);
      }
    }

    osc.connect(g);
    g.connect(this.buses.interaction);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  playDialogueCue(speaker = 'Neera') {
    if (!this.initialized || !this.ctx || !this._canPlay('dlg', 90)) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    let f = 440;
    if (speaker.includes('Devraj')) {
      f = 246.94;
      this.playMaterialInteract('wood');
    } else if (speaker.includes('Meera')) {
      f = 392.0;
    }
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now);
    g.gain.setValueAtTime(0.032, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
    osc.connect(g);
    g.connect(this.buses.dialogue);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playUI(kind = 'click') {
    if (!this.initialized || !this.ctx || !this._canPlay('ui_' + kind, 50)) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(kind === 'open' ? 523.25 : 415.3, now);
    g.gain.setValueAtTime(0.04, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.08);
    osc.connect(g);
    g.connect(this.buses.ui);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playPuzzleStep() {
    this.playMaterialInteract('stone');
  }

  playPuzzleFail() {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    [220, 175].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 500;
      osc.frequency.setValueAtTime(f, now + idx * 0.11);
      g.gain.setValueAtTime(0.055, now + idx * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.22);
      osc.connect(lp); lp.connect(g); g.connect(this.buses.puzzle);
      osc.start(now + idx * 0.11); osc.stop(now + idx * 0.11 + 0.24);
    });
  }

  playPuzzleSuccess() {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    [293.66, 369.99, 440.0, 587.33].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.085);
      g.gain.setValueAtTime(0.075, now + idx * 0.085);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.6);
      osc.connect(g); g.connect(this.buses.puzzle);
      if (this.reverbNode) g.connect(this.reverbNode);
      osc.start(now + idx * 0.085); osc.stop(now + idx * 0.085 + 0.65);
    });
  }

  playSymbolCollect() {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    [293.66, 369.99, 440.0, 493.88, 587.33, 739.99].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.08);
      g.gain.setValueAtTime(0.075, now + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.78);
      osc.connect(g); g.connect(this.buses.vfx);
      if (this.reverbNode) g.connect(this.reverbNode);
      osc.start(now + idx * 0.08); osc.stop(now + idx * 0.08 + 0.8);
    });
  }

  playSwordSlash() {
    if (!this.initialized || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1400, now);
    filt.frequency.exponentialRampToValueAtTime(420, now + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(filt); filt.connect(g); g.connect(this.buses.character);
    src.start(now, Math.random(), 0.2);

    const ring = this.ctx.createOscillator();
    const rg = this.ctx.createGain();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(860, now);
    ring.frequency.exponentialRampToValueAtTime(520, now + 0.12);
    rg.gain.setValueAtTime(0.04, now);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    ring.connect(rg); rg.connect(this.buses.character);
    ring.start(now); ring.stop(now + 0.14);
  }

  playDodge() {
    if (!this.initialized || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(700, now);
    filt.frequency.exponentialRampToValueAtTime(1800, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(filt); filt.connect(g); g.connect(this.buses.character);
    src.start(now, Math.random(), 0.18);
  }

  playCombatHit(heavy = false) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(heavy ? 180 : 240, now);
    o.frequency.exponentialRampToValueAtTime(42, now + (heavy ? 0.22 : 0.14));
    g.gain.setValueAtTime(heavy ? 0.15 : 0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.24 : 0.15));
    o.connect(g); g.connect(this.buses.vfx);
    o.start(now); o.stop(now + 0.26);
  }

  getMissingAudioReport() {
    return this.externalBgmReady ? [] : ['assets/audio/bgm_main.mp3 (external soundtrack not supplied; procedural soundtrack active)'];
  }
};
