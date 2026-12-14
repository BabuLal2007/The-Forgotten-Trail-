window.TFT = window.TFT || {};

window.TFT.InputManager = class InputManager {
  constructor() {
    this.keysDown = new Set();
    this.touchState = { left: false, right: false };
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

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onBlur = this._resetAll.bind(this);
  }

  attach(callbacks, canvas) {
    this.callbacks = callbacks;
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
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

  _resetAll() {
    this.keysDown.clear();
    this.touchState.left = false;
    this.touchState.right = false;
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
    const leftBtn = document.getElementById('touch-left');
    const rightBtn = document.getElementById('touch-right');
    const jumpBtn = document.getElementById('touch-jump');
    const intBtn = document.getElementById('touch-interact');

    const bindHold = (btn, prop) => {
      if (!btn) return;
      const start = (ev) => {
        ev.preventDefault();
        if (this.callbacks.onAnyUserGesture) this.callbacks.onAnyUserGesture();
        this.touchState[prop] = true;
        btn.classList.add('pressed');
      };
      const end = (ev) => {
        ev.preventDefault();
        this.touchState[prop] = false;
        btn.classList.remove('pressed');
      };
      btn.addEventListener('touchstart', start, { passive: false });
      btn.addEventListener('touchend', end, { passive: false });
      btn.addEventListener('touchcancel', end, { passive: false });
      btn.addEventListener('mousedown', start);
      btn.addEventListener('mouseup', end);
      btn.addEventListener('mouseleave', end);
    };

    bindHold(leftBtn, 'left');
    bindHold(rightBtn, 'right');

    if (jumpBtn) {
      const startJ = (ev) => {
        ev.preventDefault();
        if (this.callbacks.onAnyUserGesture) this.callbacks.onAnyUserGesture();
        jumpBtn.classList.add('pressed');
        if (this.callbacks.onJumpPress) this.callbacks.onJumpPress('TouchJump');
      };
      const endJ = (ev) => {
        ev.preventDefault();
        jumpBtn.classList.remove('pressed');
        if (this.callbacks.onJumpRelease) this.callbacks.onJumpRelease();
      };
      jumpBtn.addEventListener('touchstart', startJ, { passive: false });
      jumpBtn.addEventListener('touchend', endJ, { passive: false });
      jumpBtn.addEventListener('mousedown', startJ);
      jumpBtn.addEventListener('mouseup', endJ);
    }

    const bindTap = (btn, cb) => {
      if (!btn || !cb) return;
      const trig = (ev) => {
        ev.preventDefault();
        const now = performance.now();
        if (now - this.lastActionTime < 140) return;
        this.lastActionTime = now;
        if (this.callbacks.onAnyUserGesture) this.callbacks.onAnyUserGesture();
        cb();
      };
      btn.addEventListener('touchstart', trig, { passive: false });
      btn.addEventListener('mousedown', trig);
    };
    bindTap(intBtn, () => this.callbacks.onInteract && this.callbacks.onInteract('TouchE'));
    bindTap(document.getElementById('touch-attack'), () => this.callbacks.onAttack && this.callbacks.onAttack());
    bindTap(document.getElementById('touch-dodge'), () => this.callbacks.onDodge && this.callbacks.onDodge());
    bindTap(document.getElementById('touch-switch'), () => this.callbacks.onSwitchWeapon && this.callbacks.onSwitchWeapon('toggle'));
  }

  pollMoveState() {
    let left = this.touchState.left || this.keysDown.has(this.keybinds.left) || this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft');
    let right = this.touchState.right || this.keysDown.has(this.keybinds.right) || this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight');
    let up = this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp');
    let down = this.keysDown.has(this.keybinds.drop) || this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown');
    let sprint = this.keysDown.has(this.keybinds.sprint) || this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight');

    // Optional Gamepad polling
    if (navigator.getGamepads) {
      const pads = navigator.getGamepads();
      const gp = pads && pads[0];
      if (gp) {
        if (gp.axes[0] < -0.35 || (gp.buttons[14] && gp.buttons[14].pressed)) left = true;
        if (gp.axes[0] > 0.35 || (gp.buttons[15] && gp.buttons[15].pressed)) right = true;
        if (gp.axes[1] < -0.4 || (gp.buttons[12] && gp.buttons[12].pressed)) up = true;
        if (gp.axes[1] > 0.4 || (gp.buttons[13] && gp.buttons[13].pressed)) down = true;
        if (gp.buttons[2] && gp.buttons[2].pressed) sprint = true;
        const jp = Boolean(gp.buttons[0] && gp.buttons[0].pressed);
        if (jp && !this.gamepadJumpPrev && this.callbacks.onJumpPress) this.callbacks.onJumpPress();
        if (!jp && this.gamepadJumpPrev && this.callbacks.onJumpRelease) this.callbacks.onJumpRelease();
        this.gamepadJumpPrev = jp;

        const ip = Boolean(gp.buttons[3] && gp.buttons[3].pressed);
        if (ip && !this.gamepadInteractPrev && this.callbacks.onInteract) this.callbacks.onInteract('GamepadE');
        this.gamepadInteractPrev = ip;
      }
    }
    return { left, right, up, down, sprint };
  }

  clearMovement() {
    this._resetAll();
  }
};
