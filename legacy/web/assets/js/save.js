/* Persisted settings and progress. Everything stays on the device. */
const KEY = "sansad-showdown-nepal-v1";

export const DEFAULT_BINDS = {
  p1: { left: "KeyA", right: "KeyD", up: "KeyW", down: "KeyS", light: "KeyJ", heavy: "KeyK", throw: "KeyL", parry: "KeyU", super: "KeyI" },
  p2: { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", light: "Digit1", heavy: "Digit2", throw: "Digit3", parry: "Digit4", super: "Digit5" },
};

export const ACTION_LABELS = {
  left: "Move left", right: "Move right", up: "Jump", down: "Crouch",
  light: "Light attack", heavy: "Heavy attack", throw: "Throw", parry: "Parry", super: "SHAKTI special",
};

const defaults = {
  version: 1,
  music: 35,
  sfx: 70,
  muted: false,
  hazards: true,
  difficulty: "normal",
  reducedMotion: false,
  markers: true,
  touchBig: false,
  touchOpacity: 62,
  debug: false,
  legalSeen: false,
  binds: DEFAULT_BINDS,
  progress: { wins: {}, matches: 0, supers: 0, parries: 0 },
};

let state = null;

function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

function merge(base, extra) {
  const out = clone(base);
  if (!extra || typeof extra !== "object") return out;
  for (const k of Object.keys(out)) {
    if (extra[k] === undefined) continue;
    if (out[k] && typeof out[k] === "object" && !Array.isArray(out[k])) out[k] = merge(out[k], extra[k]);
    else out[k] = extra[k];
  }
  return out;
}

export function loadSave() {
  if (state) return state;
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { stored = null; }
  state = merge(defaults, stored);
  if (!state.binds || typeof state.binds !== "object") state.binds = clone(DEFAULT_BINDS);
  for (const player of ["p1", "p2"]) {
    state.binds[player] = merge(DEFAULT_BINDS[player], state.binds[player]);
  }
  return state;
}

export function getSave() { return state || loadSave(); }

let saveTimer = 0;
export function writeSave(patch) {
  const s = getSave();
  if (patch) Object.assign(s, patch);
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: keep in memory */ }
  return s;
}

export function recordResult(winnerId, stats) {
  const s = getSave();
  s.progress.matches += 1;
  s.progress.wins[winnerId] = (s.progress.wins[winnerId] || 0) + 1;
  s.progress.supers += stats.supers || 0;
  s.progress.parries += stats.parries || 0;
  writeSave();
}

export function resetSave() {
  state = clone(defaults);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
  return state;
}

export function markLegalSeen() {
  const s = getSave();
  s.legalSeen = true;
  writeSave();
}

export function showLegalAgain() {
  const s = getSave();
  s.legalSeen = false;
  writeSave();
}
