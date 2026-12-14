window.TFT = window.TFT || {};

window.TFT.Renderer = class Renderer {
  constructor(canvas, assetLoader, vfxManager) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.loader = assetLoader;
    this.vfx = vfxManager;
    this.visibleSpritesDrawn = 0;

    // Cached sky gradient, seamless ground & smooth cave transition canvases
    this.cachedSkyGrad = null;
    this.cachedSkyH = 0;
    this.seamlessGroundCanvas = null;
    this.caveFadeCanvas = null;
  }

  _getCaveFadeCanvas(groundY) {
    if (this.caveFadeCanvas) return this.caveFadeCanvas;
    const w = 520;
    const h = Math.max(1, groundY);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const gctx = c.getContext('2d');
    const vg = gctx.createLinearGradient(0, 0, 0, h);
    vg.addColorStop(0, 'rgba(20, 13, 9, 0.72)');
    vg.addColorStop(1, 'rgba(38, 25, 16, 0.36)');
    gctx.fillStyle = vg;
    gctx.fillRect(0, 0, w, h);
    gctx.globalCompositeOperation = 'destination-in';
    const mask = gctx.createLinearGradient(0, 0, w, 0);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(1, 'rgba(0,0,0,1)');
    gctx.fillStyle = mask;
    gctx.fillRect(0, 0, w, h);
    gctx.globalCompositeOperation = 'source-over';
    this.caveFadeCanvas = c;
    return c;
  }

  _getSeamlessGroundTile(gImg) {
    if (this.seamlessGroundCanvas) return this.seamlessGroundCanvas;
    const w = gImg.width;
    const h = gImg.height;
    const blend = Math.min(56, Math.floor(w * 0.14));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const gctx = c.getContext('2d');
    gctx.drawImage(gImg, 0, 0);
    // Feather the rightmost strip by blending the opposite edge horizontally so seams vanish
    const slice = document.createElement('canvas');
    slice.width = blend;
    slice.height = h;
    const sctx = slice.getContext('2d');
    sctx.drawImage(gImg, 0, 0, blend, h, 0, 0, blend, h);
    const grad = gctx.createLinearGradient(w - blend, 0, w, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,1)');
    for (let x = 0; x < blend; x++) {
      const a = x / blend;
      gctx.save();
      gctx.globalAlpha = a;
      gctx.drawImage(gImg, x, 0, 1, h, w - blend + x, 0, 1, h);
      gctx.restore();
    }
    this.seamlessGroundCanvas = c;
    return c;
  }

  _drawTiledMirrored(ctx, img, scrollX, drawW, drawH, y, viewW, alpha = 1) {
    if (!img || drawW <= 0) return;
    const startI = Math.floor(scrollX / drawW) - 1;
    const endI = Math.ceil((scrollX + viewW) / drawW) + 1;
    ctx.save();
    if (alpha < 1) ctx.globalAlpha = alpha;
    for (let i = startI; i <= endI; i++) {
      const dx = i * drawW - scrollX;
      const flip = (Math.abs(i) % 2) === 1;
      if (flip) {
        ctx.save();
        ctx.translate(dx + drawW, y);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, drawW + 1, drawH);
        ctx.restore();
      } else {
        ctx.drawImage(img, dx, y, drawW + 1, drawH);
      }
      this.visibleSpritesDrawn++;
    }
    ctx.restore();
  }

  render(state) {
    const {
      level,
      player,
      cameraX,
      viewW,
      viewH,
      progress,
      activeInteractable,
      settings,
      alpha
    } = state;

    const ctx = this.ctx;
    const scale = this.canvas.height / viewH;
    this.visibleSpritesDrawn = 0;

    ctx.save();
    ctx.scale(scale, scale);

    // Subtle camera shake if active & enabled
    if (this.vfx.shakeAmount > 0.1 && settings.screenShake && !settings.reducedMotion) {
      const sx = (Math.random() - 0.5) * this.vfx.shakeAmount;
      const sy = (Math.random() - 0.5) * this.vfx.shakeAmount;
      ctx.translate(sx, sy);
    }

    // LAYER 01 — DISTANT BACKGROUND (Sky + Regional Mountain Ranges)
    this._renderLayer1(ctx, viewW, viewH, cameraX, level);

    // LAYER 02 — FAR VILLAGE (Distant Houses, Rooftops, Temples in Act 1)
    this._renderLayer2(ctx, viewW, level.groundY, cameraX, settings.quality, level);

    // WORLD SPACE (Layers 3 & 4)
    ctx.save();
    ctx.translate(-cameraX, 0);

    // LAYER 03 — MAIN ENVIRONMENT (Havelis, Banyan, Bazaar, Temple, Baori)
    this._renderLayer3(ctx, level, cameraX, viewW, progress, settings.quality, player);

    // LAYER 04 — GAMEPLAY (Ground, Platforms, Water Channels, Props, Combat, Symbols, NPCs, Neera, Prompts)
    this._renderLayer4(ctx, state, level, player, cameraX, viewW, viewH, progress, activeInteractable, settings, alpha);

    // World-space particles + Combat/Desert VFX Atlas Strips + Damage Numbers
    this.vfx.drawWorldParticles(ctx, cameraX, viewW, this.loader);
    ctx.restore();

    // LAYER 05 — FOREGROUND OCCLUSION (Moves faster than gameplay layer)
    this._renderLayer5(ctx, level, cameraX, viewW, viewH, settings.quality);

    // Atmospheric sunlight shafts, dust motes, and vignette
    const zone = level.getZoneAt(player.x);
    this.vfx.drawAtmosphereOverlay(ctx, viewW, viewH, zone.id);

    // Special Finale Awakening Visualization (glowing water lotus ripples & celebratory lanterns when ending is chosen)
    if (progress && progress.finalChoice && !settings.reducedMotion) {
      const ft = this.vfx.time;
      ctx.save();
      const tint = progress.finalChoice === 'seal' ? 'rgba(130, 176, 255, 0.16)'
        : progress.finalChoice === 'balance' ? 'rgba(122, 232, 186, 0.18)'
        : 'rgba(116, 224, 247, 0.20)';
      const gr = ctx.createRadialGradient(viewW * 0.5, viewH * 0.45, 40, viewW * 0.5, viewH * 0.45, viewW * 0.65);
      gr.addColorStop(0, tint);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, viewW, viewH);
      for (let i = 0; i < 14; i++) {
        const lx = ((i * 173 + ft * (18 + (i % 4) * 6)) % (viewW + 80)) - 40;
        const ly = viewH - 60 - ((ft * 26 + i * 79) % (viewH * 0.72));
        const pulse = 0.45 + 0.45 * Math.sin(ft * 2.4 + i);
        ctx.fillStyle = progress.finalChoice === 'seal'
          ? `rgba(180, 215, 255, ${0.55 * pulse})`
          : `rgba(255, 224, 138, ${0.62 * pulse})`;
        ctx.beginPath();
        ctx.arc(lx, ly, 3 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  _drawImageCulled(ctx, img, dx, dy, dw, dh, camX, viewW, flipX = false) {
    if (dx + dw < camX - 180 || dx > camX + viewW + 180) return;
    this.visibleSpritesDrawn++;
    if (flipX) {
      ctx.save();
      ctx.translate(dx + dw / 2, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(img, -dw / 2, 0, dw, dh);
      ctx.restore();
    } else {
      ctx.drawImage(img, dx, dy, dw, dh);
    }
  }

  _renderLayer1(ctx, viewW, viewH, camX, level) {
    const actId = (level && (level.actId || level.id)) || 'act_1';
    if (!this.cachedSkyGrad || this.cachedSkyH !== viewH || this.cachedSkyAct !== actId) {
      const g = ctx.createLinearGradient(0, 0, 0, viewH);
      if (actId === 'act_2') {
        g.addColorStop(0, '#f2bb6b'); g.addColorStop(0.55, '#d98c45'); g.addColorStop(1, '#5d341c');
      } else if (actId === 'act_3') {
        g.addColorStop(0, '#a8cbb2'); g.addColorStop(0.55, '#6d9174'); g.addColorStop(1, '#263a2a');
      } else if (actId === 'act_4') {
        g.addColorStop(0, '#3a667a'); g.addColorStop(0.55, '#214554'); g.addColorStop(1, '#0e1f28');
      } else if (actId === 'act_5') {
        g.addColorStop(0, '#3f2e3a'); g.addColorStop(0.55, '#291c22'); g.addColorStop(1, '#120d10');
      } else {
        g.addColorStop(0, '#eec58a'); g.addColorStop(0.55, '#dfb074'); g.addColorStop(1, '#583b26');
      }
      this.cachedSkyGrad = g;
      this.cachedSkyH = viewH;
      this.cachedSkyAct = actId;
    }
    ctx.fillStyle = this.cachedSkyGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    const wideSky = this.loader.get((level && level.bgKey) || 'bg_sky_aravalli_wide') || this.loader.get('bg_sky_aravalli_detail');
    if (wideSky) {
      const drawH = actId === 'act_1' ? viewH * 0.90 : viewH * 0.96;
      const drawW = (wideSky.width / Math.max(1, wideSky.height)) * drawH;
      this._drawTiledMirrored(ctx, wideSky, camX * 0.08, drawW, drawH, 0, viewW, 1);
    }
  }

  _renderLayer2(ctx, viewW, groundY, camX, quality, level) {
    const actId = (level && (level.actId || level.id)) || 'act_1';
    if (actId !== 'act_1') return;
    const farImg = this.loader.get('bg_far_village_panoramic');
    if (!farImg) return;
    const drawH = quality === 'low' ? 230 : 255;
    const drawW = (farImg.width / Math.max(1, farImg.height)) * drawH;
    const y = groundY - drawH + 54;
    this._drawTiledMirrored(ctx, farImg, camX * 0.28, drawW, drawH, y, viewW, 0.88);
  }

  _renderLayer3(ctx, level, camX, viewW, progress, quality, player) {
    const zone = level.getZoneAt(player.x);
    const isAct1 = !level.actId || level.actId === 'act_1';
    // Subtle mid-distance street backdrop in Act 1 only
    const midStrip = isAct1 ? this.loader.get('env_main_panoramic') : null;
    if (midStrip && quality !== 'low') {
      const drawH = 225;
      const drawW = (midStrip.width / Math.max(1, midStrip.height)) * drawH;
      const startI = Math.max(0, Math.floor((camX * 0.65) / drawW) - 1);
      const endI = Math.ceil((camX * 0.65 + viewW) / drawW) + 1;
      ctx.save();
      ctx.globalAlpha = (zone && zone.id === 'level_06') ? 0.16 : 0.30;
      for (let i = startI; i <= endI; i++) {
        const worldX = i * drawW + camX * 0.35;
        ctx.drawImage(midStrip, worldX, level.groundY - drawH + 10, drawW + 1, drawH);
        this.visibleSpritesDrawn++;
      }
      ctx.restore();
    }

    // Subterranean Sandstone Stone Backing inside Baori Chasm (Act 1)
    if (isAct1 && camX + viewW > level.baoriChasmStart - 60 && camX < level.baoriChasmEnd + 60) {
      const bx = level.baoriChasmStart - 16;
      const bw = (level.baoriChasmEnd - level.baoriChasmStart) + 32;
      const bgGrad = ctx.createLinearGradient(0, level.groundY - 40, 0, level.viewHeight);
      bgGrad.addColorStop(0, '#4c3422');
      bgGrad.addColorStop(1, '#1d120b');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(bx, level.groundY - 12, bw, level.viewHeight - level.groundY + 40);
    }

    // Level 06 Underground Chamber Bilinear Cave Transition (Act 1 only)
    if (isAct1 && camX + viewW > 8840) {
      const fadeStart = 8840;
      const fadeEnd = 9360;
      const fadeCanvas = this._getCaveFadeCanvas(level.groundY);
      if (camX < fadeEnd && camX + viewW > fadeStart) {
        ctx.drawImage(fadeCanvas, fadeStart, 0);
      }
      if (camX + viewW > fadeEnd) {
        const solidX = Math.max(fadeEnd, camX - 20);
        const solidW = Math.min(level.width, camX + viewW + 20) - solidX;
        if (solidW > 0) {
          const caveGrad = ctx.createLinearGradient(0, 0, 0, level.groundY);
          caveGrad.addColorStop(0, 'rgba(20, 13, 9, 0.72)');
          caveGrad.addColorStop(1, 'rgba(38, 25, 16, 0.36)');
          ctx.fillStyle = caveGrad;
          ctx.fillRect(solidX, 0, solidW, level.groundY);
        }
      }
    }

    // Hero Architecture
    for (const arch of level.ARCHITECTURE) {
      const img = this.loader.get(arch.assetId);
      if (!img) continue;
      const drawH = arch.h;
      const drawW = (img.width / Math.max(1, img.height)) * drawH;
      const dx = arch.cx - drawW / 2;
      const dy = arch.y - drawH;
      this._drawImageCulled(ctx, img, dx, dy, drawW, drawH, camX, viewW, Boolean(arch.flipX));
    }

    // Dynamic Water Fill inside Great Baori Basin when unlocked / awakened (Act 1)
    if (isAct1 && (progress.flags.baoriUnlocked || progress.flags.baoriBasinAwakened) && camX + viewW > 8150 && camX < 8620) {
      const t = this.vfx.time;
      ctx.save();
      const bx = 8180;
      const by = level.groundY + 102;
      const bw = 320;
      const bh = 68;
      ctx.fillStyle = progress.flags.baoriBasinAwakened ? 'rgba(46, 158, 184, 0.84)' : 'rgba(42, 138, 160, 0.62)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = 'rgba(210, 246, 252, 0.88)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= bw; x += 12) {
        const wy = by + Math.sin(t * 2.6 + x * 0.06) * 2.2;
        if (x === 0) ctx.moveTo(bx + x, wy);
        else ctx.lineTo(bx + x, wy);
      }
      ctx.stroke();
      ctx.restore();
      this.vfx.emitWaterSplash(8340 + (Math.random() - 0.5) * 90, by + 2);
    }
  }

  _renderLayer4(ctx, state, level, player, camX, viewW, viewH, progress, activeInteractable, settings, alpha) {
    // 1. Continuous Ground Terrain Strip (seamless crossfaded tile, crisp Baori chasm cutout)
    const rawGImg = this.loader.get('env_ground_tile');
    const gImg = rawGImg ? this._getSeamlessGroundTile(rawGImg) : null;
    const gy = level.groundY;
    if (viewH > level.viewHeight) {
      ctx.fillStyle = '#382416';
      ctx.fillRect(camX - 20, gy + 80, viewW + 40, viewH - gy);
    }
    if (gImg) {
      const drawH = level.viewHeight - gy + 18;
      const drawW = (gImg.width / Math.max(1, gImg.height)) * drawH;
      const startTile = Math.max(0, Math.floor(camX / drawW) - 1);
      const endTile = Math.ceil((camX + viewW) / drawW) + 1;
      for (let i = startTile; i <= endTile; i++) {
        const tx = i * drawW;
        if (tx + drawW > level.baoriChasmStart && tx < level.baoriChasmEnd) {
          if (tx < level.baoriChasmStart) {
            const wLeft = level.baoriChasmStart - tx;
            const srcW = (wLeft / drawW) * gImg.width;
            ctx.drawImage(gImg, 0, 0, srcW, gImg.height, tx, gy - 10, wLeft, drawH);
          }
          if (tx + drawW > level.baoriChasmEnd) {
            const cutX = level.baoriChasmEnd - tx;
            const wRight = (tx + drawW) - level.baoriChasmEnd;
            const srcX = (cutX / drawW) * gImg.width;
            const srcW = (wRight / drawW) * gImg.width;
            ctx.drawImage(gImg, srcX, 0, srcW, gImg.height, level.baoriChasmEnd, gy - 10, wRight, drawH);
          }
          continue;
        }
        this._drawImageCulled(ctx, gImg, tx, gy - 10, drawW + 1, drawH, camX, viewW, false);
      }
    } else {
      ctx.fillStyle = '#5c432e';
      ctx.fillRect(camX, gy, viewW, level.viewHeight - gy);
    }

    // Biome atmospheric ground tinting
    if (level.groundTint) {
      ctx.fillStyle = level.groundTint;
      ctx.fillRect(camX, gy - 6, viewW, 32);
    } else {
      if (camX + viewW > 1800 && camX < 3600) {
        const sx = Math.max(1800, camX), sw = Math.min(3600, camX + viewW) - sx;
        if (sw > 0) { ctx.fillStyle = 'rgba(54, 92, 52, 0.14)'; ctx.fillRect(sx, gy - 4, sw, 26); }
      }
      if (camX + viewW > 5400 && camX < 7200) {
        const sx = Math.max(5400, camX), sw = Math.min(7200, camX + viewW) - sx;
        if (sw > 0) { ctx.fillStyle = 'rgba(130, 114, 92, 0.16)'; ctx.fillRect(sx, gy - 4, sw, 26); }
      }
    }

    // Moving Timber Bridges (Grounded span platforms only; no floating cliff-rock slabs over trees or temples!)
    if (level.MOVING_PLATFORMS) {
      for (const mp of level.MOVING_PLATFORMS) {
        if (mp.x + mp.w < camX - 60 || mp.x > camX + viewW + 60) continue;
        const beamImg = this.loader.get('prop_timber_beams') || this.loader.get('prop_cliff_ledge_stone');
        if (beamImg) {
          this._drawImageCulled(ctx, beamImg, mp.x - 6, mp.y - 4, mp.w + 12, 34, camX, viewW);
        } else {
          ctx.fillStyle = '#8b5e3c';
          ctx.fillRect(mp.x, mp.y, mp.w, mp.h);
        }
      }
    }

    // 4. Props (reflect dynamic door, lever, plate, breakable & Baori gate states)
    for (const p of level.PROPS) {
      let assetId = p.assetId;
      if (p.id === 'prop_west_door' && progress.flags.homeDoorInspected) assetId = 'prop_door_open';
      if (p.id === 'prop_temple_plate' && progress.puzzles.seven_steps) assetId = 'prop_pressure_plate_down';
      if (p.id === 'prop_temple_door' && progress.puzzles.seven_steps) assetId = 'prop_door_open';
      if (p.id === 'prop_baori_upper_lever' && progress.flags.baoriUpperValvePulled) assetId = 'prop_lever_down';
      if (p.id === 'prop_baori_gate' && progress.flags.baoriUnlocked) assetId = 'prop_door_open';
      if (p.id === 'prop_citadel_gate' && progress.flags.citadelUnlocked) assetId = 'prop_door_open';
      if (p.id === 'prop_act2_gate' && progress.flags.citadelUnlocked) assetId = 'prop_door_open';
      if (p.id === 'prop_act2_lever' && progress.flags.citadelUnlocked) assetId = 'prop_lever_down';
      if (p.id === 'prop_act5_seal_gate' && progress.flags.act5SealOpened) assetId = 'prop_door_open';

      const img = this.loader.get(assetId);
      if (!img) continue;
      const drawH = p.h;
      const drawW = (img.width / Math.max(1, img.height)) * drawH;
      this._drawImageCulled(ctx, img, p.cx - drawW / 2, p.y - drawH, drawW, drawH, camX, viewW, Boolean(p.flipX));
    }

    // Breakable Crates
    if (level.BREAKABLES) {
      for (const brk of level.BREAKABLES) {
        if (brk.broken) continue;
        const img = this.loader.get(brk.assetId);
        if (!img) continue;
        const drawH = brk.h;
        const drawW = (img.width / Math.max(1, img.height)) * drawH;
        this._drawImageCulled(ctx, img, brk.x - drawW / 2, brk.y - drawH, drawW, drawH, camX, viewW);
      }
    }

    // 5. Live Puzzle Water Channel Flows across Levels 02–05 (Act 1)
    if (!level.actId || level.actId === 'act_1') {
      this.vfx.drawFlowingWaterChannel(ctx, 3290, gy - 102, 3460, gy - 102, progress.puzzles.cloud_catcher);
      this.vfx.drawFlowingWaterChannel(ctx, 4545, gy - 102, 4725, gy - 102, progress.puzzles.aravalli_spring);
      this.vfx.drawFlowingWaterChannel(ctx, 6915, gy - 102, 7095, gy - 102, progress.puzzles.seven_steps);
      this.vfx.drawFlowingWaterChannel(ctx, 7990, gy - 4, 8220, gy + 106, progress.flags.baoriBasinAwakened);
    }

    // 5a. Act Transition Portals (Glowing doorway shimmer at Act exits)
    for (const inter of (level.INTERACTABLES || [])) {
      if (inter.kind !== 'portal' || inter.x < camX - 100 || inter.x > camX + viewW + 100) continue;
      const pulse = 0.55 + 0.35 * Math.sin(this.vfx.time * 3.4);
      ctx.save();
      const grad = ctx.createRadialGradient(inter.x, inter.y - 78, 8, inter.x, inter.y - 78, 66);
      grad.addColorStop(0, `rgba(116, 224, 247, ${0.42 * pulse})`);
      grad.addColorStop(0.6, `rgba(224, 180, 92, ${0.22 * pulse})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(inter.x, inter.y - 78, 46, 74, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. NPCs (Elder Devraj & Meera)
    const t = this.vfx.time;
    for (const npc of level.NPCS) {
      if (npc.x < camX - 120 || npc.x > camX + viewW + 120) continue;
      const img = this.loader.get(npc.assetId);
      if (!img) continue;
      const drawH = npc.h;
      const drawW = (img.width / Math.max(1, img.height)) * drawH;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(32, 20, 12, 0.35)';
      ctx.beginPath();
      ctx.ellipse(npc.x, npc.y + 2, 22, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      const breath = settings.reducedMotion ? 1 : (1 + Math.sin(t * 2.0 + npc.x) * 0.012);
      ctx.save();
      ctx.translate(npc.x, npc.y + 2);
      ctx.scale(1, breath);
      ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
      ctx.restore();
      this.visibleSpritesDrawn++;
    }

    // 5b. Sandstone Grapple Anchor Rings
    if (level.GRAPPLE_POINTS) {
      for (const gp of level.GRAPPLE_POINTS) {
        if (gp.x < camX - 60 || gp.x > camX + viewW + 60) continue;
        const near = Math.hypot(gp.x - player.x, gp.y - (player.y - 60)) <= 260;
        ctx.save();
        ctx.strokeStyle = near ? '#ffe08a' : 'rgba(212, 176, 126, 0.55)';
        ctx.lineWidth = near ? 3 : 2;
        ctx.beginPath();
        ctx.arc(gp.x, gp.y, 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = near ? 'rgba(255, 224, 138, 0.35)' : 'rgba(92, 67, 46, 0.6)';
        ctx.fill();
        if (near) {
          ctx.font = '600 11px Inter, sans-serif';
          ctx.fillStyle = '#fbf2dd';
          ctx.textAlign = 'center';
          ctx.fillText('[Q] Grapple', gp.x, gp.y - 18);
        }
        ctx.restore();
      }
    }

    // 6. Three Canonical Water Symbols (only visible once their puzzle unlocks them and before collected!)
    for (const sym of level.SYMBOLS) {
      const symFlag = progress.symbols[sym.id];
      const unlocked = progress.puzzles[sym.puzzleId];
      if (symFlag || !unlocked) continue;
      if (sym.x < camX - 100 || sym.x > camX + viewW + 100) continue;

      const bob = settings.reducedMotion ? 0 : Math.sin(t * 3.0) * 6;
      const sy = sym.y + bob;

      // Subtle warm glow
      ctx.save();
      ctx.fillStyle = 'rgba(244, 208, 120, 0.28)';
      ctx.beginPath();
      ctx.arc(sym.x, sy, 28, 0, Math.PI * 2);
      ctx.fill();

      const img = this.loader.get(sym.assetId);
      if (img) {
        ctx.drawImage(img, sym.x - 24, sy - 24, 48, 48);
        this.visibleSpritesDrawn++;
      }
      ctx.restore();
    }

    // 6b. Combat Enemies & 3-Phase Forgotten Guardian Boss
    if (state.combat) {
      this._renderCombatEntities(ctx, state.combat, camX, viewW, t, settings);
    }

    // 7. Player — Neera (Interpolated position + dodge trail + multi-frame sprite sheet + foot anchor)
    const px = player.prevX + (player.x - player.prevX) * alpha;
    const py = player.prevY + (player.y - player.prevY) * alpha;

    const groundDist = Math.max(0, level.getGroundYAt(px) - py);
    const shadowScale = Math.max(0.42, 1 - groundDist / 260);
    ctx.fillStyle = `rgba(28, 18, 11, ${0.38 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(px, level.getGroundYAt(px) + 2, 23 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Active Grapple Rope Line
    if (player.grappleTimer > 0 && player.grappleTarget) {
      ctx.save();
      ctx.strokeStyle = '#d4b07e';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px + player.facing * 10, py - 68);
      ctx.lineTo(player.grappleTarget.x, player.grappleTarget.y);
      ctx.stroke();
      ctx.restore();
    }

    const spriteData = player.anim.getCurrentSprite();
    if (spriteData && spriteData.img) {
      const img = spriteData.img;
      const drawH = spriteData.targetH;
      const drawW = (img.width / Math.max(1, img.height)) * drawH;
      ctx.save();
      if (player.dodgeTimer > 0) ctx.globalAlpha = 0.65;
      else if (player.invulnTimer > 0 && Math.floor(t * 16) % 2 === 0) ctx.globalAlpha = 0.55;
      ctx.translate(px, py + 2);
      ctx.scale(player.facing, 1);
      ctx.drawImage(img, -drawW * spriteData.anchorX, -drawH * spriteData.anchorY, drawW, drawH);
      ctx.restore();
      this.visibleSpritesDrawn++;
    }

    // Sword Guard & Timed Parry Ward Indicator (uses sword_idle guard pose; no external block sheet supplied)
    if (player.blocking) {
      ctx.save();
      const parry = player.parryWindowTimer > 0;
      ctx.strokeStyle = parry ? 'rgba(255, 234, 140, 0.92)' : 'rgba(212, 176, 126, 0.72)';
      ctx.lineWidth = parry ? 4 : 2.5;
      ctx.beginPath();
      const arcStart = player.facing > 0 ? -0.95 : Math.PI - 0.95;
      ctx.arc(px + player.facing * 12, py - 54, 42, arcStart, arcStart + 1.9);
      ctx.stroke();
      ctx.restore();
    }

    // 8. World-space Interaction Indicator + Object Field Note above target
    if (settings.interactionIndicators && activeInteractable) {
      const bob = settings.reducedMotion ? 0 : Math.sin(t * 4.2) * 3;
      let iy = activeInteractable.y - 74 + bob;
      if (Math.abs(activeInteractable.x - px) < 120 && iy > py - 126) {
        iy = py - 134 + bob;
      }
      ctx.save();
      ctx.font = '600 12px Inter, sans-serif';
      const label = `[E] ${activeInteractable.prompt}`;
      const tw = ctx.measureText(label).width + 20;
      const ix = Math.max(camX + tw / 2 + 12, Math.min(camX + viewW - tw / 2 - 12, activeInteractable.x));
      ctx.fillStyle = 'rgba(30, 19, 12, 0.92)';
      ctx.strokeStyle = '#e0b45c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(ix - tw / 2, iy - 13, tw, 26, 13);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbf2dd';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, ix, iy);

      if (activeInteractable.usageNote) {
        ctx.font = '500 10.5px Inter, sans-serif';
        const noteText = activeInteractable.usageNote.length > 64
          ? activeInteractable.usageNote.slice(0, 61) + '...'
          : activeInteractable.usageNote;
        const nw = ctx.measureText(noteText).width + 18;
        const nx = Math.max(camX + nw / 2 + 12, Math.min(camX + viewW - nw / 2 - 12, activeInteractable.x));
        ctx.fillStyle = 'rgba(20, 12, 7, 0.88)';
        ctx.strokeStyle = 'rgba(212, 176, 126, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(nx - nw / 2, iy + 18, nw, 20, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ebd4a4';
        ctx.fillText(noteText, nx, iy + 28);
      }
      ctx.restore();
    }
  }

  _renderCombatEntities(ctx, combat, camX, viewW, t, settings) {
    // 1. Enemies — Full Multi-Frame Hand-Painted Sprite Sheets (fallback relic monoliths if un-supplied)
    for (const en of combat.enemies) {
      if (en.x < camX - 150 || en.x > camX + viewW + 150) continue;
      if (en.state === 'dead' && en.anim && en.anim.finished && en.deathFade <= 0) continue;
      if (en.state === 'dead') {
        if (en.deathFade === undefined) en.deathFade = 1.6;
        en.deathFade = Math.max(0, en.deathFade - 0.016);
        if (en.deathFade <= 0 && (!en.anim || en.anim.finished)) continue;
      }

      if (en.state === 'burrowed') {
        const mound = this.loader.get('dvfx_sand_dune_erupt');
        ctx.save();
        ctx.fillStyle = 'rgba(20, 12, 8, 0.35)';
        ctx.beginPath();
        ctx.ellipse(en.x, en.y + 2, 28, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        if (mound) {
          ctx.drawImage(mound, mound.width * 0.5, mound.height * 0.5, mound.width * 0.5, mound.height * 0.5, en.x - 28, en.y - 26, 56, 30);
        }
        ctx.restore();
        continue;
      }

      ctx.fillStyle = 'rgba(20, 12, 8, 0.42)';
      ctx.beginPath();
      ctx.ellipse(en.x, en.y + 2, 26, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      const spr = en.anim ? en.anim.getCurrentSprite() : null;
      if (spr && spr.img) {
        const drawH = spr.targetH;
        const drawW = (spr.img.width / Math.max(1, spr.img.height)) * drawH;
        ctx.save();
        if (en.state === 'dead') ctx.globalAlpha = Math.min(1, en.deathFade ?? 0.8);
        if (en.hitFlash > 0) ctx.filter = 'brightness(2.0)';
        ctx.translate(en.x, en.y + 2);
        ctx.scale(en.dir >= 0 ? 1 : -1, 1);
        ctx.drawImage(spr.img, -drawW * spr.anchorX, -drawH * spr.anchorY, drawW, drawH);
        ctx.restore();
        this.visibleSpritesDrawn++;
      } else {
        const bodyImg = this.loader.get(en.kind === 'forest' ? 'prop_mossy_stones' : 'prop_ancient_tablet');
        const coreImg = this.loader.get(en.kind === 'shadow' ? 'prop_carved_symbol' : 'prop_collectible_symbol');
        const floatY = settings.reducedMotion ? 0 : Math.sin(t * 3.4 + en.homeX) * 4;
        ctx.save();
        ctx.translate(en.x, en.y - 36 + floatY);
        if (en.hitFlash > 0) ctx.filter = 'brightness(2)';
        if (bodyImg) {
          const bw = (bodyImg.width / Math.max(1, bodyImg.height)) * 68;
          ctx.drawImage(bodyImg, -bw / 2, -30, bw, 68);
        }
        if (coreImg) ctx.drawImage(coreImg, -16, -24, 32, 32);
        ctx.restore();
        this.visibleSpritesDrawn += 2;
      }

      if (en.state !== 'dead' && en.state === 'stagger') {
        ctx.save();
        ctx.strokeStyle = '#ffe588';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(en.x, en.y - 112, 18, 6, t * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (en.state !== 'dead' && en.burnTimer > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 118, 42, 0.55)';
        ctx.beginPath();
        ctx.arc(en.x, en.y - 52, 18 + Math.sin(t * 14) * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (en.state !== 'dead' && en.hp < en.maxHp) {
        ctx.fillStyle = 'rgba(20, 12, 8, 0.85)';
        ctx.fillRect(en.x - 24, en.y - 118, 48, 6);
        ctx.fillStyle = '#e06046';
        ctx.fillRect(en.x - 23, en.y - 117, Math.max(0, (en.hp / en.maxHp) * 46), 4);
      }
    }

    // 2. Bosses — Animated 6x8 Sprite Sheets for Supplied Bosses & Hand-Painted Relic Sanctums for Un-supplied Non-Desert Bosses
    const bossList = (combat.bosses && combat.bosses.length > 0) ? combat.bosses : (combat.boss ? [combat.boss] : []);
    for (const boss of bossList) {
      if (!boss || boss.state === 'defeated' || boss.x <= camX - 260 || boss.x >= camX + viewW + 260) continue;
      this._drawGuardianBoss(ctx, boss, t, settings);
      this.visibleSpritesDrawn += 3;
    }

    // 3. Projectiles & Shockwaves
    for (const pr of combat.projectiles) {
      if (pr.x < camX - 80 || pr.x > camX + viewW + 80) continue;
      ctx.save();
      if (pr.kind === 'shockwave' || pr.kind === 'wave') {
        ctx.fillStyle = pr.color || 'rgba(244, 168, 72, 0.78)';
        ctx.beginPath();
        ctx.ellipse(pr.x, pr.y - 8, 24, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        if (pr.color) {
          ctx.fillStyle = pr.color;
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, 18, 0, Math.PI * 2);
          ctx.fill();
        }
        const orbImg = this.loader.get('prop_carved_symbol');
        if (orbImg) ctx.drawImage(orbImg, pr.x - 16, pr.y - 16, 32, 32);
      }
      ctx.restore();
    }

    // 3b. Neera Hand-Painted Arrow Projectiles (Normal, Hydro-Pierce, Explosive, Fire, Rope)
    if (combat.playerArrows && combat.playerArrows.length > 0) {
      const arrowImg = this.loader.get('neera_arrow_projectile');
      for (const a of combat.playerArrows) {
        if (a.x < camX - 60 || a.x > camX + viewW + 60) continue;
        if (a.kind === 'rope') {
          ctx.save();
          ctx.strokeStyle = '#d4b07e';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(a.x - a.dir * 85, a.y);
          ctx.lineTo(a.x, a.y);
          ctx.stroke();
          ctx.restore();
        } else if (a.kind !== 'normal') {
          ctx.save();
          ctx.fillStyle = a.kind === 'hydro' ? 'rgba(98, 224, 248, 0.6)'
            : a.kind === 'fire' ? 'rgba(255, 110, 32, 0.72)'
            : 'rgba(255, 178, 62, 0.72)';
          ctx.beginPath();
          ctx.ellipse(a.x, a.y, 26, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (arrowImg) {
          ctx.save();
          ctx.translate(a.x, a.y);
          ctx.scale(a.dir >= 0 ? 1 : -1, 1);
          ctx.drawImage(arrowImg, -22, -6, 44, 12);
          ctx.restore();
          this.visibleSpritesDrawn++;
        }
      }
    }

    // 4. Water Pulse Special Ring Only
    for (const arc of combat.slashArcs) {
      if (!arc.special) continue;
      const a = Math.max(0, arc.life / arc.maxLife);
      ctx.save();
      ctx.strokeStyle = `rgba(116, 224, 247, ${a})`;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(arc.x, arc.y, arc.r * (1.25 - a * 0.4), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawGuardianBoss(ctx, boss, t, settings) {
    const style = boss.style || 'forgotten_guardian';
    const facing = boss.facing || -1;

    ctx.fillStyle = 'rgba(20, 12, 8, 0.50)';
    ctx.beginPath();
    ctx.ellipse(boss.x, boss.y + 3, 52, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // If boss uses an actual sliced 6x8 sprite sheet (Sand Wraith, Fallen Commander, Ashen Commander, Keeper of the Gate)
    const spr = boss.anim ? boss.anim.getCurrentSprite() : null;
    if (spr && spr.img) {
      const drawH = spr.targetH;
      const drawW = (spr.img.width / Math.max(1, spr.img.height)) * drawH;
      ctx.save();
      ctx.translate(boss.x, boss.y + 4);
      if (boss.state === 'windup') {
        ctx.strokeStyle = 'rgba(255, 118, 62, 0.88)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, -2, 64, 14, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.scale(facing >= 0 ? 1 : -1, 1);
      if (boss.hitFlash > 0) ctx.filter = 'brightness(1.9)';
      ctx.drawImage(spr.img, -drawW * spr.anchorX, -drawH * spr.anchorY, drawW, drawH);
      ctx.restore();
      return;
    }

    // Remaining Non-Desert Shrine Guardians (Forgotten Guardian, Root Guardian, Drowned King, Last Guardian):
    // Rendered strictly via supplied hand-painted stone/relic artwork + sliced VFX sprite rings (NO geometric rectangle robots!)
    const hover = settings.reducedMotion ? 0 : Math.sin(t * 2.2) * 4;
    const runeId = style === 'drowned_king' ? 'vfx_water_rune' : (style === 'last_guardian' ? 'vfx_gold_seal' : 'vfx_magic_rune');
    const runeImg = this.loader.get(runeId);
    const bodyAsset = style === 'drowned_king' ? 'prop_sluice_gate' : 'prop_ancient_tablet';
    const bodyImg = this.loader.get(bodyAsset);
    const wingImg = this.loader.get('prop_pillar_fragment');
    const crestImg = this.loader.get(style === 'root_guardian' ? 'prop_carved_symbol' : 'prop_water_symbol_hero');

    ctx.save();
    ctx.translate(boss.x, boss.y + hover);
    if (boss.hitFlash > 0) ctx.filter = 'brightness(1.9)';
    if (runeImg) {
      const fi = Math.floor(t * 10) % 5;
      const fw = runeImg.width / 5;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(runeImg, fi * fw, 0, fw, runeImg.height, -96, -186, 192, 165);
      ctx.globalAlpha = 1;
    }
    if (wingImg) {
      ctx.drawImage(wingImg, -88, -138, 62, 54);
      ctx.drawImage(wingImg, 26, -138, 62, 54);
    }
    if (bodyImg) {
      const bw = (bodyImg.width / Math.max(1, bodyImg.height)) * 168;
      ctx.drawImage(bodyImg, -bw / 2, -172, bw, 168);
    }
    if (crestImg) {
      ctx.drawImage(crestImg, -28, -136, 56, 56);
    }
    if (boss.state === 'windup') {
      ctx.strokeStyle = 'rgba(255, 118, 62, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -4, 68, 14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _renderLayer5(ctx, level, camX, viewW, viewH, quality) {
    if (quality === 'low') return;
    const fgOffset = camX * 1.22;

    // Grounded foreground parallax props (no floating archway across the top of the screen!)
    ctx.save();
    ctx.translate(-fgOffset, 0);
    for (const fg of level.FOREGROUND) {
      const img = this.loader.get(fg.assetId);
      if (!img) continue;
      const drawH = fg.h;
      const drawW = (img.width / Math.max(1, img.height)) * drawH;
      const dx = fg.wx - drawW / 2;
      if (dx + drawW < fgOffset - 80 || dx > fgOffset + viewW + 80) continue;
      const dy = fg.y - drawH;
      this._drawImageCulled(ctx, img, dx, dy, drawW, drawH, fgOffset, viewW, Boolean(fg.flipX));
    }
    ctx.restore();
  }
};
