import { DEFAULT_KEYBINDS } from './Constants.js';

export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.justPressed = new Set();
    this.mouseButtons = new Set();
    this.mouseJustPressed = new Set();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheelDelta = 0;
    this.pointerLocked = false;
    this.keybinds = { ...DEFAULT_KEYBINDS };
    this.enabled = false;
    this.onPointerLockChange = null;
    this.onKeyDownHook = null;

    this._handleKeyDown = this._handleKeyDown.bind(this);
    this._handleKeyUp = this._handleKeyUp.bind(this);
    this._handleMouseDown = this._handleMouseDown.bind(this);
    this._handleMouseUp = this._handleMouseUp.bind(this);
    this._handleMouseMove = this._handleMouseMove.bind(this);
    this._handleWheel = this._handleWheel.bind(this);
    this._handlePointerLock = this._handlePointerLock.bind(this);
    this._handleContextMenu = (e) => e.preventDefault();
    this._handleBlur = () => this.resetStates();

    window.addEventListener('keydown', this._handleKeyDown);
    window.addEventListener('keyup', this._handleKeyUp);
    window.addEventListener('mousedown', this._handleMouseDown);
    window.addEventListener('mouseup', this._handleMouseUp);
    window.addEventListener('mousemove', this._handleMouseMove);
    window.addEventListener('wheel', this._handleWheel, { passive: true });
    window.addEventListener('blur', this._handleBlur);
    document.addEventListener('pointerlockchange', this._handlePointerLock);
    this.canvas.addEventListener('contextmenu', this._handleContextMenu);
  }

  setKeybinds(binds) {
    this.keybinds = { ...DEFAULT_KEYBINDS, ...(binds || {}) };
  }

  requestPointerLock() {
    if (document.pointerLockElement !== this.canvas) {
      try {
        const res = this.canvas.requestPointerLock?.();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      } catch {
        // Ignore pointer lock rejection (e.g., rapid unlock/relock)
      }
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }
  }

  resetStates() {
    this.keys.clear();
    this.justPressed.clear();
    this.mouseButtons.clear();
    this.mouseJustPressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheelDelta = 0;
  }

  endFrame() {
    this.justPressed.clear();
    this.mouseJustPressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheelDelta = 0;
  }

  isKeyDown(code) {
    return this.keys.has(code);
  }

  isActionDown(action) {
    const code = this.keybinds[action];
    return code ? this.keys.has(code) : false;
  }

  wasActionPressed(action) {
    const code = this.keybinds[action];
    return code ? this.justPressed.has(code) : false;
  }

  wasKeyPressed(code) {
    return this.justPressed.has(code);
  }

  isMouseDown(button) {
    return this.mouseButtons.has(button);
  }

  wasMousePressed(button) {
    return this.mouseJustPressed.has(button);
  }

  consumeMouseDelta() {
    const dx = this.mouseDX;
    const dy = this.mouseDY;
    this.mouseDX = 0;
    this.mouseDY = 0;
    return { dx, dy };
  }

  consumeWheel() {
    const w = this.wheelDelta;
    this.wheelDelta = 0;
    return w;
  }

  _handleKeyDown(e) {
    if (this.onKeyDownHook && this.onKeyDownHook(e)) {
      return;
    }
    if (!this.enabled) return;
    if (e.code === 'Space' || e.code === 'F3' || e.code === 'Tab') {
      e.preventDefault();
    }
    if (e.repeat) return; // Ignore auto-repeat so holding Space never counts as multiple taps
    if (!this.keys.has(e.code)) {
      this.justPressed.add(e.code);
    }
    this.keys.add(e.code);
  }

  _handleKeyUp(e) {
    this.keys.delete(e.code);
  }

  _handleMouseDown(e) {
    if (!this.enabled) return;
    if (!this.pointerLocked) {
      if (e.target === this.canvas) {
        this.requestPointerLock();
      }
      return;
    }
    if (!this.mouseButtons.has(e.button)) {
      this.mouseJustPressed.add(e.button);
    }
    this.mouseButtons.add(e.button);
  }

  _handleMouseUp(e) {
    this.mouseButtons.delete(e.button);
  }

  _handleMouseMove(e) {
    if (!this.enabled || !this.pointerLocked) return;
    // Guard against huge browser spikes on pointer lock acquisition
    if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return;
    this.mouseDX += e.movementX;
    this.mouseDY += e.movementY;
  }

  _handleWheel(e) {
    if (!this.enabled || !this.pointerLocked) return;
    this.wheelDelta += Math.sign(e.deltaY);
  }

  _handlePointerLock() {
    this.pointerLocked = document.pointerLockElement === this.canvas;
    if (!this.pointerLocked) {
      this.mouseButtons.clear();
      this.keys.clear();
    }
    if (this.onPointerLockChange) {
      this.onPointerLockChange(this.pointerLocked);
    }
  }

  dispose() {
    window.removeEventListener('keydown', this._handleKeyDown);
    window.removeEventListener('keyup', this._handleKeyUp);
    window.removeEventListener('mousedown', this._handleMouseDown);
    window.removeEventListener('mouseup', this._handleMouseUp);
    window.removeEventListener('mousemove', this._handleMouseMove);
    window.removeEventListener('wheel', this._handleWheel);
    window.removeEventListener('blur', this._handleBlur);
    document.removeEventListener('pointerlockchange', this._handlePointerLock);
    this.canvas.removeEventListener('contextmenu', this._handleContextMenu);
  }
}
