window.TFT = window.TFT || {};

window.TFT.InputManager = class InputManager {
  constructor() {
    this.keysDown = new Set();
    this.touchState = { left: false, right: false, up: false, down: false, sprint: false };
    this.joyAxis = { x: 0, y: 0, active: false, pointerId: null };
    this.touchSensitivity = 1.0;
    this.touchDetected = false;
    this.keybinds = {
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
      special: 'KeyX',
      switchWeapon: 'Tab'
    };
    this.callbacks = {};
    this.remappingAction = null;
    this.lastActionTime = 0;
    this.gamepadJumpPrev = false;
    this.gamepadInteractPrev = false;
    this.gamepadAtkPrev = false;
    this.gamepadHeavyPrev = false;
    this.gamepadDodgePrev = false;
    this.gamepadBowPrev = false;
    this.gamepadPausePrev = false;

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onBlur = this._resetAll.bind(this);
  }

  attach(callbacks, canvas) {
    this.callbacks = callbacks;
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    window.addEventListener('pointerdown', (ev) => {
      if (ev.pointerType === 'touch' && !this.touchDetected) {
        this.touchDetected = true;
        if (this.callbacks.onTouchDetected) this.callbacks.onTouchDetected();
      }
    }, { passive: true });
    if (canvas) this._bindCanvasMouse(canvas);
    this._bindTouchButtons();
  }

  _bindCanvasMouse(canvas) {
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });
    canvas.addEventListener('mousedown', (e) => {
      if (this.callbacks.onAnyUserGesture) this.callbacks.onAnyUserGesture();
      if (e.button === 0) {
        if (this.callbacks.onMouseBowDown) this.callbacks.onMouseBowDown(e.clientX, e.clientY);
      } else if (e.button === 1) {
        e.preventDefault();
        if (this.callbacks.onBlockStart) this.callbacks.onBlockStart();
      } else if (e.button === 2) {
        e.preventDefault();
        if (this.callbacks.onMouseSwordDown) this.callbacks.onMouseSwordDown(e.clientX, e.clientY, e.shiftKey);
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        if (this.callbacks.onMouseBowUp) this.callbacks.onMouseBowUp(e.clientX, e.clientY);
      } else if (e.button === 1) {
        if (this.callbacks.onBlockEnd) this.callbacks.onBlockEnd();
      }
    });
  }

  setKeybinds(binds) {
    if (binds) this.keybinds = Object.assign({}, this.keybinds, binds);
  }

  startRemap(action, onCaptured) {
    this.remappingAction = { action, onCaptured };
  }

  setTouchSensitivity(val) {
    if (typeof val === 'number' && Number.isFinite(val)) {
      this.touchSensitivity = Math.max(0.6, Math.min(1.5, val));
    }
  }

  _resetAll() {
    this.keysDown.clear();
    this.touchState.left = false;
    this.touchState.right = false;
    this.touchState.up = false;
    this.touchState.down = false;
    this.touchState.sprint = false;
    this.joyAxis = { x: 0, y: 0, active: false, pointerId: null };
    const knob = document.getElementById('touch-joystick-knob');
    if (knob) knob.style.transform = 'translate(-50%, -50%)';
    document.getElementById('touch-joystick')?.classList.remove('active');
    document.querySelectorAll('.touch-btn').forEach(b => b.classList.remove('pressed'));
  }

  _handleKeyDown(e) {
    if (this.remappingAction) {
      e.preventDefault();
      if (e.code !== 'Escape') {
        this.keybinds[this.remappingAction.action] = e.code;
        this.remappingAction.onCaptured(this.remappingAction.action, e.code);
      } else {
        this.remappingAction.onCaptured(null, null);
      }
      this.remappingAction = null;
      return;
    }

    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }

    if (this.callbacks.onAnyUserGesture) this.callbacks.onAnyUserGesture();

    if (e.code === 'Escape' && !e.repeat) {
      if (this.callbacks.onEscape) this.callbacks.onEscape();
      return;
    }
    if (e.code === 'KeyJ' && !e.repeat) { if (this.callbacks.onJournal) this.callbacks.onJournal(); return; }
    if (e.code === 'KeyM' && !e.repeat) { if (this.callbacks.onMap) this.callbacks.onMap(); return; }
    if (e.code === 'KeyI' && !e.repeat) { if (this.callbacks.onInventory) this.callbacks.onInventory(); return; }
    if (e.code === 'KeyK' && !e.repeat) { if (this.callbacks.onSkills) this.callbacks.onSkills(); return; }
    if (e.code === 'F3' && !e.repeat) { if (this.callbacks.onTogglePerf) this.callbacks.onTogglePerf(); return; }
    if ((e.code === 'Tab' || e.code === 'Digit1' || e.code === 'Digit2') && !e.repeat) {
      if (this.callbacks.onSwitchWeapon) {
        const mode = e.code === 'Digit1' ? 'sword' : (e.code === 'Digit2' ? 'bow' : 'toggle');
        this.callbacks.onSwitchWeapon(mode);
      }
      return;
    }
    if ((e.code === 'Digit3' || e.code === 'Digit4' || e.code === 'Digit5' || e.code === 'Digit6' || e.code === 'Digit7') && !e.repeat) {
      if (this.callbacks.onSelectArrow) {
        const map = { Digit3: 'normal', Digit4: 'hydro', Digit5: 'explosive', Digit6: 'fire', Digit7: 'rope' };
        this.callbacks.onSelectArrow(map[e.code]);
      }
      return;
    }
    if ((e.code === this.keybinds.attack || e.code === 'KeyF') && !e.repeat) {
      if (this.callbacks.onAttack) this.callbacks.onAttack();
      return;
    }
    if ((e.code === this.keybinds.heavy || e.code === 'KeyG') && !e.repeat) {
      if (this.callbacks.onHeavyAttack) this.callbacks.onHeavyAttack();
      return;
    }
    if ((e.code === this.keybinds.dodge || e.code === 'KeyC') && !e.repeat) {
      if (this.callbacks.onDodge) this.callbacks.onDodge();
      return;
    }
    if ((e.code === this.keybinds.block || e.code === 'KeyV' || e.code === 'KeyB') && !e.repeat) {
      if (this.callbacks.onBlockStart) this.callbacks.onBlockStart();
      return;
    }
    if ((e.code === this.keybinds.grapple || e.code === 'KeyQ' || e.code === 'KeyH') && !e.repeat) {
      if (this.callbacks.onGrapple) this.callbacks.onGrapple();
      return;
    }
    if ((e.code === this.keybinds.reload || e.code === 'KeyR') && !e.repeat) {
      if (this.callbacks.onReload) this.callbacks.onReload();
      return;
    }
    if ((e.code === this.keybinds.special || e.code === 'KeyX' || e.code === 'KeyT') && !e.repeat) {
      if (this.callbacks.onSpecial) this.callbacks.onSpecial();
      return;
    }

    this.keysDown.add(e.code);

    if (!e.repeat && (e.code === this.keybinds.jump || e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Space')) {
      if (this.callbacks.onJumpPress) this.callbacks.onJumpPress(e.code);
    }
    if (!e.repeat && (e.code === this.keybinds.interact || e.code === 'Enter')) {
      if (e.code === 'Enter' || e.code === this.keybinds.interact) {
        if (this.callbacks.onInteract) this.callbacks.onInteract(e.code);
      }
    }
    if (!e.repeat && (e.code === this.keybinds.drop || e.code === 'ArrowDown')) {
      if (this.callbacks.onDrop) this.callbacks.onDrop();
    }
  }

  _handleKeyUp(e) {
    this.keysDown.delete(e.code);
    if (e.code === this.keybinds.block || e.code === 'KeyV' || e.code === 'KeyB') {
      if (this.callbacks.onBlockEnd) this.callbacks.onBlockEnd();
    }
    if (e.code === this.keybinds.jump || e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Space') {
      if (this.callbacks.onJumpRelease) this.callbacks.onJumpRelease();
    }
  }

  _bindTouchButtons() {
    const joy = document.getElementById('touch-joystick');
    const knob = document.getElementById('touch-joystick-knob');
    const updateJoy = (clientX, clientY) => {
      if (!joy || !knob) return;
      const rect = joy.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = Math.max(18, rect.width * 0.36);
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clampD = Math.min(maxR, dist);
      const ang = Math.atan2(dy, dx);
      const ox = dist > 0 ? Math.cos(ang) * clampD : 0;
      const oy = dist > 0 ? Math.sin(ang) * clampD : 0;
      knob.style.transform = `translate(calc(-50% + ${ox.toFixed(1)}px), calc(-50% + ${oy.toFixed(1)}px))`;

      const nx = (ox / maxR) * this.touchSensitivity;
      const ny = (oy / maxR) * this.touchSensitivity;
      this.joyAxis.x = Math.max(-1, Math.min(1, nx));
      this.joyAxis.y = Math.max(-1, Math.min(1, ny));
      this.touchState.left = this.joyAxis.x < -0.22;
      this.touchState.right = this.joyAxis.x > 0.22;
      this.touchState.sprint = Math.abs(this.joyAxis.x) > 0.68;
      this.touchState.up = this.joyAxis.y < -0.45;
      this.touchState.down = this.joyAxis.y > 0.55;
      if (this.touchState.down && this.callbacks.onDrop) this.callbacks.onDrop();
    };
    const resetJoy = () => {
      this.joyAxis = { x: 0, y: 0, active: false, pointerId: null };
      this.touchState.left = false;
      this.touchState.right = false;
      this.touchState.up = false;
      this.touchState.down = false;
      this.touchState.sprint = false;
      if (knob) knob.style.transform = 'translate(-50%, -50%)';
      if (joy) joy.classList.remove('active');
    };
    if (joy) {
      joy.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.pointerType === 'touch') this.touchDetected = true;
        if (this.callbacks.onAnyUserGesture) this.callbacks.onAnyUserGesture();
        this.joyAxis.active = true;
        this.joyAxis.pointerId = ev.pointerId;
        joy.classList.add('active');
        try { joy.setPointerCapture(ev.pointerId); } catch {}
        updateJoy(ev.clientX, ev.clientY);
      }, { passive: false });
      joy.addEventListener('pointermove', (ev) => {
        if (!this.joyAxis.active || ev.pointerId !== this.joyAxis.pointerId) return;
        ev.preventDefault();
        updateJoy(ev.clientX, ev.clientY);
      }, { passive: false });
      const endJoy = (ev) => {
        if (ev.pointerId !== this.joyAxis.pointerId) return;
        ev.preventDefault();
        try { joy.releasePointerCapture(ev.pointerId); } catch {}
        resetJoy();
      };
      joy.addEventListener('pointerup', endJoy, { passive: false });
      joy.addEventListener('pointercancel', endJoy, { passive: false });
    }

    const bindHoldBtn = (btn, onStart, onEnd) => {
      if (!btn) return;
      let activePid = null;
      btn.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.pointerType === 'touch') this.touchDetected = true;
        activePid = ev.pointerId;
        try { btn.setPointerCapture(ev.pointerId); } catch {}
        if (this.callbacks.onAnyUserGesture) this.callbacks.onAnyUserGesture();
        btn.classList.add('pressed');
        if (onStart) onStart();
      }, { passive: false });
      const end = (ev) => {
        if (activePid !== null && ev.pointerId !== activePid) return;
        ev.preventDefault();
        activePid = null;
        try { btn.releasePointerCapture(ev.pointerId); } catch {}
        btn.classList.remove('pressed');
        if (onEnd) onEnd();
      };
      btn.addEventListener('pointerup', end, { passive: false });
      btn.addEventListener('pointercancel', end, { passive: false });
    };

    const bindTapBtn = (btn, cb) => {
      if (!btn || !cb) return;
      btn.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.pointerType === 'touch') this.touchDetected = true;
        const now = performance.now();
        if (now - this.lastActionTime < 110) return;
        this.lastActionTime = now;
        if (this.callbacks.onAnyUserGesture) this.callbacks.onAnyUserGesture();
        btn.classList.add('pressed');
        cb();
      }, { passive: false });
      const clear = () => btn.classList.remove('pressed');
      btn.addEventListener('pointerup', clear, { passive: true });
      btn.addEventListener('pointercancel', clear, { passive: true });
    };

    bindHoldBtn(document.getElementById('touch-jump'),
      () => this.callbacks.onJumpPress && this.callbacks.onJumpPress('TouchJump'),
      () => this.callbacks.onJumpRelease && this.callbacks.onJumpRelease()
    );
    bindHoldBtn(document.getElementById('touch-bow'),
      () => this.callbacks.onTouchBowStart && this.callbacks.onTouchBowStart(),
      () => this.callbacks.onTouchBowRelease && this.callbacks.onTouchBowRelease()
    );
    bindTapBtn(document.getElementById('touch-interact'), () => this.callbacks.onInteract && this.callbacks.onInteract('TouchE'));
    bindTapBtn(document.getElementById('touch-attack'), () => this.callbacks.onTouchSword && this.callbacks.onTouchSword());
    bindTapBtn(document.getElementById('touch-heavy'), () => this.callbacks.onHeavyAttack && this.callbacks.onHeavyAttack());
    bindTapBtn(document.getElementById('touch-dodge'), () => this.callbacks.onDodge && this.callbacks.onDodge());
    bindTapBtn(document.getElementById('touch-special'), () => this.callbacks.onSpecial && this.callbacks.onSpecial());
    bindTapBtn(document.getElementById('touch-switch'), () => this.callbacks.onSwitchWeapon && this.callbacks.onSwitchWeapon('toggle'));
  }

  pollMoveState() {
    let left = this.touchState.left || this.keysDown.has(this.keybinds.left) || this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft');
    let right = this.touchState.right || this.keysDown.has(this.keybinds.right) || this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight');
    let up = this.touchState.up || this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp');
    let down = this.touchState.down || this.keysDown.has(this.keybinds.drop) || this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown');
    let sprint = this.touchState.sprint || this.keysDown.has(this.keybinds.sprint) || this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight');

    // Standard Gamepad polling (Left Stick + D-Pad + A/B/X/Y/LB/RB/Start)
    if (navigator.getGamepads) {
      const pads = navigator.getGamepads();
      const gp = pads && pads[0];
      if (gp) {
        if (gp.axes[0] < -0.32 || (gp.buttons[14] && gp.buttons[14].pressed)) left = true;
        if (gp.axes[0] > 0.32 || (gp.buttons[15] && gp.buttons[15].pressed)) right = true;
        if (gp.axes[1] < -0.45 || (gp.buttons[12] && gp.buttons[12].pressed)) up = true;
        if (gp.axes[1] > 0.45 || (gp.buttons[13] && gp.buttons[13].pressed)) down = true;
        if (Math.abs(gp.axes[0] || 0) > 0.82 || (gp.buttons[10] && gp.buttons[10].pressed)) sprint = true;

        const jp = Boolean(gp.buttons[0] && gp.buttons[0].pressed);
        if (jp && !this.gamepadJumpPrev && this.callbacks.onJumpPress) this.callbacks.onJumpPress('GamepadA');
        if (!jp && this.gamepadJumpPrev && this.callbacks.onJumpRelease) this.callbacks.onJumpRelease();
        this.gamepadJumpPrev = jp;

        const dp = Boolean(gp.buttons[1] && gp.buttons[1].pressed);
        if (dp && !this.gamepadDodgePrev && this.callbacks.onDodge) this.callbacks.onDodge();
        this.gamepadDodgePrev = dp;

        const atk = Boolean(gp.buttons[2] && gp.buttons[2].pressed);
        if (atk && !this.gamepadAtkPrev && this.callbacks.onTouchSword) this.callbacks.onTouchSword();
        this.gamepadAtkPrev = atk;

        const hvy = Boolean(gp.buttons[3] && gp.buttons[3].pressed);
        if (hvy && !this.gamepadHeavyPrev && this.callbacks.onHeavyAttack) this.callbacks.onHeavyAttack();
        this.gamepadHeavyPrev = hvy;

        const bowBtn = Boolean((gp.buttons[5] && gp.buttons[5].pressed) || (gp.buttons[7] && gp.buttons[7].pressed));
        if (bowBtn && !this.gamepadBowPrev && this.callbacks.onTouchBowStart) this.callbacks.onTouchBowStart();
        if (!bowBtn && this.gamepadBowPrev && this.callbacks.onTouchBowRelease) this.callbacks.onTouchBowRelease();
        this.gamepadBowPrev = bowBtn;

        const ip = Boolean(gp.buttons[4] && gp.buttons[4].pressed);
        if (ip && !this.gamepadInteractPrev && this.callbacks.onInteract) this.callbacks.onInteract('GamepadE');
        this.gamepadInteractPrev = ip;

        const pp = Boolean(gp.buttons[9] && gp.buttons[9].pressed);
        if (pp && !this.gamepadPausePrev && this.callbacks.onEscape) this.callbacks.onEscape();
        this.gamepadPausePrev = pp;
      }
    }
    return { left, right, up, down, sprint };
  }

  clearMovement() {
    this._resetAll();
  }
};
