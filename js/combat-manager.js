window.TFT = window.TFT || {};

window.TFT.CombatManager = class CombatManager {
  constructor(audio, vfx) {
    this.audio = audio;
    this.vfx = vfx;
    this.loader = null;
    this.enemies = [];
    this.playerArrows = [];
    this.projectiles = [];
    this.slashArcs = [];
    this.bosses = [];
    this.boss = null;
    this.bossActive = false;
    this.bossDefeated = false;
  }

  _getRoleForEnemy(e) {
    if (e.spriteRole) return e.spriteRole;
    if (e.archetype === 'shield') return 'shield_bandit';
    if (e.archetype === 'ranger') return 'ashen_ritualist';
    if (e.archetype === 'dasher') return 'ashen_scout';
    if (e.archetype === 'heavy') return 'desert_brute';
    if (e.archetype === 'stalker') return 'sand_stalker';
    return 'desert_bandit';
  }

  _getHeightForRole(role) {
    if (role === 'sand_wraith') return 178;
    if (role === 'desert_brute' || role === 'fortress_captain') return 134;
    if (role === 'ashen_ritualist') return 118;
    if (role === 'sand_stalker') return 104;
    return 112;
  }

  initFromLevel(level, loader = null) {
    this.loader = loader || this.loader || (window.TFT.state && window.TFT.state.loader) || null;
    const AnimatorCls = window.TFT.EnemyAnimator;

    this.enemies = (level.ENEMIES || []).map(e => {
      const spriteRole = this._getRoleForEnemy(e);
      const startState = spriteRole === 'sand_stalker' ? 'burrowed' : 'patrol';
      const anim = AnimatorCls ? new AnimatorCls(this.loader, spriteRole, this._getHeightForRole(spriteRole)) : null;
      if (anim) anim.play(startState === 'burrowed' ? 'burrow' : 'walk', true);
      return Object.assign({
        hp: e.maxHp || 65,
        maxHp: e.maxHp || 65,
        vx: 0,
        dir: 1,
        spriteRole,
        anim,
        state: startState, // patrol | burrowed | emerge | chase | windup | recover | block | dodge | retreat | hit | stagger | dead
        stateTimer: 0,
        staggerTimer: 0,
        burnTimer: 0,
        burnTick: 0,
        deathTimer: 0,
        attackCooldown: 0,
        dodgeCooldown: 0,
        hitFlash: 0,
        archetype: e.archetype || 'skirmisher',
        essence: e.essence || 30
      }, e);
    });

    const defeatedList = (window.TFT.state && window.TFT.state.progress && window.TFT.state.progress.defeatedBosses) || [];
    const rawBosses = Array.isArray(level.BOSSES) ? level.BOSSES : (level.BOSS ? [level.BOSS] : []);
    this.bosses = rawBosses.map(raw => {
      const isDead = defeatedList.includes(raw.id);
      const bossSpriteMap = {
        sand_wraith: 'sand_wraith',
        fallen_commander: 'desert_brute',
        ashen_commander: 'fortress_captain',
        keeper_gate: 'fortress_captain'
      };
      const spriteRole = raw.spriteRole || bossSpriteMap[raw.style] || null;
      const anim = (AnimatorCls && spriteRole) ? new AnimatorCls(this.loader, spriteRole, raw.style === 'sand_wraith' ? 180 : 158) : null;
      if (anim) anim.play(isDead ? 'death' : 'idle', true);
      return Object.assign({
        hp: raw.maxHp || 300,
        maxHp: raw.maxHp || 300,
        phase: 1,
        state: isDead ? 'defeated' : 'dormant',
        stateTimer: 0,
        attackType: 'slam',
        hitFlash: 0,
        facing: -1,
        spriteRole,
        anim,
        style: raw.style || 'forgotten_guardian'
      }, raw, { hp: isDead ? 0 : (raw.maxHp || 300) });
    });

    this.boss = this.bosses.find(b => b.state !== 'defeated') || this.bosses[this.bosses.length - 1] || null;
    this.playerArrows = [];
    this.projectiles = [];
    this.slashArcs = [];
    this.bossActive = false;
    this.bossDefeated = !this.boss || this.boss.state === 'defeated';
  }

  spawnPlayerArrow(player) {
    const cfg = window.TFT.CombatBalance.arrows;
    const reqType = player.arrowType || 'normal';
    const def = cfg[reqType] || cfg.normal;
    let actualType = reqType;
    if (def.spCost > 0) {
      if (player.sp >= def.spCost) player.sp -= def.spCost;
      else actualType = 'normal';
    }
    const chosen = cfg[actualType] || cfg.normal;

    let sx = player.x + player.facing * 36;
    const gates = (window.TFT.state && window.TFT.state.level && window.TFT.state.level.gates) || [];
    for (const g of gates) {
      if (!g.unlocked && player.x <= g.x && sx > g.x - 16) sx = g.x - 18;
    }

    const baseDmg = Math.round(30 * (player.bowDamageMult || 1.0) * chosen.mult);
    this.vfx.emitSpriteEffect(chosen.vfx, sx, player.y - 68, { flipX: player.facing < 0, size: 70, fps: 18 });

    this.playerArrows.push({
      x: sx,
      y: player.y - 68,
      vx: player.facing * chosen.speed,
      vy: 0,
      dir: player.facing,
      kind: actualType,
      damage: baseDmg,
      piercing: Boolean(chosen.piercing),
      breaksShield: Boolean(chosen.breaksShield),
      aoeRadius: chosen.aoeRadius || 0,
      hitIds: new Set(),
      life: 1.5,
      hitDone: false
    });
  }

  onSwordHit(player, isHeavy = false, comboStep = 1) {
    this.onPlayerAttack(player, false, isHeavy, comboStep);
  }

  onPlayerAttack(player, isSpecial = false, isHeavy = false, comboStep = 1) {
    const bal = window.TFT.CombatBalance.player;
    const reach = isSpecial ? bal.waterPulseReach : (isHeavy ? bal.swordHeavyReach : bal.swordLightReach);
    const comboMult = comboStep === 3 ? bal.swordCombo3Mult : (comboStep === 2 ? bal.swordCombo2Mult : 1.0);
    const base = isSpecial ? bal.waterPulseDamage : (isHeavy ? bal.swordHeavyDamage : bal.swordLightDamage * comboMult);
    const dmg = Math.round(base * (player.swordDamageMult || 1.0));

    if (isSpecial) {
      this.slashArcs.push({
        x: player.x, y: player.y - 46, r: 140, dir: player.facing, life: 0.24, maxLife: 0.24, special: true
      });
      this.vfx.emitSpriteEffect('vfx_water_rune', player.x, player.y - 48, { size: 145, fps: 14, critical: true });
    } else if (isHeavy) {
      this.vfx.triggerShake(5, window.TFT.state.settings);
    }

    let landed = false;
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.state === 'burrowed') continue;
      const dx = e.x - player.x;
      const dy = Math.abs(e.y - player.y);
      if (dy < 88 && (isSpecial ? Math.abs(dx) <= reach : (dx * player.facing >= -14 && Math.abs(dx) <= reach))) {
        this._damageEnemy(e, dmg, player.facing, isHeavy || isSpecial, isHeavy || isSpecial || e.state === 'stagger');
        landed = true;
      }
    }

    for (const c of (window.TFT.state.level.BREAKABLES || [])) {
      if (c.broken) continue;
      const dx = c.x - player.x;
      if (Math.abs(c.y - player.y) < 75 && (isSpecial ? Math.abs(dx) <= reach : (dx * player.facing >= -14 && Math.abs(dx) <= reach))) {
        this._breakCrate(c, player);
        landed = true;
      }
    }

    if (this.boss && this.bossActive && !this.bossDefeated) {
      const b = this.boss;
      const dx = b.x - player.x;
      const dy = Math.abs(b.y - player.y);
      if (dy < 130 && (isSpecial ? Math.abs(dx) <= reach + 55 : (dx * player.facing >= -18 && Math.abs(dx) <= reach + 48))) {
        this._damageBoss(b, dmg, isHeavy || isSpecial);
        landed = true;
      }
    }
    if (landed) {
      this.vfx.triggerHitPause(isHeavy || isSpecial ? bal.hitPauseHeavy : bal.hitPauseLight);
      if (isHeavy || isSpecial) this.vfx.emitSpriteEffect('vfx_heavy_burst', player.x + player.facing * 56, player.y - 46, { size: 88, critical: true });
    }
  }

  _damageEnemy(e, dmg, dir, heavy, breakShield = false, isFire = false) {
    if (e.state === 'dead') return;
    // Agile Scouts can evade light frontal swings on cooldown!
    if (e.spriteRole === 'ashen_scout' && e.dodgeCooldown <= 0 && !heavy && e.state !== 'stagger' && Math.random() < 0.32) {
      e.state = 'dodge';
      e.stateTimer = 0.42;
      e.dodgeCooldown = 2.6;
      e.x += dir * 68;
      if (e.anim) e.anim.play('dodge', true);
      this.vfx.emitSpriteEffect('vfx_dust_trail', e.x, e.y - 26, { flipX: dir < 0, size: 70 });
      this.vfx.emitDamageNumber(e.x, e.y - 78, 'EVADED', false, '#9ad9ff');
      return;
    }

    const hittingFront = e.dir !== dir;
    const isShielded = (e.archetype === 'shield' || e.spriteRole === 'shield_bandit') && e.state !== 'stagger';
    if (isShielded && hittingFront && !breakShield) {
      dmg = Math.max(3, Math.round(dmg * 0.25));
      e.state = 'block';
      e.stateTimer = 0.35;
      if (e.anim) e.anim.play('block', true);
      this.audio.playMaterialInteract('metal');
      this.vfx.emitSpriteEffect('vfx_shield_block', e.x + e.dir * 20, e.y - 52, { size: 76, flipX: e.dir < 0 });
      this.vfx.emitDamageNumber(e.x, e.y - 82, `${dmg} BLOCK`, false, '#b5c8d8');
    } else if (breakShield && isShielded) {
      e.state = 'stagger';
      e.staggerTimer = 1.35;
      if (e.anim) e.anim.play('hit', true);
      this.audio.playPuzzleFail();
      this.vfx.emitSpriteEffect('vfx_shield_break', e.x, e.y - 52, { size: 84, critical: true });
      this.vfx.emitDamageNumber(e.x, e.y - 86, `${dmg}! BREAK`, true, '#ff9852');
    } else {
      if (heavy && e.state !== 'stagger') {
        e.state = 'hit';
        e.stateTimer = 0.28;
        if (e.anim) e.anim.play('hit', true);
      }
      this.vfx.emitSpriteEffect(isFire ? 'vfx_fire_burn' : (heavy ? 'vfx_clash_sparks' : 'vfx_hit_spark'), e.x, e.y - 52, { size: 76 });
      this.vfx.emitDamageNumber(e.x, e.y - 82, dmg, heavy);
    }

    if (isFire) {
      e.burnTimer = 2.6;
      e.burnTick = 0.65;
    }

    e.hp = Math.max(0, e.hp - dmg);
    e.hitFlash = 0.22;
    e.x += dir * (heavy ? 32 : 16);
    this.audio.playCombatHit(heavy);

    if (e.hp <= 0) {
      e.state = 'dead';
      e.deathTimer = 0.85;
      if (e.anim) e.anim.play('death', true);
      this.vfx.emitSpriteEffect(e.spriteRole === 'sand_stalker' ? 'vfx_golem_crumble' : 'vfx_armor_shatter', e.x, e.y - 44, { size: 96, critical: true });
      const st = window.TFT.state;
      if (st && st.progress) {
        st.progress.essence = (st.progress.essence || 0) + (e.essence || 30);
        st.ui?.showToast(`+${e.essence || 30} Ancient Essence`);
      }
    }
  }

  _breakCrate(c, player) {
    c.broken = true;
    this.audio.playMaterialInteract('wood');
    this.vfx.emitSpriteEffect('vfx_dust_puff', c.x, c.y - 26, { size: 76 });
    this.vfx.emitStoneDust(c.x, c.y - 24);
    player.hp = Math.min(player.maxHp, player.hp + 15);
    player.sp = Math.min(player.maxSp, player.sp + 25);
    player.arrows = Math.min(player.maxArrows, player.arrows + 4);
    window.TFT.state.ui.showToast('Supply crate broken: +15 HP, +25 Energy, +4 Arrows');
  }

  _damageBoss(b, dmg, heavy = false) {
    const bossMult = b.state === 'vulnerable' ? 1.5 : 1.0;
    const total = Math.round(dmg * bossMult);
    b.hp = Math.max(0, b.hp - total);
    b.hitFlash = 0.22;
    this.audio.playCombatHit(true);
    this.vfx.emitSpriteEffect(heavy ? 'vfx_clash_sparks' : 'vfx_hit_spark', b.x, b.y - 84, { size: 96, critical: true });
    this.vfx.emitDamageNumber(b.x, b.y - 140, total, b.state === 'vulnerable' || heavy);
    this._updateBossPhase();
    if (b.hp <= 0) {
      b.state = 'defeated';
      if (b.anim) b.anim.play('death', true);
      this.bossActive = false;
      this.projectiles = [];
      this.playerArrows = [];
      this.vfx.emitSpriteEffect(b.style === 'sand_wraith' ? 'vfx_golem_crumble' : 'vfx_armor_shatter', b.x, b.y - 80, { size: 150, critical: true });
      this.audio.playPuzzleSuccess();
      const nextUndefeated = this.bosses.find(other => other.state !== 'defeated');
      this.bossDefeated = !nextUndefeated;
      if (window.TFT.state) {
        if (window.TFT.state.onRegionalBossDefeated) window.TFT.state.onRegionalBossDefeated(b);
        else if (window.TFT.state.onBossDefeated) window.TFT.state.onBossDefeated();
      }
      if (nextUndefeated) this.boss = nextUndefeated;
    }
  }

  _updateBossPhase() {
    if (!this.boss) return;
    const pct = this.boss.hp / this.boss.maxHp;
    const prev = this.boss.phase;
    if (pct <= 0.33) this.boss.phase = 3;
    else if (pct <= 0.66) this.boss.phase = 2;
    else this.boss.phase = 1;
    if (this.boss.phase !== prev) {
      this.vfx.triggerShake(7, window.TFT.state.settings);
      this.vfx.emitSpriteEffect('vfx_gold_seal', this.boss.x, this.boss.y - 90, { size: 140, critical: true });
      window.TFT.state.ui.showToast(`${this.boss.name || 'Guardian'} — Phase ${this.boss.phase}!`);
    }
  }

  update(dt, player, level) {
    const aiCfg = window.TFT.CombatBalance.enemyAI;
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }

    // Reusable State-Based Enemy Controller with Animation-Synced Hits & Active Area Culling
    for (const e of this.enemies) {
      if (e.state === 'dead') {
        if (e.anim) e.anim.update(dt);
        continue;
      }
      const dist = Math.hypot(player.x - e.x, player.y - e.y);
      if (Math.abs(player.x - e.x) > aiCfg.activeCullDistance) continue;

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      if (e.dodgeCooldown > 0) e.dodgeCooldown = Math.max(0, e.dodgeCooldown - dt);

      // Fire burn DoT
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTick -= dt;
        if (e.burnTick <= 0) {
          e.burnTick = 0.65;
          this._damageEnemy(e, 6, e.dir, false, false, false);
          if (e.state === 'dead') continue;
        }
      }

      if (e.anim) {
        e.anim.update(dt, (clipName) => {
          if (clipName === 'attack' || clipName === 'heavy_attack' || clipName === 'slam' || clipName === 'cast') {
            this._onEnemyActiveFrame(e, player, clipName);
          }
        });
      }

      if (e.state === 'stagger') {
        e.staggerTimer -= dt;
        if (e.staggerTimer <= 0) { e.state = 'chase'; if (e.anim) e.anim.play('walk'); }
        continue;
      }
      if (e.state === 'hit' || e.state === 'block' || e.state === 'dodge') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) { e.state = 'chase'; if (e.anim) e.anim.play('walk'); }
        continue;
      }

      if (e.state === 'burrowed') {
        if (dist < aiCfg.stalkerAmbushRange) {
          e.state = 'emerge';
          e.stateTimer = 0.55;
          e.dir = player.x >= e.x ? 1 : -1;
          if (e.anim) e.anim.play('emerge', true);
          this.vfx.emitSpriteEffect('dvfx_sand_dune_erupt', e.x, e.y - 24, { size: 94 });
        }
        continue;
      }

      if (e.state === 'emerge') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'chase';
          if (e.anim) e.anim.play('walk');
        }
        continue;
      }

      const engageRange = e.archetype === 'ranger' ? 255 : (e.spriteRole === 'desert_brute' ? 84 : 70);
      if (e.state === 'patrol') {
        e.x += e.dir * 52 * dt;
        if (e.x > e.homeX + e.patrolRange) e.dir = -1;
        if (e.x < e.homeX - e.patrolRange) e.dir = 1;
        if (e.anim) e.anim.play('walk');
        if (dist < aiCfg.detectRange) {
          e.state = 'chase';
          if (e.anim && e.anim.hasClip('run')) e.anim.play('run');
        }
      } else if (e.state === 'retreat') {
        e.stateTimer -= dt;
        e.x -= e.dir * 86 * dt;
        if (e.anim) e.anim.play('walk');
        if (e.stateTimer <= 0) e.state = 'chase';
      } else if (e.state === 'chase') {
        e.dir = player.x >= e.x ? 1 : -1;
        if (e.archetype === 'ranger' && dist < aiCfg.ritualistKeepDist) {
          e.x -= e.dir * 75 * dt;
          if (e.anim) e.anim.play('walk');
        } else if (dist > engageRange) {
          e.x += e.dir * (e.speed || 95) * dt;
          if (e.anim) e.anim.play(e.anim.hasClip('run') ? 'run' : 'walk');
        } else if (e.attackCooldown <= 0) {
          e.state = 'windup';
          const isHeavy = (e.spriteRole === 'desert_brute' || (Math.random() < 0.3 && e.anim?.hasClip('heavy_attack')));
          e.pendingClip = e.archetype === 'ranger' ? 'cast' : (isHeavy && e.anim?.hasClip('heavy_attack') ? 'heavy_attack' : 'attack');
          e.stateTimer = e.pendingClip === 'heavy_attack' ? 0.62 : 0.48;
          e.activeHitDone = false;
          if (e.anim) e.anim.play(e.pendingClip, true);
        } else if (e.anim) {
          e.anim.play('idle');
        }
        if (dist > aiCfg.loseAggroRange) e.state = 'patrol';
      } else if (e.state === 'windup') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          if (!e.activeHitDone) this._onEnemyActiveFrame(e, player, e.pendingClip || 'attack');
          e.attackCooldown = e.archetype === 'dasher' ? 1.1 : (e.spriteRole === 'desert_brute' ? 1.75 : 1.35);
          if (e.spriteRole === 'desert_bandit' && Math.random() < 0.45) {
            e.state = 'retreat';
            e.stateTimer = aiCfg.banditRetreatTime;
          } else {
            e.state = 'recover';
            e.stateTimer = 0.35;
          }
        }
      } else if (e.state === 'recover') {
        e.stateTimer -= dt;
        if (e.anim) e.anim.play('idle');
        if (e.stateTimer <= 0) e.state = 'chase';
      }
    }

    // Select nearest undefeated boss for multi-boss acts
    if (this.bosses.length > 1) {
      const inRange = this.bosses.find(bb => bb.state !== 'defeated' && player.x >= bb.triggerX - 240 && player.x <= bb.arenaMaxX + 260);
      const upcoming = inRange || this.bosses.find(bb => bb.state !== 'defeated');
      if (upcoming && upcoming !== this.boss) {
        this.boss = upcoming;
        this.bossActive = false;
        this.bossDefeated = false;
      }
    }

    // Multi-Phase Boss AI synced with Sprite Animations
    if (this.boss && this.boss.state !== 'defeated') {
      const b = this.boss;
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
      if (b.anim) b.anim.update(dt);

      if (!this.bossActive && player.x >= b.triggerX && player.x <= b.arenaMaxX + 120) {
        this.bossActive = true;
        b.state = 'idle';
        b.stateTimer = 0.95;
        if (b.anim) b.anim.play(b.anim.hasClip('emerge') ? 'emerge' : 'idle', true);
        if (b.style === 'sand_wraith') {
          this.vfx.emitSpriteEffect('dvfx_sand_dune_erupt', b.x, b.y - 38, { size: 145, critical: true });
        }
        window.TFT.state.ui.showToast(`${b.name || 'The Forgotten Guardian'} Awakens — Phase 1!`);
      }

      if (this.bossActive) {
        b.facing = player.x >= b.x ? 1 : -1;
        b.stateTimer -= dt;
        if (b.state === 'idle') {
          const desiredDist = b.phase === 1 ? 88 : 175;
          const dx = player.x - b.x;
          if (Math.abs(dx) > desiredDist) {
            b.x += Math.sign(dx) * (b.phase === 3 ? 118 : 82) * dt;
            if (b.anim) b.anim.play('walk');
          } else if (b.anim) {
            b.anim.play('idle');
          }
          b.x = Math.max(b.arenaMinX, Math.min(b.arenaMaxX, b.x));
          if (b.stateTimer <= 0) {
            b.state = 'windup';
            b.stateTimer = b.phase === 3 ? 0.56 : 0.72;
            const r = Math.random();
            b.attackType = b.phase === 1 ? 'slam' : (r < 0.42 ? 'shockwave' : (r < 0.78 ? 'orb' : 'slam'));
            if (b.anim) {
              const clip = b.attackType === 'orb' && b.anim.hasClip('cast') ? 'cast'
                : (b.attackType === 'shockwave' && b.anim.hasClip('heavy_attack') ? 'heavy_attack' : 'attack');
              b.anim.play(clip, true);
            }
          }
        } else if (b.state === 'windup') {
          if (b.stateTimer <= 0) {
            b.state = 'attack';
            this._executeBossAttack(b, player);
            b.stateTimer = 0.35;
          }
        } else if (b.state === 'attack') {
          if (b.stateTimer <= 0) {
            b.state = 'vulnerable';
            if (b.anim) b.anim.play('idle');
            b.stateTimer = b.phase === 3 ? 1.35 : 1.05;
          }
        } else if (b.state === 'vulnerable') {
          if (b.stateTimer <= 0) {
            b.state = 'idle';
            b.stateTimer = b.phase === 3 ? 0.85 : 1.25;
          }
        }
      }
    }

    // Player Arrows (5 types: normal, hydro, fire, rope, explosive)
    for (let i = this.playerArrows.length - 1; i >= 0; i--) {
      const a = this.playerArrows[i];
      a.x += a.vx * dt;
      a.life -= dt;
      let remove = a.life <= 0 || a.x < 40 || a.x > level.width - 40;

      if (!remove && level.gates) {
        const prevAx = a.x - a.vx * dt;
        for (const g of level.gates) {
          if (!g.unlocked && ((prevAx <= g.x && a.x >= g.x - 14) || Math.abs(a.x - g.x) < 18)) {
            this.vfx.emitSpriteEffect('vfx_arrow_break', g.x, a.y, { size: 64 });
            this.audio.playMaterialInteract('stone');
            remove = true;
            break;
          }
        }
      }

      if (!remove && !a.hitDone) {
        for (const c of (level.BREAKABLES || [])) {
          if (!c.broken && Math.abs(a.x - c.x) < 34 && Math.abs(a.y - (c.y - 34)) < 46) {
            a.hitDone = true;
            this._breakCrate(c, player);
            remove = true;
            break;
          }
        }
      }

      if (!remove && !a.hitDone) {
        for (const e of this.enemies) {
          if (e.state === 'dead' || e.state === 'burrowed' || a.hitIds.has(e.id)) continue;
          if (Math.abs(a.x - e.x) < 34 && Math.abs(a.y - (e.y - 48)) < 54) {
            a.hitIds.add(e.id);
            this._onArrowImpact(a, e, player);
            if (!a.piercing) { a.hitDone = true; remove = true; break; }
          }
        }
      }

      if (!remove && !a.hitDone && this.boss && this.bossActive && !this.bossDefeated) {
        const b = this.boss;
        if (!a.hitIds.has('boss') && Math.abs(a.x - b.x) < 62 && Math.abs(a.y - (b.y - 95)) < 98) {
          a.hitIds.add('boss');
          a.hitDone = true;
          this._damageBoss(b, a.damage, a.breaksShield);
          if (a.kind === 'fire') this.vfx.emitSpriteEffect('vfx_fire_burn', b.x, b.y - 80, { size: 96 });
          if (a.kind === 'explosive') this.vfx.emitSpriteEffect('vfx_explosive_blast', b.x, b.y - 80, { size: 120, critical: true });
          remove = true;
        }
      }

      if (remove) this.playerArrows.splice(i, 1);
    }

    // Enemy Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (Math.hypot(player.x - p.x, (player.y - 44) - p.y) < p.radius + 22) {
        player.takeDamage(p.damage, Math.sign(p.vx) || -1);
        this.vfx.emitSpriteEffect('vfx_magic_rune', p.x, p.y, { size: 70 });
        p.life = 0;
      }
      if (p.life <= 0) this.projectiles.splice(i, 1);
    }

    // Respawn on defeat
    if (player.hp <= 0) {
      player.hp = player.maxHp;
      player.sp = player.maxSp;
      const st = window.TFT.state;
      player.teleport(st.progress.checkpointX, st.progress.checkpointY);
      if (this.boss && !this.bossDefeated) {
        this.boss.hp = this.boss.maxHp;
        this.boss.phase = 1;
        this.boss.state = 'dormant';
        if (this.boss.anim) this.boss.anim.play('idle', true);
        this.bossActive = false;
      }
      st.ui.showToast('Neera retreated to the last checkpoint to recover.');
    }
  }

  _onEnemyActiveFrame(e, player, clipName) {
    if (e.activeHitDone || e.state === 'dead' || e.state === 'stagger') return;
    e.activeHitDone = true;
    if (e.archetype === 'ranger' || clipName === 'cast') {
      this.projectiles.push({
        kind: 'orb', color: '#74e0f7', x: e.x + e.dir * 26, y: e.y - 54,
        vx: e.dir * 330, vy: 0, radius: 14, damage: e.damage || 14, life: 1.9
      });
      this.vfx.emitSpriteEffect('vfx_hydro_star', e.x + e.dir * 26, e.y - 54, { size: 64 });
      this.audio.playCombatHit(false);
    } else {
      if (e.archetype === 'dasher') e.x += e.dir * 38;
      if (clipName === 'heavy_attack' || clipName === 'slam') {
        this.vfx.emitSpriteEffect('vfx_ground_crack', e.x + e.dir * 38, e.y - 12, { size: 92 });
      } else {
        this.vfx.emitSpriteEffect('vfx_slash_ember', e.x + e.dir * 34, e.y - 50, { flipX: e.dir < 0, size: 78 });
      }
      const reach = e.spriteRole === 'desert_brute' ? 96 : 80;
      if (Math.abs(player.x - e.x) < reach && Math.abs(player.y - e.y) < 74) {
        player.takeDamage(e.damage || 15, e.dir, e);
      }
    }
  }

  _onArrowImpact(a, e, player) {
    if (a.kind === 'rope') {
      // Rope Arrow reels enemy in & staggers!
      e.x = player.x + player.facing * 92;
      e.state = 'stagger';
      e.staggerTimer = 1.0;
      this.vfx.emitSpriteEffect('vfx_shock_ring', e.x, e.y - 46, { size: 84 });
      this._damageEnemy(e, a.damage, a.dir, false, true);
    } else if (a.kind === 'explosive' && a.aoeRadius > 0) {
      this.vfx.emitSpriteEffect('vfx_explosive_blast', a.x, a.y, { size: 128, critical: true });
      this.vfx.triggerShake(5, window.TFT.state.settings);
      for (const other of this.enemies) {
        if (other.state !== 'dead' && Math.hypot(other.x - a.x, (other.y - 42) - a.y) <= a.aoeRadius) {
          this._damageEnemy(other, a.damage, a.dir, true, true, true);
        }
      }
    } else {
      this._damageEnemy(e, a.damage, a.dir, a.breaksShield, a.breaksShield, a.kind === 'fire');
    }
  }

  _executeBossAttack(b, player) {
    this.audio.playCombatHit(true);
    this.vfx.triggerShake(5, window.TFT.state.settings);
    const style = b.style || 'forgotten_guardian';
    const dir = Math.sign(player.x - b.x) || -1;

    if (style === 'sand_wraith') {
      if (b.attackType === 'slam') {
        b.x = Math.max(b.arenaMinX, Math.min(b.arenaMaxX, b.x + dir * 135));
        this.vfx.emitSpriteEffect('dvfx_sand_twister', b.x, b.y - 46, { size: 120, critical: true });
        this.vfx.emitSpriteEffect('vfx_ground_crack', b.x, b.y - 10, { size: 112 });
        if (Math.abs(player.x - b.x) < 120 && Math.abs(player.y - b.y) < 88) player.takeDamage(20, dir);
      } else {
        this.vfx.emitSpriteEffect('dvfx_sand_wave', b.x + dir * 44, b.y - 54, { flipX: dir < 0, size: 110 });
        this.projectiles.push({ kind: 'orb', color: '#e6b85c', x: b.x + dir * 30, y: b.y - 68, vx: dir * 355, vy: 0, radius: 18, damage: 16, life: 2.5 });
        if (b.phase >= 2) this.projectiles.push({ kind: 'wave', color: '#e6b85c', x: b.x, y: b.y - 16, vx: dir * 310, vy: 0, radius: 22, damage: 18, life: 2.4 });
      }
      return;
    }

    if (style === 'fallen_commander' || style === 'ashen_commander' || style === 'keeper_gate' || style === 'last_guardian') {
      if (b.attackType === 'slam') {
        b.x = Math.max(b.arenaMinX, Math.min(b.arenaMaxX, b.x + dir * 75));
        this.vfx.emitSpriteEffect('vfx_rock_explosion', b.x + dir * 50, b.y - 26, { size: 115, critical: true });
        if (Math.abs(player.x - b.x) < 130 && Math.abs(player.y - b.y) < 90) player.takeDamage(24, dir);
        if (b.phase >= 2) {
          this.projectiles.push({ kind: 'wave', color: '#f27844', x: b.x - 20, y: b.y - 16, vx: -315, vy: 0, radius: 22, damage: 18, life: 2.5 });
          this.projectiles.push({ kind: 'wave', color: '#f27844', x: b.x + 20, y: b.y - 16, vx: 315, vy: 0, radius: 22, damage: 18, life: 2.5 });
        }
      } else if (b.attackType === 'shockwave') {
        const spd = style === 'last_guardian' ? 350 : 305;
        this.vfx.emitSpriteEffect('vfx_shock_ring', b.x, b.y - 24, { size: 120 });
        this.projectiles.push({ kind: 'wave', color: '#62e0f8', x: b.x - 24, y: b.y - 16, vx: -spd, vy: 0, radius: 24, damage: 20, life: 2.6 });
        this.projectiles.push({ kind: 'wave', color: '#62e0f8', x: b.x + 24, y: b.y - 16, vx: spd, vy: 0, radius: 24, damage: 20, life: 2.6 });
      } else {
        this.projectiles.push({ kind: 'orb', color: '#ff8a4c', x: b.x + dir * 32, y: b.y - 68, vx: dir * 350, vy: 0, radius: 18, damage: 18, life: 2.6 });
        if (b.phase >= 2) this.projectiles.push({ kind: 'orb', color: '#62e0f8', x: b.x + dir * 24, y: b.y - 115, vx: dir * 320, vy: 28, radius: 16, damage: 16, life: 2.6 });
      }
      return;
    }

    if (b.attackType === 'slam') {
      this.vfx.emitSpriteEffect('vfx_ground_crack', b.x + b.facing * 55, b.y - 12, { size: 110 });
      if (Math.abs(player.x - b.x) < 120 && Math.abs(player.y - b.y) < 85) player.takeDamage(22, b.facing);
    } else if (b.attackType === 'shockwave') {
      const col = style === 'root_guardian' ? '#6ed878' : (style === 'drowned_king' ? '#62e0f8' : 'rgba(244, 168, 72, 0.85)');
      this.vfx.emitSpriteEffect('vfx_water_rune', b.x, b.y - 24, { size: 115 });
      this.projectiles.push({ kind: 'wave', color: col, x: b.x - 20, y: b.y - 16, vx: -290, vy: 0, radius: 22, damage: 18, life: 2.5 });
      this.projectiles.push({ kind: 'wave', color: col, x: b.x + 20, y: b.y - 16, vx: 290, vy: 0, radius: 22, damage: 18, life: 2.5 });
    } else {
      const col = style === 'root_guardian' ? '#6ed878' : '#62e0f8';
      this.projectiles.push({ kind: 'orb', color: col, x: b.x + dir * 30, y: b.y - 68, vx: dir * 320, vy: 0, radius: 18, damage: 16, life: 2.6 });
    }
  }
};
