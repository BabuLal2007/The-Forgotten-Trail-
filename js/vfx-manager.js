window.TFT = window.TFT || {};

window.TFT.VFXManager = class VFXManager {
  constructor() {
    this.MAX_POOL = 180;
    this.pool = [];
    for (let i = 0; i < this.MAX_POOL; i++) {
      this.pool.push({
        active: false,
        kind: 'dust', // dust | leaf | splash | glow
        x: 0, y: 0, vx: 0, vy: 0,
        size: 3, alpha: 0, maxLife: 1, life: 0, rot: 0, vRot: 0,
        color: '#f2dcad'
      });
    }
    this.poolCursor = 0;
    this.activeCount = 0;
    this.time = 0;

    // Preallocated ambient drifting motes
    this.ambientMotes = Array.from({ length: 48 }, () => ({
      x: Math.random() * 1400,
      y: Math.random() * 700,
      r: 1.1 + Math.random() * 2.0,
      vx: -9 - Math.random() * 14,
      vy: -2 + Math.random() * 4,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.2 + Math.random() * 0.42
    }));

    this.vfxQuality = 'full';     // full | reduced | minimal
    this.lightingQuality = 'high'; // low | medium | high
    this.reducedMotion = false;
    this.shakeAmount = 0;
    this.hitPauseTimer = 0;

    // Pooled Sprite-Atlas VFX slots (Combat 1x5 & Desert 2x2 sheets)
    this.SPRITE_POOL_MAX = 48;
    this.spritePool = Array.from({ length: this.SPRITE_POOL_MAX }, () => ({
      active: false, id: '', x: 0, y: 0, vx: 0, vy: 0,
      size: 72, flipX: false, rot: 0, elapsed: 0, fps: 14, frameCount: 5, cols: 5, rows: 1, alpha: 1
    }));

    // Pooled Floating Damage Numbers
    this.DMG_POOL_MAX = 24;
    this.dmgPool = Array.from({ length: this.DMG_POOL_MAX }, () => ({
      active: false, x: 0, y: 0, vy: -42, text: '', color: '#ffea9f', life: 0, maxLife: 0.72, scale: 1
    }));

    // Cached lighting gradients
    this.cachedVignette = null;
    this.cachedVignetteW = 0;
    this.cachedVignetteH = 0;
  }

  triggerHitPause(sec = 0.035) {
    if (this.reducedMotion) return;
    this.hitPauseTimer = Math.max(this.hitPauseTimer, Math.min(0.08, sec));
  }

  emitSpriteEffect(id, x, y, opts = {}) {
    if (this.vfxQuality === 'minimal' && !opts.critical) return;
    const slot = this.spritePool.find(s => !s.active);
    if (!slot) return;
    const isDesert = id.startsWith('dvfx_');
    slot.active = true;
    slot.id = id;
    slot.x = x;
    slot.y = y;
    slot.vx = opts.vx || 0;
    slot.vy = opts.vy || 0;
    slot.size = opts.size || (isDesert ? 86 : 82);
    slot.flipX = Boolean(opts.flipX);
    slot.rot = opts.rot || 0;
    slot.elapsed = 0;
    slot.cols = opts.cols || (isDesert ? 2 : 5);
    slot.rows = opts.rows || (isDesert ? 2 : 1);
    slot.frameCount = opts.frameCount || (slot.cols * slot.rows);
    slot.fps = opts.fps || (isDesert ? 10 : 16);
    slot.alpha = opts.alpha ?? 0.94;
  }

  emitDamageNumber(x, y, amount, isCrit = false, customColor = null) {
    const slot = this.dmgPool.find(d => !d.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x + (Math.random() - 0.5) * 14;
    slot.y = y;
    slot.vy = isCrit ? -58 : -44;
    slot.text = typeof amount === 'string' ? amount : `${amount}`;
    slot.color = customColor || (isCrit ? '#ffb852' : '#fff2cc');
    slot.life = 0.72;
    slot.maxLife = 0.72;
    slot.scale = isCrit ? 1.25 : 1.0;
  }

  applySettings(settings) {
    this.vfxQuality = settings.vfxQuality || 'full';
    this.lightingQuality = settings.lightingQuality || 'high';
    this.reducedMotion = Boolean(settings.reducedMotion);
    if (!settings.screenShake) this.shakeAmount = 0;
  }

  triggerShake(amount, settings) {
    if (settings && (!settings.screenShake || settings.reducedMotion)) return;
    this.shakeAmount = Math.max(this.shakeAmount, Math.min(8, amount));
  }

  _spawn(kind, x, y, vx, vy, size, maxLife, color) {
    if (this.vfxQuality === 'minimal' && kind === 'leaf') return;
    const cap = this.vfxQuality === 'minimal' ? 45 : (this.vfxQuality === 'reduced' ? 95 : this.MAX_POOL);
    if (this.activeCount >= cap) return;

    for (let k = 0; k < this.MAX_POOL; k++) {
      const idx = (this.poolCursor + k) % this.MAX_POOL;
      const p = this.pool[idx];
      if (!p.active) {
        this.poolCursor = (idx + 1) % this.MAX_POOL;
        p.active = true;
        p.kind = kind;
        p.x = x; p.y = y; p.vx = vx; p.vy = vy;
        p.size = size;
        p.life = maxLife; p.maxLife = maxLife;
        p.alpha = 0.85;
        p.rot = Math.random() * Math.PI * 2;
        p.vRot = (Math.random() - 0.5) * 4;
        p.color = color;
        this.activeCount++;
        return;
      }
    }
  }

  emitFootstepDust(x, y, facing, isRunning) {
    const count = isRunning ? 3 : 2;
    for (let i = 0; i < count; i++) {
      this._spawn(
        'dust',
        x + (Math.random() - 0.5) * 12,
        y - 2,
        -facing * (16 + Math.random() * 34),
        -10 - Math.random() * 18,
        2.5 + Math.random() * 2.5,
        0.45 + Math.random() * 0.25,
        'rgba(218, 186, 138, 0.7)'
      );
    }
  }

  emitLandingDust(x, y) {
    const count = this.vfxQuality === 'minimal' ? 3 : 6;
    for (let i = 0; i < count; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      this._spawn(
        'dust',
        x + (Math.random() - 0.5) * 18,
        y - 2,
        dir * (20 + Math.random() * 45),
        -14 - Math.random() * 24,
        3 + Math.random() * 3.5,
        0.55 + Math.random() * 0.2,
        'rgba(218, 186, 138, 0.78)'
      );
    }
  }

  emitSymbolBurst(x, y) {
    const count = this.vfxQuality === 'minimal' ? 8 : 18;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const sp = 35 + Math.random() * 75;
      this._spawn('glow', x, y, Math.cos(a) * sp, Math.sin(a) * sp, 3.5 + Math.random() * 2.5, 0.85, '#ffe7a3');
    }
  }

  emitStoneDust(x, y) {
    const count = this.vfxQuality === 'minimal' ? 4 : 10;
    for (let i = 0; i < count; i++) {
      this._spawn(
        'dust',
        x + (Math.random() - 0.5) * 32,
        y - Math.random() * 20,
        (Math.random() - 0.5) * 34,
        15 + Math.random() * 28,
        3 + Math.random() * 3,
        0.75,
        'rgba(196, 168, 128, 0.75)'
      );
    }
  }

  emitWaterSplash(x, y) {
    if (Math.random() > 0.35) return;
    this._spawn(
      'splash',
      x + (Math.random() - 0.5) * 14,
      y,
      (Math.random() - 0.5) * 24,
      -18 - Math.random() * 22,
      2.2 + Math.random() * 1.5,
      0.45,
      '#9be0ea'
    );
  }

  update(dt, viewW, viewH, camX, currentZone) {
    this.time += dt;
    if (this.shakeAmount > 0) this.shakeAmount = Math.max(0, this.shakeAmount - dt * 18);

    // Emit occasional leaf in Banyan Square
    if (currentZone === 'banyan_square' && this.vfxQuality !== 'minimal' && !this.reducedMotion && Math.random() < dt * 2.2) {
      this._spawn(
        'leaf',
        camX + Math.random() * viewW,
        160 + Math.random() * 120,
        -18 - Math.random() * 22,
        24 + Math.random() * 18,
        4.2,
        3.5,
        '#7e8c4c'
      );
    }

    // Update pool
    let count = 0;
    for (let i = 0; i < this.MAX_POOL; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'splash') p.vy += 120 * dt;
      if (p.kind === 'leaf') p.x += Math.sin(this.time * 3 + i) * 12 * dt;
      p.rot += p.vRot * dt;
      p.alpha = Math.max(0, p.life / p.maxLife);
      count++;
    }
    this.activeCount = count;

    // Update Sprite VFX & Damage Number Pools
    for (let i = 0; i < this.SPRITE_POOL_MAX; i++) {
      const sp = this.spritePool[i];
      if (!sp.active) continue;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.elapsed += dt;
      if (sp.elapsed * sp.fps >= sp.frameCount) sp.active = false;
    }
    for (let i = 0; i < this.DMG_POOL_MAX; i++) {
      const dm = this.dmgPool[i];
      if (!dm.active) continue;
      dm.y += dm.vy * dt;
      dm.vy *= 0.94;
      dm.life -= dt;
      if (dm.life <= 0) dm.active = false;
    }

    if (!this.reducedMotion) {
      const moteCap = this.vfxQuality === 'minimal' ? 14 : (this.vfxQuality === 'reduced' ? 28 : this.ambientMotes.length);
      for (let i = 0; i < moteCap; i++) {
        const m = this.ambientMotes[i];
        m.x += m.vx * dt;
        m.y += (m.vy + Math.sin(this.time * 1.3 + m.phase) * 4) * dt;
        if (m.x < -10) m.x = viewW + 10;
        if (m.y < -10) m.y = viewH + 10;
        if (m.y > viewH + 10) m.y = -10;
      }
    }
  }

  drawWorldParticles(ctx, camX, viewW, loader = null) {
    ctx.save();
    for (let i = 0; i < this.MAX_POOL; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      if (p.x < camX - 60 || p.x > camX + viewW + 60) continue;
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      if (p.kind === 'leaf') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Sliced Combat & Desert Atlas Sprite VFX frames
    if (loader) {
      for (let i = 0; i < this.SPRITE_POOL_MAX; i++) {
        const sp = this.spritePool[i];
        if (!sp.active) continue;
        if (sp.x < camX - 140 || sp.x > camX + viewW + 140) continue;
        const img = loader.get(sp.id);
        if (!img) continue;
        const fi = Math.min(sp.frameCount - 1, Math.floor(sp.elapsed * sp.fps));
        const col = fi % sp.cols;
        const row = Math.floor(fi / sp.cols);
        const fw = img.width / sp.cols;
        const fh = img.height / sp.rows;
        const drawW = sp.size;
        const drawH = (fh / Math.max(1, fw)) * sp.size;
        ctx.save();
        ctx.globalAlpha = sp.alpha;
        ctx.translate(sp.x, sp.y);
        if (sp.flipX) ctx.scale(-1, 1);
        if (sp.rot) ctx.rotate(sp.rot);
        ctx.drawImage(img, col * fw, row * fh, fw, fh, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }
    }

    // Floating Damage Numbers
    for (let i = 0; i < this.DMG_POOL_MAX; i++) {
      const dm = this.dmgPool[i];
      if (!dm.active) continue;
      if (dm.x < camX - 80 || dm.x > camX + viewW + 80) continue;
      const a = Math.max(0, dm.life / dm.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `700 ${Math.round(14 * dm.scale)}px Cinzel, serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(20, 11, 6, 0.92)';
      ctx.lineWidth = 3;
      ctx.strokeText(dm.text, dm.x, dm.y);
      ctx.fillStyle = dm.color;
      ctx.fillText(dm.text, dm.x, dm.y);
      ctx.restore();
    }
    ctx.restore();
  }

  drawFlowingWaterChannel(ctx, x0, y0, x1, y1, active) {
    if (!active) return;
    ctx.save();
    ctx.lineCap = 'round';
    // Base translucent stream
    ctx.strokeStyle = 'rgba(72, 166, 186, 0.72)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Animated highlights
    ctx.strokeStyle = 'rgba(202, 244, 250, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([14, 16]);
    ctx.lineDashOffset = -this.time * 68;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.restore();
  }

  drawAtmosphereOverlay(ctx, viewW, viewH, currentZone) {
    if (this.lightingQuality === 'low') return;

    // Restrained warm golden sunlight shafts
    if (this.lightingQuality === 'high' && currentZone !== 'great_baori') {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const bx = viewW * (0.3 + i * 0.25) + (this.reducedMotion ? 0 : Math.sin(this.time * 0.25 + i) * 14);
        ctx.fillStyle = 'rgba(255, 236, 188, 0.045)';
        ctx.beginPath();
        ctx.moveTo(bx + 110, 0);
        ctx.lineTo(bx + 210, 0);
        ctx.lineTo(bx - 120, viewH);
        ctx.lineTo(bx - 220, viewH);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating dust motes
    if (this.vfxQuality !== 'minimal') {
      const cap = this.vfxQuality === 'reduced' ? 24 : this.ambientMotes.length;
      ctx.save();
      ctx.fillStyle = '#ffedc2';
      for (let i = 0; i < cap; i++) {
        const m = this.ambientMotes[i];
        ctx.globalAlpha = m.alpha * (0.75 + Math.sin(this.time * 2.2 + m.phase) * 0.25);
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Cached radial vignette (never re-created per frame!)
    if (!this.cachedVignette || this.cachedVignetteW !== viewW || this.cachedVignetteH !== viewH) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(viewW));
      c.height = Math.max(1, Math.round(viewH));
      const cctx = c.getContext('2d');
      const vig = cctx.createRadialGradient(viewW * 0.5, viewH * 0.48, viewH * 0.42, viewW * 0.5, viewH * 0.5, Math.max(viewW, viewH) * 0.78);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(22, 13, 8, 0.34)');
      cctx.fillStyle = vig;
      cctx.fillRect(0, 0, c.width, c.height);
      this.cachedVignette = c;
      this.cachedVignetteW = viewW;
      this.cachedVignetteH = viewH;
    }
    ctx.drawImage(this.cachedVignette, 0, 0, viewW, viewH);

    // Cool subterranean shadow tint inside Great Baori
    if (currentZone === 'great_baori') {
      ctx.fillStyle = 'rgba(14, 24, 30, 0.14)';
      ctx.fillRect(0, 0, viewW, viewH);
    }
  }
};
