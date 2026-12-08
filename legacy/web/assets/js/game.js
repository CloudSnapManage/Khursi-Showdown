/* The fight engine: fixed 60 Hz simulation, interpolated canvas rendering. */
import { STEP, GRAVITY, FLOOR_Y, STAGE_LEFT, STAGE_RIGHT, clamp, comboScale, roundWinner, timedWinner, aabb } from "./physics.js";
import { Fighter, MOVES } from "./fighter.js";
import { Stage } from "./stages.js";
import { CpuBrain } from "./ai.js";
import { Art } from "./art.js";
import { getSave } from "./save.js";
import { SHOUTS } from "./roster.js";

const PLAYER1_X = 380;
const PLAYER2_X = 900;
const ROUND_SECONDS = 99;

function makeParticle() {
  return { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 4, color: "#fff", grav: 1, kind: "spark", rot: 0, spin: 0 };
}
function makeNumber() {
  return { active: false, x: 0, y: 0, vy: 0, life: 0, value: 0, color: "#fff", size: 26 };
}
function makeProjectile() {
  return { active: false, kind: "", owner: null, x: 0, y: 0, vx: 0, vy: 0, w: 40, h: 40, life: 0, delay: 0,
    damage: 30, hitstun: 20, blockstun: 10, kb: 100, vyKb: 0, hitstop: 4, stun: 0, color: "#ffd23f", once: true, hit: false,
    grav: 0, spin: 0, rot: 0, unblockable: false, trail: 0 };
}
function makeSpecialHit() {
  return { active: false, kind: "", owner: null, x: 0, y: 0, w: 100, h: 120, delay: 0, life: 0, damage: 40,
    hitstun: 30, kb: 100, vy: 0, color: "#ffd23f", done: false, label: "", follow: false, timer: 0 };
}

export class Game {
  constructor(canvas, sound, input, ui = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.sound = sound;
    this.input = input;
    this.ui = ui;
    this.W = 1280;
    this.H = 720;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.inMatch = false;
    this.matchOver = false;
    this.paused = false;
    this.pausedModal = false;
    this.debug = getSave().debug;
    this.reducedMotion = getSave().reducedMotion;
    this.showMarkers = getSave().markers !== false;
    this.fighters = [];
    this.config = null;
    this.stage = null;
    this.brain = null;
    this.particles = Array.from({ length: 340 }, makeParticle);
    this.numbers = Array.from({ length: 30 }, makeNumber);
    this.projectiles = Array.from({ length: 56 }, makeProjectile);
    this.specialHits = Array.from({ length: 28 }, makeSpecialHit);
    this.particleCursor = 0;
    this.numberCursor = 0;
    this.projectileCursor = 0;
    this.specialCursor = 0;
    this.shake = 0;
    this.hitstop = 0;
    this.superFlash = 0;
    this.superUser = null;
    this.superType = "";
    this.superName = "";
    this.superShout = "";
    this.counterFighter = null;
    this.counterTimer = 0;
    this.phase = "idle";
    this.phaseTimer = 0;
    this.introLock = false;
    this.round = 1;
    this.wins = [0, 0];
    this.timerFrames = ROUND_SECONDS * 60;
    this.lastSecond = -1;
    this.calloutData = { text: "", sub: "", color: "#ffd23f", t: 0, max: 90, size: 84 };
    this.koWinner = -1;
    this.matchWinner = -1;
    this.resultShown = false;
    this.comboFlash = [0, 0];
    this.healthGhost = [1, 1];
    this.frameCount = 0;
    this.slowTick = 0;
    this.lastTs = 0;
    this.time = 0;
    this.loading = true;
    this.loadProgress = 0;
    this.hazardThreat = null;
    this.demoFighters = [];
    this.resize();
    this.drawLoading();
    window.addEventListener("resize", () => this.resize());
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.dpr = dpr;
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
  }

  setLoading(p) { this.loadProgress = p; if (this.loading) this.drawLoading(); }
  ready() { this.loading = false; }

  drawLoading() {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = "#120a06";
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = "#ffe9b8";
    ctx.font = "400 64px 'Teko', Impact, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SANSAD SHOWDOWN", 640, 330);
    ctx.fillStyle = "#c2a988";
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText("Loading neta assets…", 640, 380);
    ctx.fillStyle = "#2a170a";
    ctx.fillRect(430, 408, 420, 10);
    ctx.fillStyle = "#ffb43a";
    ctx.fillRect(430, 408, 420 * clamp(this.loadProgress, 0, 1), 10);
    ctx.textAlign = "left";
  }

  setupDemo() {
    if (this.demoFighters.length) return;
    const { ROSTER } = window.__SSN_ROSTER__ || {};
    if (!ROSTER) return;
    this.demoFighters = [];
  }

  /* ---------- match lifecycle ---------- */
  prepareMatch(config) {
    this.config = config;
    this.matchOver = false;
    this.resultShown = false;
    this.paused = false;
    this.pausedModal = false;
    this.wins = [0, 0];
    this.round = 1;
    this.fighters = [
      new Fighter(config.p1.def, config.p1.variant, "p1", PLAYER1_X, 1),
      new Fighter(config.p2.def, config.p2.variant, "p2", PLAYER2_X, -1, { cpu: config.mode === "cpu", level: config.difficulty }),
    ];
    this.brain = config.mode === "cpu" ? new CpuBrain(config.difficulty) : null;
    this.stage = new Stage(config.stage, getSave().hazards, this.sound);
    this.clearTransient();
    this.phase = "preview";
    this.phaseTimer = 0;
    this.healthGhost = [1, 1];
    this.inMatch = false;
    this.introLock = true;
    this.calloutData.t = 0;
    this.render(0, 0);
  }

  startMatch(config) {
    if (config) this.prepareMatch(config);
    this.inMatch = true;
    this.matchOver = false;
    this.resultShown = false;
    this.wins = [0, 0];
    this.round = 1;
    this.fighters[0].stats = { damageDealt: 0, damageTaken: 0, maxCombo: 0, supers: 0, parries: 0, hits: 0 };
    this.fighters[1].stats = { damageDealt: 0, damageTaken: 0, maxCombo: 0, supers: 0, parries: 0, hits: 0 };
    this.fighters[0].meter = 0;
    this.fighters[1].meter = 0;
    this.startRound(1);
  }

  startRound(n) {
    this.round = n;
    this.phase = "intro";
    this.phaseTimer = 0;
    this.introLock = true;
    this.timerFrames = ROUND_SECONDS * 60;
    this.lastSecond = ROUND_SECONDS;
    this.fighters[0].startX = PLAYER1_X;
    this.fighters[1].startX = PLAYER2_X;
    this.fighters[0].startFacing = 1;
    this.fighters[1].startFacing = -1;
    for (const f of this.fighters) {
      f.resetRound();
    }
    this.counterFighter = null; this.counterTimer = 0;
    this.clearTransient();
    this.stage.reset();
    this.stage.setHazards(getSave().hazards);
    this.callout(`ROUND ${n}`, `राउन्ड ${n}`, "#ffd23f", 92);
    this.sound?.play("bell", 0.8);
    this.render(0, 0);
  }

  clearTransient() {
    for (const p of this.particles) p.active = false;
    for (const n of this.numbers) n.active = false;
    for (const p of this.projectiles) p.active = false;
    for (const s of this.specialHits) s.active = false;
    this.shake = 0; this.hitstop = 0; this.superFlash = 0;
    this.comboFlash = [0, 0];
  }

  quitToHome() {
    this.inMatch = false;
    this.matchOver = false;
    this.paused = false;
    this.pausedModal = false;
    this.phase = "idle";
    this.introLock = true;
    this.projectiles.forEach(p => p.active = false);
    this.specialHits.forEach(s => s.active = false);
  }

  finishMatch() { this.matchOver = true; }

  rematch() {
    if (!this.config) return;
    this.ui?.show("fight");
    this.ui?.updateTouchMode(true);
    this.startMatch(this.config);
  }

  pause() {
    if (!this.inMatch || this.matchOver) return;
    this.paused = true;
    this.pausedModal = true;
    this.ui?.onPauseChanged(true);
    this.sound?.play("back", 0.8);
  }

  resume() {
    if (!this.inMatch) return;
    this.paused = false;
    this.pausedModal = false;
    this.ui?.onPauseChanged(false);
    this.canvas?.focus({ preventScroll: true });
  }

  togglePause() {
    if (!this.inMatch || this.matchOver) return;
    if (this.paused) this.resume(); else this.pause();
  }

  /* ---------- simulation ---------- */
  update() {
    this.frameCount++;
    if (this.loading) return;
    const save = getSave();
    this.reducedMotion = save.reducedMotion;
    this.showMarkers = save.markers !== false;
    if (this.superFlash > 0) {
      this.superFlash--;
      this.updateEffects(0.4);
      if (this.superFlash === 0) this.executeSuper();
      return;
    }
    if (!this.inMatch || this.paused) return;
    if (this.hitstop > 0) {
      this.hitstop--;
      this.updateEffects(0.25);
      return;
    }
    if (this.phase === "ko") {
      this.phaseTimer++;
      this.shake *= 0.94;
      this.updateEffects(0.5);
      this.updateProjectiles(0.35);
      this.slowTick++;
      if (this.slowTick % 3 === 0) {
        for (const f of this.fighters) f.update(this, this.idleControls(f));
        this.stage.update(this.fighters, this);
        this.checkProjectileHits();
      }
      if (this.phaseTimer >= 100) this.finishRound(this.koWinner >= 0 ? this.koWinner : roundWinner(this.fighters[0].health, this.fighters[1].health));
      return;
    }
    if (this.phase === "intro") {
      this.phaseTimer++;
      if (this.phaseTimer === 56) this.callout("THE FLOOR IS YOURS", "मंच तपाईंको हो", "#fff3dc", 70);
      if (this.phaseTimer === 132) { this.callout("FIGHT!", "लड!", "#ffd23f", 104); this.sound?.play("bell", 0.6); }
      if (this.phaseTimer >= 156) { this.phase = "fight"; this.introLock = false; this.phaseTimer = 0; }
      this.updateEffects(0.6);
      return;
    }
    if (this.phase === "roundOver" || this.phase === "matchEnd") {
      this.phaseTimer++;
      this.updateEffects(0.8);
      this.stage.update(this.fighters, this);
      if (this.phase === "roundOver" && this.phaseTimer >= 105) {
        if (this.matchOver) this.phase = "matchEnd";
        else this.startRound(this.round + 1);
        this.phaseTimer = 0;
      }
      if (this.phase === "matchEnd" && this.phaseTimer >= 48 && !this.resultShown) {
        this.resultShown = true;
        this.showResult();
      }
      return;
    }
    if (this.phase === "preview" || this.phase === "idle") {
      this.updateEffects(1);
      return;
    }
    if (this.phase !== "fight") return;

    // main fight tick
    this.phaseTimer++;
    this.shake *= 0.92;
    if (this.calloutData.t > 0) this.calloutData.t--;
    if (this.comboFlash[0] > 0) this.comboFlash[0]--;
    if (this.comboFlash[1] > 0) this.comboFlash[1]--;
    if (this.counterTimer > 0) {
      this.counterTimer--;
      if (this.counterFighter) {
        this.counterFighter.counterReady = this.counterTimer;
        if (this.counterTimer === 0) {
          this.spawnSpecialHit("shock", this.counterFighter, { x: this.counterFighter.x + this.counterFighter.facing * 160, y: FLOOR_Y - 80, w: 180, h: 140, damage: 70, hitstun: 30, kb: 200, color: "#ffd23f", delay: 0, life: 20, label: "ROYAL DECREE" });
          this.counterFighter = null;
        }
      }
    }

    // timer
    this.timerFrames--;
    this.hazardThreat = this.stage.threat();
    const secs = Math.ceil(this.timerFrames / 60);
    if (secs !== this.lastSecond) {
      this.lastSecond = secs;
      if (secs <= 10 && secs > 0) this.sound?.play("tick", 0.7);
    }
    if (this.timerFrames <= 0) {
      this.timeOut();
      return;
    }

    // fighters
    const p1 = this.fighters[0], p2 = this.fighters[1];
    const c1 = this.humanControls("p1", p1);
    const c2 = this.fighters[1].isCPU ? this.cpuControls(p2, p1) : this.humanControls("p2", p2);

    if (this.fighters[1].isCPU && this.brain) this.brain.update(p2, p1, this);
    this.fighters.forEach(f => { f.throwCooldown = Math.max(0, f.throwCooldown); });
    this.tryPlayerAttacks(p1, c1, p2, "p1", 0);
    this.tryPlayerAttacks(p2, c2, p1, this.fighters[1].isCPU ? "cpu" : "p2", 1);
    p1.update(this, c1);
    p2.update(this, c2);

    // resolve active strike hitboxes
    this.resolveStrike(p1, p2);
    this.resolveStrike(p2, p1);

    this.stage.update(this.fighters, this);
    this.updateProjectiles(1);
    this.updateSpecialHits();
    this.checkProjectileHits();
    this.updateEffects(1);
    this.updateHealthGhost();

    if (this.fighters[0].health <= 0 || this.fighters[1].health <= 0) {
      // onKO already switched phase
    }
    // round end by knock out handled in onKO
    if (this.calloutData.t > 0) this.calloutData.t--;
  }

  updateHealthGhost() {
    for (let i = 0; i < 2; i++) {
      const target = clamp(this.fighters[i].health / this.fighters[i].maxHealth, 0, 1);
      if (target < this.healthGhost[i]) this.healthGhost[i] = Math.max(target, this.healthGhost[i] - 0.0035);
      else this.healthGhost[i] = target;
    }
  }

  idleControls(f) {
    return { left: false, right: false, up: false, down: false, light: false, heavy: false, throw: false, parry: false, super: false };
  }

  humanControls(player, f) {
    const c = {
      left: this.input.held(player, "left"),
      right: this.input.held(player, "right"),
      up: this.input.held(player, "up"),
      down: this.input.held(player, "down"),
      light: this.input.tap(player, "light"),
      heavy: this.input.tap(player, "heavy"),
      throw: this.input.tap(player, "throw"),
      parry: this.input.tap(player, "parry"),
      super: this.input.tap(player, "super"),
    };
    return c;
  }

  cpuControls(f, opp) {
    const b = this.brain;
    return {
      left: b.controls.left, right: b.controls.right, up: b.controls.up, down: b.controls.down,
      light: b.pressed.light, heavy: b.pressed.heavy, throw: b.pressed.throw, parry: b.pressed.parry, super: b.pressed.super,
    };
  }

  tryPlayerAttacks(f, c, opp, which, index) {
    if (this.introLock || f.ko) return;
    const pressed = which === "cpu"
      ? (a) => this.brain.pressed[a] || false
      : (a) => this.input.tap(which, a);
    const toward = f.facing === 1 ? c.right : c.left;
    const playerInput = (action) => {
      if (action === "forward") return toward;
      if (action === "down") return c.down;
      return pressed(action);
    };
    f.tryAttack(this, playerInput, opp);
    if (this.brain && which === "cpu") {
      // consume edges after use
      for (const k of Object.keys(this.brain.pressed)) this.brain.pressed[k] = false;
    }
  }

  resolveStrike(attacker, defender) {
    if (attacker.state !== "attack" || attacker.hasHit || !attacker.move) return;
    if (attacker.ko || defender.ko) return;
    const hb = attacker.getHitbox();
    if (!hb) return;
    const target = defender.getHurtbox();
    if (!aabb(hb, target)) return;
    attacker.hasHit = true;
    const res = defender.takeHit(hb.move, attacker, this);
    if (res.outcome === "miss") attacker.hasHit = false;
    if (res.outcome === "hit") {
      attacker.combo = (attacker.combo || 0) + 1;
      attacker.comboTimer = 72;
      attacker.stats.maxCombo = Math.max(attacker.stats.maxCombo, attacker.combo);
      this.comboFlash[attacker.index] = 48;
    }
    this.spawnImpact(defender.x, defender.y - 110, res.outcome === "block" ? "#9bd7ff" : res.outcome === "parry" ? "#fff3dc" : "#ffd23f", res.outcome === "hit" ? 15 : 8);
  }

  /* ---------- callbacks from Fighter ---------- */
  onHit(target, attacker, move, damage) {
    const mg = { a: 0, b: 0 };
    mg.a = move.meter || 8;
    attacker.addMeter(mg.a);
    target.addMeter(mg.a * 0.62);
    this.hitstop = Math.max(this.hitstop, move.hitstop || 5);
    this.shake = Math.max(this.shake, this.reducedMotion ? 2 : (move.hitstop >= 6 ? 11 : 6));
    this.spawnBurst(target.x, target.y - 110, "#ffd23f", 14);
    this.spawnBurst(target.x, target.y - 110, "#ff6b35", 6);
    this.addDamageNumber(target.x, target.y - 170, damage, "#ffd23f");
    this.sound?.play(move.sound === "heavy" ? "heavy" : "light", 1);
    if (attacker.combo >= 2) this.comboFlash[attacker.index] = 52;
    this.flashText(attacker, move);
    if (target.health <= 0) this.sound?.play("ko", 1);
  }

  flashText(attacker, move) {
    if (Math.random() < 0.4) {
      const names = attacker.def.moves;
      const name = move.kind === "heavy" || move.kind === "launcher" ? names.heavy : move.kind === "throw" ? names.throw : names.light;
      this.callout(name.toUpperCase(), "", "#fff3dc", 30, 42);
    }
  }

  onBlock(target, attacker, move, chip) {
    attacker.addMeter(4);
    target.addMeter(9);
    this.hitstop = Math.max(this.hitstop, 3);
    this.shake = Math.max(this.shake, this.reducedMotion ? 1 : 3);
    this.spawnBurst(target.x + (attacker.facing * -18), target.y - 100, "#9bd7ff", 8);
    this.addDamageNumber(target.x, target.y - 155, chip, "#9bd7ff");
    this.sound?.play("block", 0.9);
  }

  onParry(parrier, attacker) {
    this.hitstop = Math.max(this.hitstop, 10);
    this.shake = Math.max(this.shake, this.reducedMotion ? 2 : 9);
    this.spawnBurst(parrier.x, parrier.y - 110, "#fff3dc", 24);
    this.spawnBurst(parrier.x, parrier.y - 110, "#ffd23f", 12);
    this.callout("PARRY!", "प्यारी!", "#fff3dc", 66, 70);
    this.sound?.play("parry", 1.2);
  }

  onArmor(fighter, attacker) {
    this.hitstop = Math.max(this.hitstop, 8);
    this.shake = Math.max(this.shake, 7);
    this.spawnBurst(fighter.x, fighter.y - 100, "#ffd23f", 20);
    this.callout("ROYAL DECREE", "शाही आदेश!", "#ffd23f", 56, 70);
    this.sound?.play("parry", 1);
    if (this.counterFighter === fighter) {
      this.spawnSpecialHit("shock", fighter, { x: fighter.x + fighter.facing * 190, y: FLOOR_Y - 80, w: 200, h: 150, damage: 90, hitstun: 34, kb: 240, color: "#ffd23f", delay: 0, life: 18, label: "ROYAL DECREE" });
      this.counterFighter = null;
      this.counterTimer = 0;
    }
  }

  onKO(f) {
    if (this.phase === "ko" || this.phase === "roundOver" || this.matchOver) return;
    this.phase = "ko";
    this.phaseTimer = 0;
    this.koWinner = f.index === 0 ? 1 : 0;
    this.callout("KO!", "नकआउट!", "#ffd23f", 132, 90);
    this.sound?.play("ko", 1);
    this.shake = this.reducedMotion ? 4 : 18;
    this.hitstop = 12;
    this.superFlash = 0;
  }

  timeOut() {
    const winner = timedWinner(this.fighters[0], this.fighters[1]);
    if (winner === -1) {
      this.callout("DRAW!", "बराबर!", "#fff3dc", 92, 80);
      this.phase = "roundOver";
      this.phaseTimer = 0;
      this.matchOver = false;
    } else {
      this.finishRound(winner, true);
    }
  }

  finishRound(winnerIndex, byTime = false) {
    if (this.phase === "roundOver" || this.phase === "matchEnd") return;
    if (winnerIndex === 0 || winnerIndex === 1) {
      this.wins[winnerIndex]++;
      this.wins = [...this.wins];
      const w = this.fighters[winnerIndex];
      const l = this.fighters[1 - winnerIndex];
      if (!w.ko) { w.state = "win"; w.expression = "shout"; }
      if (l.ko) l.state = "ko";
      const perfect = winnerIndex >= 0 && w.health >= w.maxHealth;
      if (perfect) this.callout("FLAWLESS!", "निर्दोष!", "#ffd23f", 86, 80);
      else this.callout(byTime ? "TIME!" : "ROUND WON", byTime ? "समय सकियो!" : "राउन्ड जित!", "#ffd23f", 76, 80);
      if (this.wins[0] >= 2 || this.wins[1] >= 2) {
        this.matchOver = true;
        this.matchWinner = this.wins[0] >= 2 ? 0 : 1;
        this.phase = "matchEnd";
        this.phaseTimer = 0;
        this.callout("MATCH WON", "म्याच जित!", "#ffd23f", 96, 120);
        this.sound?.play("crowd", 1);
      } else {
        this.phase = "roundOver";
        this.phaseTimer = 0;
      }
    } else {
      this.callout("DRAW ROUND", "बराबर", "#fff3dc", 70, 70);
      this.phase = "roundOver";
      this.phaseTimer = 0;
    }
    this.sound?.play("crowd", 0.8);
  }

  showResult() {
    const winnerIndex = this.matchWinner >= 0 ? this.matchWinner : this.wins[0] >= this.wins[1] ? 0 : 1;
    const winner = this.fighters[winnerIndex];
    const loser = this.fighters[1 - winnerIndex];
    this.ui?.showResult({
      winner, loser, score: [this.wins[0], this.wins[1]],
      seed: (winner.def.id.charCodeAt(0) * 977 + this.wins[0] * 31 + this.wins[1] * 17 + Math.floor(Math.random() * 1000)),
    });
  }

  /* ---------- specials ---------- */
  activateSuper(f) {
    if (!f.fullMeter || this.superFlash > 0) return;
    f.meter = 0;
    f.stats.supers++;
    f.state = "super";
    f.stateTimer = 0;
    f.attack = null;
    f.blocking = false;
    f.invuln = 100;
    this.superUser = f;
    this.superType = f.def.special.type;
    this.superName = f.def.special.name;
    this.superShout = f.def.special.shout;
    this.superFlash = 70;
    this.sound?.play("super", 1.2);
    this.callout(f.def.special.name.toUpperCase(), f.def.special.shout, "#ffd23f", 56, 90);
  }

  executeSuper() {
    const f = this.superUser;
    if (!f || !this.inMatch) return;
    const opp = this.opponentOf(f);
    f.state = "idle";
    f.invuln = 70;
    f.vx = 0;
    this.shake = this.reducedMotion ? 2 : 12;
    switch (this.superType) {
      case "collapse": {
        for (let i = 0; i < 5; i++) {
          this.spawnProjectile("mp", f, {
            x: f.x - f.facing * 40 - i * 8, y: FLOOR_Y - 130,
            vx: f.facing * (280 + i * 18), vy: -60, delay: i * 7, life: 150, w: 38, h: 58,
            damage: 22, hitstun: 38, kb: 40, hitstop: 2, color: f.def.partyColor, stun: true,
          });
        }
        this.callout("DEFECTION WAVE", "दल त्याग!", "#ffd23f", 44, 70);
        break;
      }
      case "rush": {
        const targetX = opp.x - f.facing * 66;
        f.x = clamp(targetX, STAGE_LEFT + 30, STAGE_RIGHT - 30);
        f.facing = opp.x > f.x ? 1 : -1;
        for (let i = 0; i < 5; i++) {
          this.spawnSpecialHit("rush", f, {
            x: opp.x, y: FLOOR_Y - 130, w: 100, h: 150, delay: i * 7, life: 14,
            damage: i === 4 ? 54 : 32, hitstun: i === 4 ? 38 : 18, kb: i === 4 ? 250 : 30,
            color: "#ff6b35", follow: true, label: "PEOPLE'S WAR RUSH",
          });
        }
        this.shake = this.reducedMotion ? 2 : 14;
        break;
      }
      case "flip": {
        const ox = opp.x;
        opp.x = clamp(f.x, STAGE_LEFT + 40, STAGE_RIGHT - 40);
        f.x = clamp(ox, STAGE_LEFT + 40, STAGE_RIGHT - 40);
        f.facing = opp.x > f.x ? 1 : -1;
        opp.facing = f.x > opp.x ? 1 : -1;
        this.spawnBurst(f.x, f.y - 100, "#ffd23f", 20);
        this.spawnProjectile("alliance", f, {
          x: f.x + f.facing * 40, y: FLOOR_Y - 130, vx: f.facing * 520, vy: 0, delay: 6, life: 160,
          w: 64, h: 64, damage: 150, hitstun: 30, kb: 280, hitstop: 8, color: "#d4a72c",
        });
        this.callout("ALLIANCE FLIP", "गठबन्धन पल्टियो!", "#ffd23f", 50, 80);
        break;
      }
      case "barrage": {
        for (let i = 0; i < 4; i++) {
          this.spawnProjectile("mic", f, {
            x: f.x + f.facing * 50, y: FLOOR_Y - 180 + (i % 2) * 46, vx: f.facing * 660, vy: 0,
            delay: i * 8, life: 130, w: 46, h: 46, damage: 38, hitstun: 22, kb: 110, hitstop: 4,
            color: "#3b82f6",
          });
        }
        this.callout("BREAKING NEWS", "तपाईं हेर्दै हुनुहुन्छ!", "#ffd23f", 44, 80);
        break;
      }
      case "swarm": {
        for (let i = 0; i < 8; i++) {
          const fromLeft = i % 2 === 0;
          this.spawnProjectile("crowd", f, {
            x: fromLeft ? -40 : 1320, y: FLOOR_Y - 70 - (i % 3) * 28,
            vx: (fromLeft ? 1 : -1) * (250 + i * 14), vy: 0, delay: i * 6, life: 170, w: 48, h: 56,
            damage: 24, hitstun: 42, kb: 60, hitstop: 2, color: "#22c55e", stun: true,
          });
        }
        this.callout("GEN-Z SATYAGRAHA", "नयाँ पुस्ता!", "#ffd23f", 44, 80);
        break;
      }
      case "decree": {
        this.counterFighter = f;
        this.counterTimer = 110;
        f.superArmor = 120;
        f.counterReady = 110;
        f.state = "idle";
        f.attackKind = "counter";
        f.attackTimer = 0;
        f.move = null;
        f.hasHit = true;
        this.spawnBurst(f.x, f.y - 100, "#ffd23f", 26);
        this.callout("ROYAL DECREE", "शाही आदेश!", "#ffd23f", 56, 90);
        break;
      }
      case "thunder": {
        for (let i = 0; i < 3; i++) {
          this.spawnSpecialHit("thunder", f, {
            x: clamp(opp.x + (i - 1) * 70, STAGE_LEFT + 40, STAGE_RIGHT - 40), y: FLOOR_Y - 80,
            w: 96, h: 300, delay: 22 + i * 26, life: 22, damage: 68, hitstun: 30, kb: 120,
            color: "#7dd3fc", follow: false, label: "TERAI THUNDER", vy: 0,
          });
        }
        this.sound?.play("thunder", 1);
        this.callout("TERAI THUNDER", "मधेशको बिजुली!", "#ffd23f", 46, 80);
        break;
      }
      case "bulldozer": {
        this.spawnProjectile("dozer", f, {
          x: f.x + f.facing * 50, y: FLOOR_Y - 74, vx: f.facing * 240, vy: 0, delay: 12, life: 220,
          w: 126, h: 74, damage: 120, hitstun: 34, kb: 240, hitstop: 8, color: "#eab308",
        });
        for (let i = 0; i < 6; i++) {
          this.spawnProjectile("paper", f, {
            x: f.x + f.facing * 60, y: FLOOR_Y - 220, vx: f.facing * (80 + i * 20), vy: -120,
            delay: 20 + i * 5, life: 150, w: 22, h: 26, damage: 10, hitstun: 8, kb: 20, hitstop: 1,
            color: "#efe2c6", grav: 900,
          });
        }
        this.sound?.play("chair", 1);
        this.callout("BULLDOZER DEVELOPMENT", "विकास आउँदैछ!", "#ffd23f", 40, 90);
        break;
      }
      default: break;
    }
    this.superUser = null;
    this.superType = "";
    this.superName = "";
  }

  opponentOf(f) { return this.fighters[0] === f ? this.fighters[1] : this.fighters[0]; }

  comboScaleFor(fighter) { return comboScale(fighter?.combo || 0); }

  spawnProjectile(kind, owner, opts) {
    const p = this.projectiles[this.projectileCursor];
    this.projectileCursor = (this.projectileCursor + 1) % this.projectiles.length;
    Object.assign(p, {
      active: true, kind, owner, x: opts.x, y: opts.y, vx: opts.vx || 0, vy: opts.vy || 0,
      w: opts.w || 40, h: opts.h || 40, life: opts.life || 120, delay: opts.delay || 0,
      damage: opts.damage || 30, hitstun: opts.hitstun || 20, blockstun: opts.blockstun || 8,
      kb: opts.kb || 100, vyKb: opts.vyKb || 0, hitstop: opts.hitstop || 4, stun: opts.stun ? opts.hitstun : 0,
      color: opts.color || "#ffd23f", once: true, hit: false, grav: opts.grav || 0, spin: opts.spin || 0,
      rot: 0, unblockable: !!opts.unblockable, trail: 0,
    });
    return p;
  }

  spawnSpecialHit(kind, owner, opts) {
    const s = this.specialHits[this.specialCursor];
    this.specialCursor = (this.specialCursor + 1) % this.specialHits.length;
    Object.assign(s, {
      active: true, kind, owner, x: opts.x, y: opts.y, w: opts.w || 100, h: opts.h || 120,
      delay: opts.delay || 0, life: opts.life || 16, damage: opts.damage || 40, hitstun: opts.hitstun || 24,
      kb: opts.kb || 100, vy: opts.vy || 0, color: opts.color || "#ffd23f", done: false,
      label: opts.label || "", follow: !!opts.follow, timer: 0,
    });
    return s;
  }

  /* ---------- projectiles & special hits ---------- */
  updateProjectiles(speed = 1) {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      if (p.delay > 0) { p.delay--; continue; }
      p.x += p.vx * speed;
      p.y += p.vy * speed;
      if (p.grav) p.vy += p.grav * (1 / 60);
      if (p.spin) p.rot += p.spin;
      p.life -= speed;
      if (p.life <= 0 || p.x < -100 || p.x > 1380 || p.y > 760 || p.y < -200) p.active = false;
    }
  }

  updateSpecialHits() {
    for (const s of this.specialHits) {
      if (!s.active) continue;
      s.timer++;
      if (s.delay > 0) { s.delay--; continue; }
      s.life--;
      if (s.follow) {
        const opp = this.opponentOf(s.owner);
        s.x = opp.x;
        s.y = opp.y - 80;
      }
      if (!s.done && s.life > 0) {
        const target = this.opponentOf(s.owner);
        if (target && !target.ko) {
          const box = { x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h };
          if (s.kind === "thunder") box.y = s.y - s.h + 60;
          if (aabb(box, target.getHurtbox())) {
            s.done = true;
            this.applySpecial(s, target);
          }
        }
      }
      if (s.life <= 0) s.active = false;
    }
  }

  applySpecial(s, target) {
    const move = {
      damage: s.damage, hitstun: s.hitstun, blockstun: 10, hitstop: 5, kb: s.kb, vy: 0,
      kind: "special", meter: 0, sound: "heavy", unblockable: false,
    };
    const res = target.takeHit(move, s.owner, this);
    if (res.outcome === "hit") {
      s.owner.combo = (s.owner.combo || 0) + 1;
      s.owner.comboTimer = 72;
      s.owner.stats.maxCombo = Math.max(s.owner.stats.maxCombo, s.owner.combo);
      this.comboFlash[s.owner.index] = 48;
      this.spawnImpact(target.x, target.y - 110, s.color, 18);
      this.addDamageNumber(target.x, target.y - 180, res.damage, "#ffd23f");
    }
    this.sound?.play("heavy", 1);
    this.shake = this.reducedMotion ? 2 : 9;
  }

  checkProjectileHits() {
    for (const p of this.projectiles) {
      if (!p.active || p.delay > 0 || p.hit) continue;
      const target = this.opponentOf(p.owner);
      if (!target || target.ko) continue;
      const box = { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h };
      if (!aabb(box, target.getHurtbox())) continue;
      const move = {
        damage: p.damage, hitstun: p.hitstun, blockstun: p.blockstun, hitstop: p.hitstop,
        kb: p.kb, vy: p.vyKb, kind: "special", meter: 4, sound: "light", unblockable: p.unblockable,
      };
      const res = target.takeHit(move, p.owner, this);
      if (res.outcome !== "miss") {
        p.hit = true;
        if (p.once) p.active = false;
        if (res.outcome === "hit") {
          p.owner.combo = (p.owner.combo || 0) + 1;
          p.owner.comboTimer = 72;
          p.owner.stats.maxCombo = Math.max(p.owner.stats.maxCombo, p.owner.combo);
          this.comboFlash[p.owner.index] = 48;
          this.spawnImpact(target.x, target.y - 110, p.color, 12);
          this.addDamageNumber(target.x, target.y - 170, res.damage, "#ffd23f");
        }
        this.sound?.play("heavy", 0.8);
      }
    }
  }

  /* ---------- effects ---------- */
  spawnImpact(x, y, color, count) {
    this.spawnBurst(x, y, color, count);
  }

  spawnBurst(x, y, color, count) {
    const n = this.reducedMotion ? Math.max(2, Math.ceil(count / 2)) : count;
    for (let i = 0; i < n; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      const ang = Math.random() * Math.PI * 2;
      const sp = 80 + Math.random() * 280;
      p.active = true; p.x = x; p.y = y; p.vx = Math.cos(ang) * sp; p.vy = Math.sin(ang) * sp - 40;
      p.life = 18 + Math.random() * 22; p.max = p.life; p.size = 2 + Math.random() * 5;
      p.color = color; p.grav = 900; p.kind = "spark"; p.rot = Math.random() * 6; p.spin = (Math.random() - 0.5) * 10;
    }
    if (!this.reducedMotion) {
      const s = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      s.active = true; s.x = x; s.y = y; s.vx = 0; s.vy = 0; s.life = 12; s.max = 12; s.size = 44;
      s.color = color; s.grav = 0; s.kind = "flash"; s.rot = 0; s.spin = 0;
    }
  }

  addDamageNumber(x, y, value, color) {
    const n = this.numbers[this.numberCursor];
    this.numberCursor = (this.numberCursor + 1) % this.numbers.length;
    n.active = true; n.x = x + (Math.random() - 0.5) * 20; n.y = y; n.vy = -70; n.life = 55;
    n.value = Math.round(value); n.color = color; n.size = value >= 80 ? 36 : 26;
  }

  updateEffects(scale = 1) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= scale;
      p.vy += p.grav * (1 / 60) * scale;
      p.x += p.vx * (1 / 60) * scale;
      p.y += p.vy * (1 / 60) * scale;
      p.rot += p.spin * (1 / 60) * scale;
      if (p.life <= 0) p.active = false;
    }
    for (const n of this.numbers) {
      if (!n.active) continue;
      n.life -= scale;
      n.y += n.vy * (1 / 60) * scale;
      n.vy *= 0.97;
      if (n.life <= 0) n.active = false;
    }
  }

  callout(text, sub = "", color = "#ffd23f", size = 80, duration = 80) {
    this.calloutData.text = text;
    this.calloutData.sub = sub;
    this.calloutData.color = color;
    this.calloutData.t = duration;
    this.calloutData.max = duration;
    this.calloutData.size = size;
  }

  /* ---------- render ---------- */
  loop(now) {
    const dt = this.lastTs ? Math.min(0.1, (now - this.lastTs) / 1000) : 0;
    this.lastTs = now;
    this.time += dt;
    if (!this.loading) {
      this.accumulator = (this.accumulator || 0) + dt;
      let steps = 0;
      while (this.accumulator >= STEP && steps < 8) {
        this.update();
        this.accumulator -= STEP;
        steps++;
      }
      if (steps >= 8) this.accumulator = 0;
      const alpha = clamp(this.accumulator / STEP, 0, 1);
      for (const f of this.fighters) f.interpolate(alpha);
      this.render(alpha, now / 1000);
      if (steps > 0) this.input.endFrame();
    }
    requestAnimationFrame(this.loop);
  }

  render(alpha = 0, time = 0) {
    const ctx = this.ctx;
    const dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, 1280, 720);
    ctx.fillStyle = "#050302";
    ctx.fillRect(0, 0, 1280, 720);

    if (!this.stage) {
      this.drawIdleBackdrop(ctx, time);
      return;
    }

    ctx.save();
    const shake = this.reducedMotion ? 0 : this.shake;
    if (shake > 0.3) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake * 0.7);

    this.stage.drawBack(ctx, this.frameCount);
    // stage name / hazard status strip in the background
    this.drawHazardLights(ctx);

    // special hit telegraphs behind fighters
    this.drawSpecialBack(ctx);

    // fighters
    const order = this.fighters.slice().sort((a, b) => (a.airborne === b.airborne ? a.index - b.index : a.airborne ? -1 : 1));
    for (const f of order) this.drawOneFighter(ctx, f, time);

    // projectiles behind effects
    this.drawProjectiles(ctx);

    // active hazards above fighters
    this.stage.drawHazards(ctx, this.frameCount);
    this.drawSpecialFront(ctx);

    // particles/numbers
    this.drawEffects(ctx);

    ctx.restore();

    if (this.inMatch || this.phase !== "idle") this.drawHud(ctx, time);
    this.drawCallout(ctx);

    if (this.superFlash > 0) this.drawSuperFlash(ctx);

    if (this.debug) this.drawDebug(ctx);

    // subtle broadcast scanlines / vignette
    if (!this.reducedMotion) this.drawScreenTexture(ctx);
    if (this.paused) {
      ctx.fillStyle = "rgba(5,3,2,0.55)";
      ctx.fillRect(0, 0, 1280, 720);
    }
  }

  drawIdleBackdrop(ctx, time) {
    const stage = Art.stage("sansad");
    ctx.drawImage(stage, 0, 0);
    // two silhouettes and a title-free studio scene
    ctx.fillStyle = "rgba(5,3,2,0.35)";
    ctx.fillRect(0, 0, 1280, 720);
  }

  drawOneFighter(ctx, f, time) {
    if (f.flash > 0 && !this.reducedMotion) {
      ctx.save();
      ctx.filter = "brightness(2.2) saturate(0.4)";
      Art.drawFighter(ctx, f, 1);
      ctx.restore();
    } else {
      Art.drawFighter(ctx, f, 1);
    }
    // shadow / guard effects
    if (f.ko) return;
    const grounded = !f.airborne;
    if (f.parryWindow > 0) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = "#fff3dc";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(f.x + f.facing * 18, f.y - 100, 48, -0.9, 0.9);
      ctx.stroke();
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = "#fff3dc";
      ctx.fill();
      ctx.restore();
    } else if (f.blocking && grounded) {
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = "#9bd7ff";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(f.x + f.facing * 16, f.y - 92, 44, -1.0, 1.0);
      ctx.stroke();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = "#9bd7ff";
      ctx.fill();
      ctx.restore();
    }
    if (f.guardFlash > 0) {
      ctx.save();
      ctx.globalAlpha = f.guardFlash / 14;
      ctx.fillStyle = "#9bd7ff";
      ctx.beginPath(); ctx.arc(f.x, f.y - 100, 54, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (f.fullMeter && !f.ko) {
      ctx.save();
      ctx.globalAlpha = 0.35 + Math.sin(time * 5) * 0.15;
      ctx.strokeStyle = "#ffd23f";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(f.x, f.y - 3, 42, 9, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (f.superArmor > 0 && !f.ko) {
      ctx.save();
      ctx.globalAlpha = 0.42 + Math.sin(time * 9) * 0.18;
      ctx.strokeStyle = "#ffd23f";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(f.x, f.y - 86, 58, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = "#ffd23f";
      ctx.fill();
      ctx.restore();
    }
  }

  drawEffects(ctx) {
    for (const p of this.particles) {
      if (!p.active) continue;
      const a = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = a;
      if (p.kind === "flash") {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2);
        g.addColorStop(0, p.color);
        g.addColorStop(1, "rgba(255,210,63,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    for (const n of this.numbers) {
      if (!n.active) continue;
      const a = clamp(n.life / 30, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = `700 ${n.size}px 'Teko', Impact, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(20,8,2,0.9)";
      ctx.strokeText(n.value, n.x, n.y);
      ctx.fillStyle = n.color;
      ctx.fillText(n.value, n.x, n.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "left";
  }

  drawProjectiles(ctx) {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      if (p.delay > 0) {
        // telegraph sparkle
        ctx.save(); ctx.globalAlpha = 0.3 + Math.sin(this.frameCount * 0.5) * 0.2;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        continue;
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === "mp") {
        ctx.rotate(Math.sin(this.frameCount * 0.15 + p.x) * 0.06);
        ctx.fillStyle = "#f0e6d2";
        ctx.beginPath(); ctx.roundRect(-16, -24, 32, 40, 5); ctx.fill();
        ctx.strokeStyle = "#1b0f08"; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = p.color; ctx.fillRect(-16, -6, 32, 6);
        ctx.beginPath(); ctx.arc(0, -32, 11, 0, Math.PI * 2); ctx.fillStyle = "#c58b5b"; ctx.fill(); ctx.strokeStyle = "#1b0f08"; ctx.stroke();
        ctx.fillStyle = "#2a1a10"; ctx.font = "700 8px system-ui"; ctx.textAlign = "center"; ctx.fillText("MP", 0, 4);
        ctx.fillStyle = p.color; ctx.fillRect(-22, 16, 44, 3);
      } else if (p.kind === "mic") {
        ctx.rotate(-0.2);
        ctx.strokeStyle = "#d9c2a3"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, 28); ctx.lineTo(0, -10); ctx.stroke();
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.ellipse(0, -14, 12, 17, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#1b0f08"; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1;
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-8, -18 + i * 4); ctx.lineTo(8, -18 + i * 4); ctx.stroke(); }
      } else if (p.kind === "alliance") {
        ctx.rotate(this.frameCount * 0.12);
        ctx.fillStyle = "#ffd23f";
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = i * Math.PI / 4;
          const r = i % 2 === 0 ? 32 : 18;
          if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
          else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
        }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#7a4a0f"; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = "#7a4a0f"; ctx.font = "700 9px system-ui"; ctx.textAlign = "center"; ctx.fillText("ALLIANCE", 0, 3);
      } else if (p.kind === "crowd") {
        for (let i = 0; i < 3; i++) {
          const ox = (i - 1) * 15;
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(ox, -6 + (i % 2) * 7, 8, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#1b0f08"; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.fillStyle = "#f0e6d2"; ctx.fillRect(ox - 7, 2 + (i % 2) * 6, 14, 22);
          ctx.fillStyle = "#0b1a0f"; ctx.fillRect(ox - 3 + i, -1, 6, 9);
        }
      } else if (p.kind === "dozer") {
        ctx.scale(Math.sign(p.vx) || 1, 1);
        ctx.fillStyle = "#eab308";
        ctx.beginPath(); ctx.roundRect(-56, -28, 90, 42, 4); ctx.fill();
        ctx.strokeStyle = "#1b0f08"; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = "#3a3a3f"; ctx.fillRect(34, -6, 26, 20);
        ctx.strokeStyle = "#1b0f08"; ctx.strokeRect(34, -6, 26, 20);
        ctx.fillStyle = "#2a1a10";
        ctx.beginPath(); ctx.arc(-34, 18, 12, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(20, 18, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#f0e6d2"; ctx.font = "700 8px system-ui"; ctx.textAlign = "center"; ctx.fillText("DEVELOPMENT", -10, 6);
      } else if (p.kind === "paper") {
        ctx.rotate(p.rot || this.frameCount * 0.1);
        ctx.fillStyle = p.color; ctx.fillRect(-8, -5, 16, 10);
        ctx.strokeStyle = "#8a7a60"; ctx.lineWidth = 1; ctx.strokeRect(-8, -5, 16, 10);
      }
      ctx.restore();
    }
  }

  drawSpecialBack(ctx) {
    for (const s of this.specialHits) {
      if (!s.active || s.delay <= 0) continue;
      if (s.kind === "thunder") {
        ctx.save();
        ctx.globalAlpha = 0.35 + Math.sin(this.frameCount * 0.4) * 0.2;
        ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 3; ctx.setLineDash([9, 8]);
        ctx.beginPath(); ctx.ellipse(s.x, FLOOR_Y - 4, s.w / 2, 12, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(255,210,63,0.15)";
        ctx.fillRect(s.x - s.w / 2, FLOOR_Y - s.h, s.w, s.h);
        ctx.restore();
      }
    }
  }

  drawSpecialFront(ctx) {
    for (const s of this.specialHits) {
      if (!s.active) continue;
      if (s.delay > 0) continue;
      if (s.kind === "rush") {
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = s.color;
        ctx.beginPath(); ctx.ellipse(s.x, s.y + 30, 70, 90, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.8;
        ctx.strokeStyle = "#fff3dc"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(s.x, s.y, 40 + (s.life % 8) * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (s.kind === "thunder") {
        ctx.save();
        ctx.fillStyle = "#eaf7ff";
        ctx.strokeStyle = "#7dd3fc"; ctx.lineWidth = 6;
        ctx.beginPath();
        let x = s.x, y = 40;
        ctx.moveTo(x, y);
        for (let i = 0; i < 8; i++) {
          x += (i % 2 ? 1 : -1) * (14 + Math.random() * 18);
          y += (FLOOR_Y - 40) / 8;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();
        ctx.restore();
      } else if (s.kind === "shock") {
        ctx.save();
        ctx.globalAlpha = 0.7;
        ctx.strokeStyle = s.color; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(s.x, s.y + 40, 40 + (s.life % 12) * 8, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
        ctx.restore();
      }
    }
  }

  drawHazardLights(ctx) {
    const stageNames = { sansad: "SANSAD BHAWAN", maitighar: "MAITIGHAR MANDALA", pokhara: "POKHARA LAKESIDE" };
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = "#050302";
    ctx.fillRect(0, 694, 1280, 26);
    ctx.fillStyle = "#ffd23f";
    ctx.font = "600 14px 'Teko', sans-serif";
    ctx.fillText(stageNames[this.stage.id] || "STAGE", 26, 713);
    ctx.fillStyle = this.stage.hazardsOn ? "#c2a988" : "#8f7354";
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillText(this.stage.hazardsOn ? "STAGE HAZARDS ON" : "HAZARDS OFF", 230, 711);
    ctx.textAlign = "right";
    ctx.fillStyle = "#c2a988";
    ctx.fillText("BEST OF 3 · 99 SECONDS", 1254, 711);
    ctx.textAlign = "left";
    ctx.restore();
  }

  drawHud(ctx, time) {
    if (!this.fighters || this.fighters.length < 2) return;
    const f1 = this.fighters[0], f2 = this.fighters[1];
    const g1 = this.healthGhost[0], g2 = this.healthGhost[1];
    ctx.save();
    // top panel base
    const panelGrad = ctx.createLinearGradient(0, 0, 0, 130);
    panelGrad.addColorStop(0, "rgba(5,3,2,0.92)");
    panelGrad.addColorStop(1, "rgba(5,3,2,0)");
    ctx.fillStyle = panelGrad;
    ctx.fillRect(0, 0, 1280, 130);

    this.drawPlayerHud(ctx, f1, 22, 1, g1);
    this.drawPlayerHud(ctx, f2, 1258, -1, g2);

    // timer
    const secs = Math.max(0, Math.ceil(this.timerFrames / 60));
    ctx.textAlign = "center";
    ctx.fillStyle = "#120a06";
    rr(ctx, 596, 12, 88, 64, 8); ctx.fill();
    ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#ffd23f";
    ctx.font = "700 58px 'Teko', Impact, sans-serif";
    ctx.fillText(String(secs).padStart(2, "0"), 640, 64);
    ctx.fillStyle = "#c2a988";
    ctx.font = "600 11px 'Teko', sans-serif";
    ctx.fillText("ROUND " + this.round, 640, 88);
    // round pips under timer
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.arc(614 + i * 18, 96, 5, 0, Math.PI * 2);
      ctx.fillStyle = this.wins[0] > i ? "#4d9cff" : "#3a2817";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(648 + i * 18, 96, 5, 0, Math.PI * 2);
      ctx.fillStyle = this.wins[1] > i ? "#ff8a3c" : "#3a2817";
      ctx.fill();
    }

    // combo displays
    this.drawCombo(ctx, f1, 320, 148, 1);
    this.drawCombo(ctx, f2, 960, 148, -1);
    ctx.restore();
  }

  drawPlayerHud(ctx, f, edgeX, dir, ghost) {
    const barW = 470, barH = 30;
    const x = dir === 1 ? 92 : 1280 - 92 - barW;
    const y = 34;
    const ratio = clamp(f.health / f.maxHealth, 0, 1);
    const ghostRatio = clamp(ghost, 0, 1);
    const colors = f.def.palettes[f.variant];
    // marker + name
    ctx.save();
    ctx.textAlign = dir === 1 ? "left" : "right";
    const nameX = dir === 1 ? x : x + barW;
    ctx.fillStyle = "#fff3dc";
    ctx.font = "600 30px 'Teko', Impact, sans-serif";
    ctx.fillText(f.def.name.toUpperCase(), nameX, 28);
    // marker
    const mx = dir === 1 ? 32 : 1248;
    ctx.fillStyle = dir === 1 ? "#4d9cff" : "#ff8a3c";
    if (this.showMarkers) {
      if (dir === 1) { ctx.beginPath(); ctx.arc(mx, 49, 17, 0, Math.PI * 2); ctx.fill(); }
      else {
        ctx.beginPath(); ctx.moveTo(mx, 32); ctx.lineTo(mx + 17, 49); ctx.lineTo(mx, 66); ctx.lineTo(mx - 17, 49); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "#fff3dc";
      ctx.font = "700 13px 'Teko', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(dir === 1 ? "P1" : "P2", mx, 54);
      ctx.textAlign = dir === 1 ? "left" : "right";
    }
    // health frame
    ctx.fillStyle = "#1a0d07";
    rr(ctx, x - 4, y - 4, barW + 8, barH + 8, 5); ctx.fill();
    ctx.strokeStyle = colors.trim; ctx.lineWidth = 2; ctx.stroke();
    // ghost
    ctx.fillStyle = "rgba(255,214,160,0.32)";
    if (dir === 1) ctx.fillRect(x + barW * (1 - ghostRatio), y, barW * ghostRatio, barH);
    else ctx.fillRect(x, y, barW * ghostRatio, barH);
    // health fill
    const grad = ctx.createLinearGradient(x, y, x + barW, y);
    grad.addColorStop(0, colors.trim);
    grad.addColorStop(0.65, f.def.partyColor);
    grad.addColorStop(1, "#ffe9b8");
    ctx.fillStyle = grad;
    if (dir === 1) ctx.fillRect(x + barW * (1 - ratio), y, barW * ratio, barH);
    else ctx.fillRect(x, y, barW * ratio, barH);
    // segment ticks
    ctx.strokeStyle = "rgba(5,3,2,0.28)"; ctx.lineWidth = 1;
    for (let i = 1; i < 10; i++) {
      const tx = x + (barW / 10) * i;
      ctx.beginPath(); ctx.moveTo(tx, y); ctx.lineTo(tx, y + barH); ctx.stroke();
    }
    // shine
    ctx.fillStyle = "rgba(255,255,255,0.17)";
    ctx.fillRect(x, y + 3, barW, 5);
    // party line
    ctx.fillStyle = colors.trim;
    ctx.fillRect(x, y + barH - 3, barW, 3);
    // meter
    const mY = y + barH + 9;
    const mW = 330;
    const mX = dir === 1 ? x : x + barW - mW;
    ctx.fillStyle = "#140b06";
    rr(ctx, mX, mY, mW, 10, 3); ctx.fill();
    ctx.strokeStyle = f.fullMeter ? "#ffd23f" : "#5a3a1e"; ctx.lineWidth = 1; ctx.stroke();
    const mFill = mW * clamp(f.meter / 100, 0, 1);
    const mg = ctx.createLinearGradient(mX, 0, mX + mW, 0);
    mg.addColorStop(0, "#ff9a2e"); mg.addColorStop(1, "#ffd23f");
    ctx.fillStyle = mg;
    if (dir === 1) ctx.fillRect(mX + 1, mY + 1, Math.max(0, mFill - 2), 8);
    else ctx.fillRect(mX + mW - mFill + 1, mY + 1, Math.max(0, mFill - 2), 8);
    if (f.fullMeter) {
      ctx.globalAlpha = 0.35 + Math.sin(time * 6) * 0.2;
      ctx.fillStyle = "#fff3dc";
      if (dir === 1) ctx.fillRect(mX, mY, mW, 10);
      else ctx.fillRect(mX + mW - mFill, mY, mFill, 10);
      ctx.globalAlpha = 1;
    }
    // labels
    ctx.fillStyle = f.fullMeter ? "#ffd23f" : "#b99671";
    ctx.font = "600 11px 'Teko', sans-serif";
    ctx.textAlign = dir === 1 ? "left" : "right";
    const lx = dir === 1 ? mX : mX + mW;
    ctx.fillText(f.fullMeter ? "SHAKTI READY — " + (f.side === "p1" ? "PRESS I" : "PRESS 5") : "SHAKTI", lx, mY + 26);
    ctx.fillStyle = "#b99671";
    ctx.font = "9px system-ui, sans-serif";
    ctx.fillText(f.def.party.toUpperCase(), lx, mY + 40);
    // rounds
    ctx.fillStyle = "#c2a988";
    ctx.font = "600 10px 'Teko', sans-serif";
    ctx.fillText(`WINS ${this.wins[f.index]}`, dir === 1 ? x + barW - 46 : x + 46, y + 19);
    ctx.restore();
  }

  drawCombo(ctx, f, x, y, dir) {
    if (f.combo >= 2 && f.comboTimer > 0) {
      const a = clamp(f.comboTimer / 24, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(x, y);
      ctx.rotate(dir === 1 ? -0.06 : 0.06);
      ctx.textAlign = "center";
      ctx.font = "700 54px 'Teko', Impact, sans-serif";
      ctx.lineWidth = 7;
      ctx.strokeStyle = "rgba(20,8,2,0.9)";
      ctx.strokeText(`${f.combo} HIT COMBO`, 0, 0);
      ctx.fillStyle = "#ffd23f";
      ctx.fillText(`${f.combo} HIT COMBO`, 0, 0);
      ctx.font = "600 15px 'Teko', sans-serif";
      ctx.fillStyle = "#fff3dc";
      ctx.fillText(f.def.name.toUpperCase(), 0, 22);
      ctx.restore();
    }
  }

  drawCallout(ctx) {
    const c = this.calloutData;
    if (!c.t || c.t <= 0) return;
    const age = c.max - c.t;
    const inT = clamp(age / 8, 0, 1);
    const out = clamp(c.t / 12, 0, 1);
    const scale = 0.86 + 0.14 * inT;
    ctx.save();
    ctx.globalAlpha = out;
    ctx.translate(640, 300);
    ctx.scale(scale, scale);
    ctx.textAlign = "center";
    ctx.font = `700 ${c.size}px 'Teko', Impact, sans-serif`;
    ctx.lineWidth = Math.max(4, c.size * 0.09);
    ctx.strokeStyle = "rgba(20,8,2,0.92)";
    ctx.strokeText(c.text, 0, 0);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, 0, 0);
    if (c.sub) {
      ctx.font = `600 ${Math.max(20, c.size * 0.36)}px 'Teko', sans-serif`;
      ctx.lineWidth = 3;
      ctx.strokeText(c.sub, 0, Math.max(26, c.size * 0.56));
      ctx.fillStyle = "#fff3dc";
      ctx.fillText(c.sub, 0, Math.max(26, c.size * 0.56));
    }
    ctx.restore();
  }

  drawSuperFlash(ctx) {
    const t = this.superFlash / 70;
    const f = this.superUser;
    if (!f) return;
    const colors = f.def.palettes[f.variant];
    ctx.save();
    ctx.fillStyle = `rgba(255,243,220,${0.15 + Math.sin(this.frameCount * 0.8) * 0.08})`;
    ctx.fillRect(0, 0, 1280, 720);
    // rays
    ctx.translate(640, 340);
    ctx.rotate(this.frameCount * 0.01);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = colors.trim;
    for (let i = 0; i < 24; i++) {
      ctx.rotate(Math.PI * 2 / 24);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1000, 30); ctx.lineTo(1000, -30); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.95;
    const bar = ctx.createLinearGradient(0, 270, 0, 440);
    bar.addColorStop(0, "rgba(5,3,2,0)");
    bar.addColorStop(0.2, "rgba(5,3,2,0.9)");
    bar.addColorStop(0.8, "rgba(5,3,2,0.9)");
    bar.addColorStop(1, "rgba(5,3,2,0)");
    ctx.fillStyle = bar;
    ctx.fillRect(0, 264, 1280, 180);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd23f";
    ctx.font = "600 22px 'Teko', sans-serif";
    ctx.fillText("SHAKTI SPECIAL", 640, 316);
    ctx.fillStyle = "#fff3dc";
    ctx.font = "700 76px 'Teko', Impact, sans-serif";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(20,8,2,0.9)";
    ctx.strokeText(this.superName.toUpperCase(), 640, 382);
    ctx.fillText(this.superName.toUpperCase(), 640, 382);
    ctx.fillStyle = "#ffd23f";
    ctx.font = "600 25px 'Teko', sans-serif";
    ctx.fillText(this.superShout, 640, 418);
    // portrait sliver
    ctx.globalAlpha = 0.28;
    ctx.drawImage(Art.portrait(f.def, f.variant), 1030, 470, 200, 200);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  drawDebug(ctx) {
    ctx.save();
    ctx.lineWidth = 1.5;
    for (const f of this.fighters) {
      const hb = f.getHurtbox();
      ctx.strokeStyle = "#4d9cff";
      ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
      const atk = f.getHitbox();
      if (atk) { ctx.strokeStyle = "#ff4b3e"; ctx.strokeRect(atk.x, atk.y, atk.w, atk.h); }
      ctx.fillStyle = "#fff3dc";
      ctx.font = "11px ui-monospace, monospace";
      ctx.fillText(`${f.def.id} ${f.state} hp:${Math.round(f.health)} m:${Math.round(f.meter)}`, hb.x, hb.y - 6);
    }
    for (const h of this.stage.hazards) {
      if (!h.active) continue;
      const b = this.stage.hazardBox(h);
      ctx.strokeStyle = "#ffd23f";
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }
    for (const p of this.projectiles) {
      if (!p.active || p.delay > 0) continue;
      ctx.strokeStyle = "#e879f9";
      ctx.strokeRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
    }
    ctx.fillStyle = "rgba(5,3,2,0.7)";
    ctx.fillRect(8, 684, 300, 30);
    ctx.fillStyle = "#7dd3fc";
    ctx.font = "11px ui-monospace, monospace";
    ctx.fillText(`60Hz · phase ${this.phase} · hitstop ${this.hitstop} · parts ${this.particles.filter(p => p.active).length}`, 14, 703);
    ctx.restore();
  }

  drawScreenTexture(ctx) {
    ctx.save();
    ctx.globalAlpha = 0.045;
    ctx.fillStyle = "#000";
    for (let y = 0; y < 720; y += 4) ctx.fillRect(0, y, 1280, 1);
    ctx.globalAlpha = 0.02;
    ctx.fillStyle = "#fff";
    for (let i = 0; i < 80; i++) {
      const x = (i * 191 + this.frameCount * 3) % 1280;
      const y = (i * 83 + this.frameCount) % 720;
      ctx.fillRect(x, y, 2, 1);
    }
    ctx.restore();
  }
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
