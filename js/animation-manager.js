window.TFT = window.TFT || {};

window.TFT.AnimationManager = class AnimationManager {
  constructor(assetLoader) {
    this.loader = assetLoader;
    this.meta = window.TFT.ANIMATION_METADATA || { targetWorldHeight: 108, clips: {} };
    this.currentClip = 'idle';
    this.frameIndex = 0;
    this.elapsed = 0;
    this.finished = false;
    this.lastFootstepFrame = -1;
  }

  play(clipName, restart = false) {
    if (!this.meta.clips[clipName]) clipName = 'idle';
    if (this.currentClip === clipName && !restart) return;
    this.currentClip = clipName;
    this.frameIndex = 0;
    this.elapsed = 0;
    this.finished = false;
    this.lastFootstepFrame = -1;
  }

  update(dt, onFootstep, onComplete) {
    const clip = this.meta.clips[this.currentClip];
    if (!clip || !clip.frames || clip.frames.length === 0) return;
    if (clip.frames.length === 1) return;

    const frameDur = 1 / Math.max(1, clip.fps || 12);
    this.elapsed += dt;

    while (this.elapsed >= frameDur) {
      this.elapsed -= frameDur;
      if (this.frameIndex < clip.frames.length - 1) {
        this.frameIndex++;
      } else if (clip.loop) {
        this.frameIndex = 0;
        this.lastFootstepFrame = -1;
      } else {
        if (!this.finished) {
          this.finished = true;
          if (onComplete) onComplete(this.currentClip);
        }
      }

      if (onFootstep && clip.footstepFrames && clip.footstepFrames.includes(this.frameIndex + 1)) {
        if (this.lastFootstepFrame !== this.frameIndex) {
          this.lastFootstepFrame = this.frameIndex;
          onFootstep(this.currentClip === 'run');
        }
      }
    }
  }

  getCurrentSprite() {
    const clip = this.meta.clips[this.currentClip] || this.meta.clips.idle;
    if (!clip || !clip.frames || clip.frames.length === 0) return null;
    const f = clip.frames[Math.min(this.frameIndex, clip.frames.length - 1)];
    const img = this.loader.get(f.id) || this.loader.get('neera_idle');
    if (!img) return null;

    // Consistent world scale per frame from sheet-normalized metadata
    const targetH = f.worldH || this.meta.targetWorldHeight || 108;

    return {
      img,
      targetH,
      anchorX: f.anchorX ?? 0.5,
      anchorY: f.anchorY ?? 1.0
    };
  }
};
