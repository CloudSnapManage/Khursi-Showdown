import { getSave, writeSave } from "./save.js";

const GLOBAL_KEYS = new Set(["Escape", "KeyP", "KeyM", "KeyF", "F3", "Enter", "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

const KEY_NAMES = {
  Left: "←", Right: "→", Up: "↑", Down: "↓",
  Space: "Space", Escape: "Esc", Enter: "Enter", Backspace: "Backspace", Tab: "Tab",
  ShiftLeft: "L-Shift", ShiftRight: "R-Shift", ControlLeft: "L-Ctrl", ControlRight: "R-Ctrl",
  AltLeft: "L-Alt", AltRight: "R-Alt", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/",
  Backslash: "\\", BracketLeft: "[", BracketRight: "]", Minus: "-", Equal: "=", Backquote: "`",
};

export function keyLabel(code) {
  if (!code) return "—";
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Numpad")) return "Num" + code.slice(6);
  return code;
}

export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set();
    this.released = new Set();
    this.virtual = { left: false, right: false, up: false, down: false, light: false, heavy: false, throw: false, parry: false, super: false };
    this.virtualPressed = new Set();
    this.virtualReleased = new Set();
    this.capture = null;
    this.enabled = true;
    this.lastDevice = "keyboard";
    this._bound = false;
  }

  attach() {
    if (this._bound) return;
    this._bound = true;
    window.addEventListener("keydown", this.onKeyDown, { passive: false });
    window.addEventListener("keyup", this.onKeyUp, { passive: false });
    window.addEventListener("blur", () => { this.keys.clear(); this.clearVirtual(); });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { this.keys.clear(); this.clearVirtual(); }
    });
  }

  onKeyDown = (e) => {
    if (this.capture) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const fn = this.captureDone;
      this.capture = null;
      this.captureDone = null;
      if (fn) fn(e.code === "Escape" ? null : e.code);
      return;
    }
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.repeat) {
      if (this._isGameKey(e.code)) e.preventDefault();
      return;
    }
    if (this._isGameKey(e.code)) e.preventDefault();
    this.keys.add(e.code);
    this.pressed.add(e.code);
    this.lastDevice = "keyboard";
  };

  onKeyUp = (e) => {
    if (this._isGameKey(e.code)) e.preventDefault();
    this.keys.delete(e.code);
    this.released.add(e.code);
  };

  _isGameKey(code) {
    if (GLOBAL_KEYS.has(code)) return true;
    const b = getSave().binds;
    return code in b.p1 || code in b.p2 || code === "KeyJ" || code === "KeyK" || code === "KeyL" || code === "KeyU" || code === "KeyI";
  }

  actionFor(player, action) {
    return getSave().binds[player][action];
  }

  held(player, action) {
    if (!this.enabled) return false;
    if (player === "p1" && this.virtual[action]) return true;
    return this.keys.has(this.actionFor(player, action));
  }

  tap(player, action) {
    if (!this.enabled) return false;
    if (player === "p1" && this.virtualPressed.has(action)) return true;
    return this.pressed.has(this.actionFor(player, action));
  }

  release(player, action) {
    if (player === "p1" && this.virtualReleased.has(action)) return true;
    return this.released.has(this.actionFor(player, action));
  }

  globalTap(code) { return this.pressed.has(code); }
  globalHeld(code) { return this.keys.has(code); }

  endFrame() {
    this.pressed.clear();
    this.released.clear();
    this.virtualPressed.clear();
    this.virtualReleased.clear();
  }

  beginCapture(callback) {
    this.capture = true;
    this.captureDone = callback;
  }

  setVirtual(action, down) {
    if (!(action in this.virtual)) return;
    if (down) {
      if (!this.virtual[action]) this.virtualPressed.add(action);
      this.virtual[action] = true;
    } else {
      if (this.virtual[action]) this.virtualReleased.add(action);
      this.virtual[action] = false;
    }
  }

  clearVirtual() {
    for (const k of Object.keys(this.virtual)) this.virtual[k] = false;
    this.virtualPressed.clear();
    this.virtualReleased.clear();
  }
}

export function bindTouch(input, root) {
  if (!root) return;
  const pointers = new Map();
  const release = (action) => input.setVirtual(action, false);
  root.querySelectorAll("[data-touch]").forEach(btn => {
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      const action = btn.dataset.touch;
      pointers.set(e.pointerId, { action, btn });
      btn.setPointerCapture?.(e.pointerId);
      btn.classList.add("held");
      input.setVirtual(action, true);
      input.lastDevice = "touch";
    });
    const up = (e) => {
      const rec = pointers.get(e.pointerId);
      if (!rec) return;
      pointers.delete(e.pointerId);
      rec.btn.classList.remove("held");
      release(rec.action);
    };
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("lostpointercapture", up);
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
  });
  window.addEventListener("blur", () => { pointers.clear(); input.clearVirtual(); });
}

export function isTouchDevice() {
  return (navigator.maxTouchPoints || 0) > 0 || "ontouchstart" in window;
}
