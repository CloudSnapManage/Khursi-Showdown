/* Tiny dependency-free checks. Loaded only with ?test=1. */
import {
  aabb, clamp, comboScale, chipDamage, applyRoundWin, roundWinner,
  timedWinner, meterGain, hashString,
} from "./physics.js";
import { Fighter, MOVES } from "./fighter.js";
import { Stage } from "./stages.js";
import { ROSTER_BY_ID } from "./roster.js";

export async function runTests(ctx) {
  const lines = [];
  let passed = 0;
  let total = 0;
  const assert = (ok, label, detail = "") => {
    total++;
    if (ok) {
      passed++;
      lines.push(`PASS  ${label}`);
    } else {
      lines.push(`FAIL  ${label}${detail ? " — " + detail : ""}`);
    }
  };
  const { game, ui, sound, Art } = ctx;

  /* ---------- pure helpers ---------- */
  assert(aabb({ x: 0, y: 0, w: 10, h: 10 }, { x: 9, y: 9, w: 10, h: 10 }), "AABB overlaps at the corner");
  assert(!aabb({ x: 0, y: 0, w: 10, h: 10 }, { x: 11, y: 0, w: 5, h: 5 }), "AABB rejects a gap");
  assert(clamp(12, 0, 10) === 10 && clamp(-2, 0, 10) === 0, "clamp stays in range");
  assert(comboScale(0) === 1 && comboScale(2) < 1 && comboScale(50) >= 0.34, "combo scaling has a floor");
  assert(chipDamage(100) === 14 && chipDamage(1) === 1, "chip damage is 14% with a minimum of 1");
  assert(meterGain({ damage: 40, blocked: true }).attacker > 0, "blocking still builds some meter");
  assert(meterGain({ damage: 40, parried: true }).defender === 16, "a parry rewards the defender");
  assert(roundWinner(100, 90) === 0 && roundWinner(90, 100) === 1 && roundWinner(10, 10) === -1, "roundWinner handles draws");
  assert(timedWinner({ health: 1 }, { health: 2 }) === 1, "timedWinner picks the health lead");
  assert(hashString("sansad") === hashString("sansad") && hashString("a") !== hashString("b"), "headline hash is deterministic");
  const r1 = applyRoundWin([0, 0], 0);
  const r2 = applyRoundWin(r1.wins, 0);
  assert(!r1.matchOver && r2.matchOver && r2.wins[0] === 2, "best-of-three needs two wins");

  /* ---------- roster ---------- */
  const roster = Object.values(ROSTER_BY_ID);
  assert(roster.length === 8, `roster has eight fighters (${roster.length})`);
  assert(roster.every(f => f.palettes.length === 3), "every fighter has three colour variants");
  assert(roster.every(f => f.special && f.special.name && f.special.type), "every fighter has a named SHAKTI super");
  assert(new Set(roster.map(f => f.special.type)).size === 8, "all eight supers are mechanically distinct");
  assert(roster.every(f => f.name && f.party && f.archetype), "every fighter has original naming");
  assert(roster.every(f => Art.portrait(f, 0).width > 0), "every portrait renders to a canvas");

  /* ---------- stages ---------- */
  for (const id of ["sansad", "maitighar", "pokhara"]) {
    const stage = new Stage(id, true, sound);
    let found = "";
    for (let i = 0; i < 6 && !found; i++) {
      stage.spawn();
      const live = stage.hazards.find(h => h.active);
      if (live) found = live.kind;
      stage.hazards.forEach(h => { h.active = false; });
    }
    assert(!!found, `stage ${id} can spawn a hazard`, found || "none");
    assert(!!Art.stage(id), `stage ${id} has a static backdrop`);
  }

  /* ---------- a live match ---------- */
  const cfg = {
    p1: { def: ROSTER_BY_ID.satta, variant: 0 },
    p2: { def: ROSTER_BY_ID.andolan, variant: 1 },
    stage: "sansad",
    mode: "local",
    difficulty: "normal",
  };
  game.prepareMatch(cfg);
  game.startMatch(cfg);
  game.phase = "fight";
  game.phaseTimer = 0;
  game.introLock = false;
  game.hitstop = 0;
  game.superFlash = 0;
  const p1 = game.fighters[0];
  const p2 = game.fighters[1];
  p1.x = 500; p2.x = 580; p1.facing = 1; p2.facing = -1;
  p1.blocking = false; p2.blocking = false; p2.parryWindow = 0;
  const hp0 = p2.health;
  p1.startMove("light", game);
  p1.attackTimer = MOVES.light.startup;
  const box = p1.getHitbox();
  assert(box && aabb(box, p2.getHurtbox()), "light attack hitbox touches the opponent hurtbox");
  assert(game.resolveStrike(p1, p2) === undefined && p2.health < hp0, "resolveStrike applies light damage");
  assert(p1.meter > 0 && p2.meter > 0, "both fighters gain SHAKTI meter from a hit");
  assert(p1.stats.maxCombo >= 1, "combo counter records a hit");

  p1.hasHit = false;
  p1.state = "attack";
  p1.move = MOVES.heavy;
  p1.attack = MOVES.heavy;
  p1.attackKind = "heavy";
  p1.attackTimer = MOVES.heavy.startup;
  p2.blocking = true;
  p2.state = "block";
  p2.parryWindow = 0;
  const blockedHp = p2.health;
  game.resolveStrike(p1, p2);
  assert(p2.health < blockedHp && blockedHp - p2.health <= 14, "a blocked heavy only deals chip damage");
  assert(p2.blockstun > 0, "blocking applies blockstun");

  p1.hasHit = false;
  p1.state = "attack";
  p1.attackTimer = MOVES.light.startup;
  p1.move = MOVES.light;
  p1.attack = MOVES.light;
  p2.parryWindow = 3;
  p2.blocking = false;
  const parries0 = p2.stats.parries;
  game.resolveStrike(p1, p2);
  assert(p2.stats.parries === parries0 + 1 && p1.hitstun > 0, "a three-frame parry stuns the attacker");

  /* ---------- every super fires without throwing ---------- */
  for (const def of roster) {
    const opp = roster[(roster.indexOf(def) + 1) % roster.length];
    const c = {
      p1: { def, variant: 0 },
      p2: { def: opp, variant: 1 },
      stage: "maitighar",
      mode: "local",
      difficulty: "normal",
    };
    game.prepareMatch(c);
    game.startMatch(c);
    game.phase = "fight";
    game.introLock = false;
    game.hitstop = 0;
    const f = game.fighters[0];
    f.meter = 100;
    let ok = true;
    try {
      game.activateSuper(f);
      game.executeSuper();
      for (let i = 0; i < 12; i++) game.update();
    } catch (err) {
      ok = false;
      lines.push(`        ${def.id}: ${err && err.message}`);
    }
    assert(ok, `${def.special.name} fires cleanly`);
    const active = game.projectiles.some(p => p.active) || game.specialHits.some(s => s.active) || game.counterTimer > 0;
    assert(active || def.special.type === "decree", `${def.special.name} creates an attack`);
    assert(f.stats.supers === 1 || def.special.type === "decree", `${def.special.name} consumes meter and records usage`);
  }

  /* ---------- UI newspaper copy ---------- */
  try {
    game.prepareMatch(cfg);
    game.startMatch(cfg);
    ui.showResult({
      winner: game.fighters[0],
      loser: game.fighters[1],
      score: [2, 1],
      seed: 12345,
    });
    const headline = document.getElementById("paperHeadline").textContent;
    assert(headline.length > 10, "newspaper headline is generated");
    assert(document.getElementById("paperStats").children.length >= 5, "newspaper shows match stats");
    assert(document.getElementById("paperPhoto").width === 800, "winner photo canvas renders");
  } catch (err) {
    assert(false, "newspaper result renders", err && err.message);
  }

  return { lines, passed, total, failed: total - passed };
}
