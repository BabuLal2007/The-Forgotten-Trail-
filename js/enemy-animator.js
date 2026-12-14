window.TFT = window.TFT || {};

window.TFT.CombatBalance = {
  player: {
    swordLightDamage: 26,
    swordCombo2Mult: 1.25,
    swordCombo3Mult: 1.55,
    swordHeavyDamage: 52,
    waterPulseDamage: 58,
    swordLightReach: 94,
    swordHeavyReach: 118,
    waterPulseReach: 175,
    dodgeCooldown: 0.65,
    parryWindowBase: 0.25,
    parryWindowMastery: 0.36,
    hitPauseLight: 0.032,
    hitPauseHeavy: 0.058
  },
  arrows: {
    normal:    { speed: 860, mult: 1.0,  spCost: 0,  piercing: false, breaksShield: false, vfx: 'vfx_arrow_streak' },
    hydro:     { speed: 990, mult: 1.2,  spCost: 16, piercing: true,  breaksShield: false, vfx: 'vfx_pierce_arrow' },
    fire:      { speed: 890, mult: 1.45, spCost: 18, piercing: false, breaksShield: true,  burnDmg: 6, vfx: 'vfx_fire_arrow' },
    rope:      { speed: 940, mult: 0.85, spCost: 10, piercing: false, breaksShield: false, vfx: 'vfx_arrow_streak' },
    explosive: { speed: 840, mult: 1.75, spCost: 24, piercing: false, breaksShield: true,  aoeRadius: 110, vfx: 'vfx_explosive_blast' }
  },
  enemyAI: {
    activeCullDistance: 1200,
    detectRange: 340,
    loseAggroRange: 540,
    banditRetreatTime: 0.55,
    stalkerAmbushRange: 250,
    ritualistKeepDist: 175
  }
};

window.TFT.EnemyAnimator = class EnemyAnimator {
  constructor(assetLoader, roleId, targetH = 114) {
    this.loader = assetLoader;
    this.roleId = roleId;
    this.targetH = targetH;
    this.manifest = (window.TFT.ENEMY_MANIFEST && window.TFT.ENEMY_MANIFEST.enemies && window.TFT.ENEMY_MANIFEST.enemies[roleId]) || null;
    this.currentClip = 'idle';
    this.frameIndex = 0;
    this.elapsed = 0;
    this.finished = false;
    this.activeFired = false;
    this.onComplete = null;
  }

  hasClip(clipName) {
    return Boolean(this.manifest && this.manifest.clips && this.manifest.clips[clipName]);
  }

  play(clipName, restart = false, onComplete = null) {
    if (!this.manifest || !this.manifest.clips) return;
    let resolved = clipName;
    if (!this.manifest.clips[resolved]) {
      const fallbacks = {
        heavy_attack: 'attack', slam: 'heavy_attack', cast: 'attack',
        block: 'idle', dodge: 'run', alert: 'idle',
        burrow: 'walk', emerge: 'idle', run: 'walk', stagger: 'hit'
      };
      resolved = fallbacks[clipName] || 'idle';
      if (!this.manifest.clips[resolved]) resolved = 'idle';
    }
    if (this.currentClip === resolved && !restart) return;
    this.currentClip = resolved;
    this.frameIndex = 0;
    this.elapsed = 0;
    this.finished = false;
    this.activeFired = false;
    this.onComplete = onComplete;
  }

  update(dt, onActiveFrame) {
    if (!this.manifest || !this.manifest.clips) return;
    const clip = this.manifest.clips[this.currentClip];
    if (!clip || !clip.frames || clip.frames.length === 0) return;
    if (this.finished && !clip.loop) return;

    const frameDur = 1 / Math.max(1, clip.fps || 10);
    this.elapsed += dt;

    while (this.elapsed >= frameDur) {
      this.elapsed -= frameDur;
      if (this.frameIndex < clip.frames.length - 1) {
        this.frameIndex++;
      } else if (clip.loop) {
        this.frameIndex = 0;
        this.activeFired = false;
      } else {
        this.finished = true;
        if (this.onComplete) {
          const cb = this.onComplete;
          this.onComplete = null;
          cb(this.currentClip);
        }
        break;
      }
      if (!this.activeFired && clip.activeFrames && clip.activeFrames.includes(this.frameIndex + 1)) {
        this.activeFired = true;
        if (onActiveFrame) onActiveFrame(this.currentClip, this.frameIndex);
      }
    }
  }

  getCurrentSprite() {
    if (!this.manifest || !this.manifest.clips) return null;
    const clip = this.manifest.clips[this.currentClip] || this.manifest.clips.idle;
    if (!clip || !clip.frames || clip.frames.length === 0) return null;
    const fr = clip.frames[Math.min(this.frameIndex, clip.frames.length - 1)];
    const img = this.loader ? this.loader.get(fr.id) : null;
    if (!img) return null;
    return {
      img,
      targetH: this.targetH,
      anchorX: fr.anchorX ?? 0.5,
      anchorY: fr.anchorY ?? 0.95
    };
  }
};
