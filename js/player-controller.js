window.TFT = window.TFT || {};

window.TFT.PlayerController = class PlayerController {
  constructor(x, y, animManager, audio, vfx) {
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.vx = 0;
    this.vy = 0;

    this.facing = 1;
    this.walkSpeed = 148;
    this.runSpeed = 245;
    this.accel = 1350;
    this.turnBoost = 2100;
    this.friction = 1450;
    this.gravity = 1750;
    this.jumpVelocity = -650;

    this.onGround = true;
    this.onStairs = false;
    this.onLadder = false;
    this.coyoteTimer = 0;
    this.jumpBuffer = 0;
    this.jumpHeld = false;
    this.dropThroughTimer = 0;
    this.landTimer = 0;
    this.actionLockTimer = 0;
    this.actionClip = null;
    this.turnTimer = 0;

    // Combat, Combo, Parry, Grapple & Progression Multipliers
    this.weaponMode = 'sword';
    this.arrowType = 'normal'; // normal | hydro | sunfire
    this.hp = 100;
    this.maxHp = 100;
    this.sp = 100;
    this.maxSp = 100;
    this.arrows = 12;
    this.maxArrows = 12;
    this.swordDamageMult = 1.0;
    this.bowDamageMult = 1.0;
    this.spRegenMult = 1.0;
    this.parryMastery = false;
    this.comboStep = 0; // 0..2 cycling through 3-hit sword combo
    this.comboWindowTimer = 0;
    this.blocking = false;
    this.parryWindowTimer = 0;
    this.grappleTimer = 0;
    this.grappleTarget = null;
    this.grappleStartX = 0;
    this.grappleStartY = 0;
    this.attackTimer = 0;
    this.attackCooldown = 0;
    this.heavyCooldown = 0;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.invulnTimer = 0;
    this.hitFlashTimer = 0;
    this.reloading = false;
    this.bowState = 'none'; // none | drawing | aiming | releasing
    this.bowQueuedRelease = false;
    this.swingPending = null; // { heavy: boolean, comboStep: number, hitApplied: boolean }
    this.onSwordHit = null;
    this.onArrowRelease = null;

    this.anim = animManager;
    this.audio = audio;
    this.vfx = vfx;
  }

  syncProgressionStats(progress) {
    if (!progress) return;
    const sk = progress.unlockedSkills || [];
    const rel = progress.relics || [];
    const des = progress.activeDesigns || [];
    const swordBonus = (progress.swordTier - 1) * 0.25 + (sk.includes('blade_tempo') ? 0.20 : 0) + (des.includes('design_harmonic_mandala') ? 0.20 : 0) + (des.includes('design_nexus_ward') ? 0.15 : 0);
    const bowBonus = (progress.bowTier - 1) * 0.25 + (rel.includes('relic_indigo_charm') ? 0.15 : 0) + (des.includes('design_indigo_banner') ? 0.15 : 0) + (des.includes('design_nexus_ward') ? 0.15 : 0);
    this.swordDamageMult = 1.0 + swordBonus;
    this.bowDamageMult = 1.0 + bowBonus;
    this.spRegenMult = (rel.includes('relic_baori_heart') ? 1.4 : 1.0) + (des.includes('design_solar_prism') ? 0.3 : 0);
    this.waterHealActive = des.includes('design_monsoon_sieve');
    this.parryMastery = sk.includes('parry_mastery');
    this.maxArrows = (sk.includes('quiver_expand') ? 18 : 12) + (des.includes('design_indigo_banner') ? 2 : 0);
    this.arrows = Math.min(this.maxArrows, this.arrows);
    const nextMaxHp = (sk.includes('vital_reserve') ? 130 : 100) + (des.includes('design_monsoon_sieve') ? 15 : 0) + (des.includes('design_nexus_ward') ? 20 : 0);
    if (nextMaxHp > this.maxHp) this.hp += (nextMaxHp - this.maxHp);
    this.maxHp = nextMaxHp;
    this.hp = Math.min(this.maxHp, this.hp);
  }

  selectArrowType(type, progress) {
    const sk = (progress && progress.unlockedSkills) || [];
    const defeated = (progress && progress.defeatedBosses) || [];
    const syms = (progress && progress.symbols) || {};
    if (type === 'hydro' && !sk.includes('hydro_pierce') && !syms.symbol_02) return false;
    if ((type === 'explosive' || type === 'sunfire') && !sk.includes('sunfire_shot')) return false;
    if (type === 'fire' && !defeated.includes('boss_sand_wraith') && !sk.includes('sunfire_shot') && !defeated.includes('boss_guardian')) return false;
    this.arrowType = type === 'sunfire' ? 'explosive' : type;
    this.weaponMode = 'bow';
    this.audio.playUI('click');
    return true;
  }

  startBlock() {
    if (this.dodgeTimer > 0 || this.onLadder || this.grappleTimer > 0) return false;
    this.weaponMode = 'sword';
    this.bowState = 'none';
    this.blocking = true;
    this.parryWindowTimer = this.parryMastery ? 0.36 : 0.25;
    this.vx *= 0.2;
    return true;
  }

  endBlock() {
    this.blocking = false;
    this.parryWindowTimer = 0;
  }

  triggerGrapple(level) {
    if (this.grappleTimer > 0 || this.dodgeTimer > 0 || !level || !level.GRAPPLE_POINTS) return false;
    let best = null, bestD = 260;
    for (const gp of level.GRAPPLE_POINTS) {
      const d = Math.hypot(gp.x - this.x, gp.y - (this.y - 60));
      if (d <= bestD) { bestD = d; best = gp; }
    }
    if (!best) return false;
    this.onLadder = false;
    this.blocking = false;
    this.bowState = 'none';
    this.facing = best.landingX >= this.x ? 1 : -1;
    this.grappleStartX = this.x;
    this.grappleStartY = this.y;
    this.grappleTarget = best;
    this.grappleTimer = 0.36;
    this.invulnTimer = 0.4;
    this.audio.playDodge();
    this.vfx.emitStoneDust(this.x, this.y);
    return true;
  }

  teleport(x, y) {
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.vx = 0;
    this.vy = 0;
    this.onGround = true;
    this.onStairs = false;
    this.onLadder = false;
    this.actionLockTimer = 0;
    this.actionClip = null;
    this.dodgeTimer = 0;
    this.attackTimer = 0;
    this.bowState = 'none';
    this.bowQueuedRelease = false;
    this.reloading = false;
    this.swingPending = null;
    this.anim.play(this.weaponMode === 'bow' ? 'bow_idle' : 'sword_idle', true);
  }

  switchWeapon(mode = 'toggle') {
    if (this.dodgeTimer > 0 || this.actionLockTimer > 0 || this.bowState !== 'none') return false;
    const next = mode === 'toggle' ? (this.weaponMode === 'sword' ? 'bow' : 'sword') : mode;
    if (next === this.weaponMode) return false;
    this.weaponMode = next;
    this.reloading = false;
    this.audio.playUI('click');
    if (Math.abs(this.vx) < 15 && this.onGround) {
      this.anim.play(this.weaponMode === 'bow' ? 'bow_idle' : 'sword_idle', true);
    }
    return true;
  }

  triggerAction(clipName = 'interact', duration = 0.45) {
    this.actionClip = clipName;
    this.actionLockTimer = duration;
    this.vx = 0;
    this.anim.play(clipName, true);
  }

  triggerSwordAttack(aimDir = 0, isHeavy = false) {
    if (this.dodgeTimer > 0 || this.onLadder || this.grappleTimer > 0 || this.actionLockTimer > 0 || this.attackCooldown > 0) return false;
    if (isHeavy && (this.heavyCooldown > 0 || this.sp < 30)) return false;
    this.weaponMode = 'sword';
    this.blocking = false;
    this.bowState = 'none';
    this.reloading = false;
    if (aimDir === 1 || aimDir === -1) this.facing = aimDir;

    if (isHeavy) {
      this.sp -= 30;
      this.heavyCooldown = 2.4;
      this.attackCooldown = 0.58;
      this.attackTimer = 0.58;
      this.actionClip = 'sword_heavy_attack';
      this.actionLockTimer = 0.58;
      this.swingPending = { heavy: true, comboStep: 3, hitApplied: false };
      this.comboStep = 0;
      this.vx = this.facing * 130;
    } else {
      const nextStep = this.comboWindowTimer > 0 ? ((this.comboStep % 3) + 1) : 1;
      this.comboStep = nextStep;
      this.comboWindowTimer = 0.95;
      const isFinisher = nextStep === 3;
      this.attackCooldown = isFinisher ? 0.52 : 0.34;
      this.attackTimer = isFinisher ? 0.54 : 0.42;
      this.actionClip = isFinisher ? 'sword_heavy_attack' : 'sword_attack';
      this.actionLockTimer = isFinisher ? 0.54 : 0.42;
      this.swingPending = { heavy: isFinisher, comboStep: nextStep, hitApplied: false };
      this.vx = this.facing * (isFinisher ? 115 : 65);
    }
    this.audio.playSwordSlash();
    this.anim.play(this.actionClip, true);
    return true;
  }

  triggerAttack(aimDir = 0) {
    if (this.weaponMode === 'bow') {
      if (!this.triggerBowStart(aimDir)) return false;
      this.triggerBowRelease(aimDir);
      return true;
    }
    return this.triggerSwordAttack(aimDir, false);
  }

  triggerHeavyAttack(aimDir = 0) {
    return this.triggerSwordAttack(aimDir, true);
  }

  triggerBowStart(aimDir = 0) {
    if (this.dodgeTimer > 0 || this.onLadder || this.actionLockTimer > 0 || this.bowState !== 'none' || this.reloading) return false;
    this.weaponMode = 'bow';
    if (aimDir === 1 || aimDir === -1) this.facing = aimDir;
    if (this.arrows <= 0) {
      this.triggerBowReload();
      return false;
    }
    this.bowState = 'drawing';
    this.bowQueuedRelease = false;
    this.vx *= 0.25;
    this.actionClip = 'bow_draw';
    this.actionLockTimer = 0.24;
    this.anim.play('bow_draw', true);
    return true;
  }

  triggerBowRelease(aimDir = 0) {
    if (aimDir === 1 || aimDir === -1) this.facing = aimDir;
    if (this.bowState === 'drawing') {
      this.bowQueuedRelease = true;
      return true;
    }
    if (this.bowState === 'aiming') {
      this._fireBowNow();
      return true;
    }
    return false;
  }

  _fireBowNow() {
    if (this.arrows <= 0) {
      this.bowState = 'none';
      this.triggerBowReload();
      return;
    }
    this.arrows--;
    this.bowState = 'releasing';
    this.bowQueuedRelease = false;
    this.actionClip = 'bow_release';
    this.actionLockTimer = 0.24;
    this.attackCooldown = 0.26;
    this.anim.play('bow_release', true);
    this.audio.playSwordSlash();
    if (this.onArrowRelease) this.onArrowRelease(this);
  }

  triggerBowReload() {
    if (this.reloading || this.dodgeTimer > 0 || this.onLadder || this.arrows >= this.maxArrows) return false;
    this.weaponMode = 'bow';
    this.bowState = 'none';
    this.bowQueuedRelease = false;
    this.reloading = true;
    this.actionClip = 'bow_reload';
    this.actionLockTimer = 0.58;
    this.vx = 0;
    this.audio.playMaterialInteract('wood');
    this.anim.play('bow_reload', true);
    return true;
  }

  triggerDodge(moveDir = 0) {
    if (this.dodgeCooldown > 0 || this.onLadder || this.dodgeTimer > 0) return false;
    const dir = moveDir !== 0 ? moveDir : this.facing;
    this.facing = dir;
    this.bowState = 'none';
    this.bowQueuedRelease = false;
    this.reloading = false;
    this.swingPending = null;
    this.dodgeTimer = 0.44;
    this.dodgeCooldown = 0.65;
    this.invulnTimer = 0.36;
    this.actionClip = 'dodge';
    this.actionLockTimer = 0.44;
    this.vx = dir * 335;
    this.audio.playDodge();
    this.vfx.emitFootstepDust(this.x, this.y, dir, true);
    this.anim.play('dodge', true);
    return true;
  }

  triggerSpecial() {
    if (this.sp < 50 || this.attackCooldown > 0) return false;
    this.sp -= 50;
    this.attackTimer = 0.32;
    this.attackCooldown = 0.45;
    this.invulnTimer = 0.35;
    this.actionClip = 'react';
    this.actionLockTimer = 0.32;
    this.audio.playPuzzleSuccess();
    this.vfx.emitSymbolBurst(this.x, this.y - 45);
    return true;
  }

  takeDamage(amount, knockDir = -1, attacker = null) {
    if (this.invulnTimer > 0) return false;

    // Timed Parry Negates 100%, Staggers Attacker, Restores SP & Arrows!
    if (this.blocking && this.parryWindowTimer > 0) {
      this.invulnTimer = 0.55;
      this.sp = Math.min(this.maxSp, this.sp + (this.parryMastery ? 35 : 25));
      this.arrows = Math.min(this.maxArrows, this.arrows + (this.parryMastery ? 3 : 2));
      if (attacker) {
        attacker.staggerTimer = 1.65;
        attacker.state = 'stagger';
      }
      this.audio.playPuzzleSuccess();
      this.vfx.emitSymbolBurst(this.x + this.facing * 24, this.y - 54);
      window.TFT.state?.ui?.showToast('TIMED PARRY! Enemy Staggered');
      return false;
    }

    // Active Sword Guard mitigates 75% damage
    const finalDmg = this.blocking ? Math.max(2, Math.round(amount * 0.25)) : amount;
    this.hp = Math.max(0, this.hp - finalDmg);
    this.invulnTimer = this.blocking ? 0.5 : 0.9;
    this.hitFlashTimer = 0.35;
    if (!this.blocking) {
      this.vx = knockDir * 240;
      this.vy = -220;
      this.onGround = false;
      this.onLadder = false;
      this.anim.play('react', true);
    }
    this.audio.playCombatHit(!this.blocking);
    return true;
  }

  requestJump() {
    this.jumpBuffer = 0.14;
    this.jumpHeld = true;
  }

  releaseJump() {
    this.jumpHeld = false;
    if (this.vy < -230) this.vy *= 0.54;
  }

  requestDropThrough(groundY) {
    if (this.onGround && !this.onStairs && this.y < groundY - 6) {
      this.dropThroughTimer = 0.24;
      this.onGround = false;
      this.y += 6;
    }
  }

  getSurfaceAt(x, y, level) {
    if (this.onStairs) return 'stairs';
    if (y < level.groundY - 6) return 'wood';
    const z = level.getZoneAt ? level.getZoneAt(x) : null;
    return (z && z.surface) ? z.surface : 'sandstone';
  }

  fixedUpdate(dt, moveInput, level, canControl, checkpointPos) {
    this.prevX = this.x;
    this.prevY = this.y;

    if (this.landTimer > 0) this.landTimer = Math.max(0, this.landTimer - dt);
    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.dropThroughTimer > 0) this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);
    if (this.turnTimer > 0) this.turnTimer = Math.max(0, this.turnTimer - dt);
    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.heavyCooldown > 0) this.heavyCooldown = Math.max(0, this.heavyCooldown - dt);
    if (this.dodgeTimer > 0) this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);

    if (this.comboWindowTimer > 0) this.comboWindowTimer = Math.max(0, this.comboWindowTimer - dt);
    if (this.parryWindowTimer > 0) this.parryWindowTimer = Math.max(0, this.parryWindowTimer - dt);

    // Passive special energy & Monsoon Filter Design health regen
    this.sp = Math.min(this.maxSp, this.sp + 7.5 * this.spRegenMult * dt);
    if (this.waterHealActive && this.hp > 0 && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + 1.8 * dt);
    }

    // Grappling Hook active pull interpolation
    if (this.grappleTimer > 0 && this.grappleTarget) {
      this.grappleTimer = Math.max(0, this.grappleTimer - dt);
      const t = 1 - (this.grappleTimer / 0.36);
      const ease = t * (2 - t);
      this.x = this.grappleStartX + (this.grappleTarget.landingX - this.grappleStartX) * ease;
      this.y = this.grappleStartY + (this.grappleTarget.landingY - this.grappleStartY) * ease - Math.sin(t * Math.PI) * 34;
      this.vx = 0;
      this.vy = 0;
      this.onGround = this.grappleTimer === 0;
      if (this.grappleTimer === 0) this.grappleTarget = null;
      this.anim.play('jump');
      this.anim.update(dt);
      return;
    }

    // Active-frame synced Sword Hit Detection (NEVER on button press frame 0!)
    if (this.swingPending && !this.swingPending.hitApplied) {
      const clip = this.anim.currentClip;
      const fi = this.anim.frameIndex;
      if ((clip === 'sword_attack' && fi >= 3) || (clip === 'sword_heavy_attack' && fi >= 4)) {
        this.swingPending.hitApplied = true;
        this.vfx.emitSpriteEffect(
          this.swingPending.heavy ? 'vfx_slash_gold' : 'vfx_slash_blue',
          this.x + this.facing * 48,
          this.y - 54,
          { flipX: this.facing < 0, size: this.swingPending.heavy ? 116 : 90, fps: 18 }
        );
        if (this.onSwordHit) this.onSwordHit(this, this.swingPending.heavy, this.swingPending.comboStep || 1);
      }
    }

    if (this.actionLockTimer > 0) {
      this.actionLockTimer = Math.max(0, this.actionLockTimer - dt);
      if (this.actionLockTimer === 0) {
        this.actionClip = null;
        this.swingPending = null;
        if (this.reloading) {
          this.arrows = this.maxArrows;
          this.reloading = false;
        }
        if (this.bowState === 'drawing') {
          this.bowState = 'aiming';
          if (this.bowQueuedRelease) this._fireBowNow();
        } else if (this.bowState === 'releasing') {
          this.bowState = 'none';
          if (this.arrows <= 0) this.triggerBowReload();
        }
      }
    }

    const activeControl = canControl && this.actionLockTimer <= 0 && this.dodgeTimer <= 0 && this.bowState === 'none' && !this.blocking;
    const moveDir = activeControl ? ((moveInput.right ? 1 : 0) - (moveInput.left ? 1 : 0)) : 0;
    const isSprinting = activeControl && moveInput.sprint && moveDir !== 0;
    const targetSpeed = isSprinting ? this.runSpeed : this.walkSpeed;

    // -----------------------------------------------------------------
    // LADDER CLIMBING WITH CLEAN TOP-EXIT ONTO UPPER FLOOR (FIXED BUG!)
    // -----------------------------------------------------------------
    const nearLadder = (level.LADDERS || []).find(l =>
      Math.abs(this.x - l.x) <= l.halfW && this.y >= l.topY - 10 && this.y <= l.bottomY + 10
    );

    if (activeControl && nearLadder && !this.onLadder) {
      // Grab ladder when pressing UP from ground/mid, or pressing DOWN while standing over top of ladder
      const atTop = Math.abs(this.y - nearLadder.topY) <= 12;
      if ((moveInput.up && this.y > nearLadder.topY + 4) || (moveInput.down && atTop)) {
        this.onLadder = true;
        this.vy = 0;
        this.vx = 0;
        this.jumpBuffer = 0;
        if (atTop && moveInput.down) this.y = nearLadder.topY + 8;
      }
    }

    if (this.onLadder) {
      if (!nearLadder || !canControl) {
        this.onLadder = false;
      } else {
        const climbDir = (moveInput.down ? 1 : 0) - (moveInput.up ? 1 : 0);
        // Only gently center X when actively climbing vertically without holding Left/Right
        if (climbDir !== 0 && moveDir === 0) {
          this.x += (nearLadder.x - this.x) * Math.min(1, dt * 10);
        }
        this.y = Math.max(nearLadder.topY, Math.min(nearLadder.bottomY, this.y + climbDir * 175 * dt));
        this.vx = moveDir * this.walkSpeed;
        this.x += this.vx * dt;
        this.onGround = true;

        // Reaching top of ladder -> smoothly release onto upper floor so player walks freely!
        if (this.y <= nearLadder.topY + 2 && !moveInput.down) {
          this.onLadder = false;
          this.y = nearLadder.topY;
          this.vy = 0;
          this.onGround = true;
          this.anim.play(moveDir !== 0 ? 'walk' : 'idle');
          return;
        }
        // Reaching bottom of ladder -> dismount to ground
        if (this.y >= nearLadder.bottomY && (moveInput.down || moveDir !== 0)) {
          this.onLadder = false;
          this.y = nearLadder.bottomY;
          this.vy = 0;
        }
        // Jump off ladder
        if (this.jumpBuffer > 0) {
          this.onLadder = false;
          this.vy = this.jumpVelocity * 0.92;
          this.onGround = false;
          this.jumpBuffer = 0;
          this.audio.playJump();
          return;
        }
        if (climbDir !== 0) this.audio.playLadderStep();
        this.anim.play(climbDir !== 0 ? 'walk' : 'idle');
        this.anim.update(dt);
        return;
      }
    }

    // Horizontal Acceleration / Friction
    if (this.dodgeTimer <= 0) {
      if (moveDir !== 0) {
        if (moveDir !== this.facing && this.onGround && Math.abs(this.vx) < 75) {
          this.turnTimer = 0.16;
        }
        const isReversing = this.vx !== 0 && Math.sign(this.vx) !== moveDir;
        this.facing = moveDir;
        this.vx += moveDir * (isReversing ? this.turnBoost : this.accel) * dt;
        if (Math.abs(this.vx) > targetSpeed) {
          this.vx = Math.sign(this.vx) * Math.max(targetSpeed, Math.abs(this.vx) - 1400 * dt);
        }
      } else {
        if (Math.abs(this.vx) <= this.friction * dt) this.vx = 0;
        else this.vx -= Math.sign(this.vx) * this.friction * dt;
      }
    }

    if (this.onGround) this.coyoteTimer = 0.12;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (activeControl && this.jumpBuffer > 0 && this.coyoteTimer > 0) {
      this.vy = this.jumpVelocity;
      this.onGround = false;
      this.onStairs = false;
      this.coyoteTimer = 0;
      this.jumpBuffer = 0;
      this.audio.playJump();
      this.vfx.emitLandingDust(this.x, this.y);
      this.anim.play('jump', true);
    }

    const apexFactor = (this.jumpHeld && Math.abs(this.vy) < 130) ? 0.84 : 1.0;
    this.vy = Math.min(1100, this.vy + this.gravity * apexFactor * dt);

    const oldY = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // World horizontal bounds & locked gates (segment-safe so sprinting/dodging never tunnels!)
    let maxRight = level.width - 70;
    if (level.gates) {
      for (const g of level.gates) {
        if (!g.unlocked && (this.prevX <= g.x || this.x <= g.x)) {
          maxRight = Math.min(maxRight, g.x - 24);
        }
      }
    }
    if (this.x > maxRight) {
      this.x = maxRight;
      if (this.vx > 0) this.vx = 0;
    }
    this.x = Math.max(60, this.x);

    const wasOnGround = this.onGround;
    this.onGround = false;
    this.onStairs = false;

    // 1. Diagonal Walkable Staircases (Seamless Ground <-> Upper Floor traversal!)
    if (this.vy >= -40 && this.dropThroughTimer <= 0 && level.STAIRS) {
      for (const st of level.STAIRS) {
        const minX = Math.min(st.x0, st.x1);
        const maxX = Math.max(st.x0, st.x1);
        if (this.x < minX - 10 || this.x > maxX + 10) continue;
        const t = Math.max(0, Math.min(1, (this.x - st.x0) / (st.x1 - st.x0)));
        const stairY = st.y0 + (st.y1 - st.y0) * t;
        if (oldY <= stairY + 18 && this.y >= stairY - 12) {
          this.y = stairY;
          this.vy = 0;
          this.onGround = true;
          this.onStairs = true;
          break;
        }
      }
    }

    // 2. Static & Moving Upper-Floor Platforms
    if (!this.onGround && this.vy >= 0 && this.dropThroughTimer <= 0) {
      const allPlats = (level.PLATFORMS || []).concat(level.MOVING_PLATFORMS || []);
      for (const p of allPlats) {
        if (p.x > this.x + 200 || p.x + p.w < this.x - 200) continue;
        if (this.x + 14 > p.x && this.x - 14 < p.x + p.w) {
          if (oldY <= p.y + 12 && this.y >= p.y) {
            this.y = p.y;
            this.vy = 0;
            this.onGround = true;
            if (p.dx) this.x += p.dx;
            break;
          }
        }
      }
    }

    // 3. Primary Ground Contour
    const floorY = level.getGroundYAt(this.x);
    if (this.y >= floorY) {
      this.y = floorY;
      this.vy = 0;
      this.onGround = true;
    }

    // Out-of-bounds / invalid geometry recovery
    if (!Number.isFinite(this.x) || !Number.isFinite(this.y) || this.y > level.viewHeight + 120) {
      this.teleport(checkpointPos.x, checkpointPos.y);
      return;
    }

    if (!wasOnGround && this.onGround) {
      this.landTimer = 0.18;
      const surf = this.getSurfaceAt(this.x, this.y, level);
      this.audio.playLand(surf);
      this.vfx.emitLandingDust(this.x, this.y);
      this.anim.play('land', true);
    }

    // Animation state machine
    if (this.actionClip) {
      this.anim.play(this.actionClip);
    } else if (this.bowState === 'aiming') {
      this.anim.play('bow_aim');
    } else if (!this.onGround) {
      this.anim.play(this.vy < 0 ? 'jump' : 'fall');
    } else if (this.landTimer > 0 && Math.abs(this.vx) < 70) {
      this.anim.play('land');
    } else if (this.turnTimer > 0 && Math.abs(this.vx) > 20) {
      this.anim.play('turn');
    } else if (Math.abs(this.vx) > 275) {
      this.anim.play('run');
    } else if (Math.abs(this.vx) > 15) {
      this.anim.play('walk');
    } else {
      this.anim.play(this.weaponMode === 'bow' ? 'bow_idle' : 'sword_idle');
    }

    this.anim.update(dt, (isRunning) => {
      if (!this.onGround) return;
      const surf = this.getSurfaceAt(this.x, this.y, level);
      this.audio.playFootstep(surf, isRunning);
      this.vfx.emitFootstepDust(this.x, this.y, this.facing, isRunning);
    });
  }
};
