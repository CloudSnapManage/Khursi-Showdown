/* Pure, allocation-light helpers shared by the fight loop and the tests. */

export const STEP = 1 / 60;
export const GRAVITY = 2100;
export const FLOOR_Y = 612;
export const STAGE_LEFT = 86;
export const STAGE_RIGHT = 1194;

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function approach(v, target, amount) {
  if (v < target) return Math.min(v + amount, target);
  if (v > target) return Math.max(v - amount, target);
  return v;
}
export function sign(v) { return v < 0 ? -1 : v > 0 ? 1 : 0; }
export function lerp(a, b, t) { return a + (b - a) * t; }

/** Axis-aligned bounding box overlap. Boxes are {x,y,w,h}. */
export function aabb(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function makeBox(x, y, w, h) { return { x, y, w, h }; }

/** Meter gained by the attacker / defender for a landed hit. */
export function meterGain({ damage, blocked = false, taken = false, parried = false }) {
  if (parried) return { attacker: 0, defender: 16 };
  const d = Math.max(0, damage);
  if (blocked) {
    if (taken) return { attacker: d * 0.18, defender: d * 0.32 };
    return { attacker: d * 0.36, defender: d * 0.16 };
  }
  if (taken) return { attacker: d * 0.62, defender: d * 0.95 };
  return { attacker: d * 0.95, defender: d * 0.62 };
}

/** Damage scaling for a combo of n previous hits. */
export function comboScale(n) {
  if (n <= 0) return 1;
  return Math.max(0.34, Math.pow(0.86, n));
}

export function chipDamage(damage) { return Math.max(1, Math.round(damage * 0.14)); }

/** Best-of-three round bookkeeping. Returns the updated wins array and match over. */
export function applyRoundWin(wins, winnerIndex) {
  const out = [wins[0], wins[1]];
  if (winnerIndex === 0 || winnerIndex === 1) out[winnerIndex] += 1;
  return { wins: out, matchOver: out[0] >= 2 || out[1] >= 2 };
}

export function roundWinner(hp1, hp2) {
  if (hp1 === hp2) return -1;
  return hp1 > hp2 ? 0 : 1;
}

export function timedWinner(f1, f2) {
  if (Math.abs(f1.health - f2.health) < 0.001) return -1;
  return f1.health > f2.health ? 0 : 1;
}

/** A small deterministic hash used for generated newspaper copy. */
export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
