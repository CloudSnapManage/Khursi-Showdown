/* CPU opponents: easy, normal and hard share one readable brain. */
import { clamp } from "./physics.js";

const LEVELS = {
  easy:   { think: 30, aggression: 0.42, block: 0.26, parry: 0.03, super: 0.22, jump: 0.08, throw: 0.08, reaction: 22 },
  normal: { think: 17, aggression: 0.64, block: 0.52, parry: 0.12, super: 0.5,  jump: 0.12, throw: 0.13, reaction: 12 },
  hard:   { think: 9,  aggression: 0.84, block: 0.78, parry: 0.3,  super: 0.82, jump: 0.16, throw: 0.18, reaction: 6 },
};

export class CpuBrain {
  constructor(level = "normal") {
    this.level = LEVELS[level] ? level : "normal";
    this.cfg = LEVELS[this.level];
    this.timer = 0;
    this.plan = "approach";
    this.planTimer = 0;
    this.controls = { left: false, right: false, up: false, down: false };
    this.pressed = { light: false, heavy: false, throw: false, parry: false, super: false };
    this.reactionTimer = 0;
    this.blockTimer = 0;
    this.lastOppState = "";
    this.hold = 0;
  }

  update(self, opp, game) {
    const c = this.controls;
    const p = this.pressed;
    c.left = c.right = c.up = c.down = false;
    p.light = p.heavy = p.throw = p.parry = p.super = false;
    if (!self.alive || !opp || !opp.alive || game.introLock) return;

    const dist = Math.abs(opp.x - self.x);
    const toward = opp.x > self.x ? 1 : -1;
    this.timer--;
    this.planTimer--;

    // react to an incoming attack (block / parry / jump)
    const incoming = opp.state === "attack" && opp.move && opp.attackTimer <= opp.move.startup + 2 && dist < 160;
    if (incoming && this.reactionTimer <= 0) {
      this.reactionTimer = this.cfg.reaction;
      const roll = Math.random();
      if (roll < this.cfg.parry) { p.parry = true; this.plan = "block"; }
      else if (roll < this.cfg.block) { this.blockTimer = 18 + Math.random() * 12; this.plan = "block"; }
      else if (roll < this.cfg.block + this.cfg.jump) { c.up = true; this.plan = "jump"; }
    }
    if (this.reactionTimer > 0) this.reactionTimer--;

    // dodge a telegraphed stage hazard
    if (game.hazardThreat && game.hazardThreat.frames > 0) {
      const hx = game.hazardThreat.x;
      if (Math.abs(hx - self.x) < 120 && Math.random() < 0.8) {
        c.left = hx > self.x;
        c.right = !c.left;
        if (dist > 80 && Math.random() < 0.2) c.up = true;
        return;
      }
    }

    if (this.blockTimer > 0) {
      this.blockTimer--;
      if (opp.x > self.x) c.left = true; else c.right = true;
      return;
    }

    // super
    if (self.fullMeter && this.timer <= 0 && Math.random() < this.cfg.super && dist < 360) {
      p.super = true;
      this.timer = this.cfg.think;
      return;
    }

    if (this.timer > 0) {
      // continue the current plan between decisions
      if (this.plan === "approach") {
        if (dist > 84) { c.left = toward < 0; c.right = toward > 0; }
        else if (dist < 40) { c.left = toward > 0; c.right = toward < 0; }
      } else if (this.plan === "retreat") {
        if (dist < 300) { c.left = toward > 0; c.right = toward < 0; }
      } else if (this.plan === "crouch") {
        c.down = true;
      }
      return;
    }

    this.timer = this.cfg.think;
    const r = Math.random();
    const aggressive = this.cfg.aggression;
    if (dist > 260) {
      if (r < 0.62) this.plan = "approach";
      else if (r < 0.72 && self.fullMeter) { p.super = true; this.plan = "approach"; }
      else if (r < 0.82) { this.plan = "jump"; c.up = true; }
      else this.plan = "crouch";
      if (this.plan === "approach") { c.left = toward < 0; c.right = toward > 0; }
    } else if (dist > 118) {
      if (r < 0.56) {
        this.plan = "approach";
        c.left = toward < 0; c.right = toward > 0;
      } else if (r < 0.72) {
        this.plan = "jump";
        c.up = true;
        c.left = toward < 0; c.right = toward > 0;
      } else if (r < 0.85) {
        this.plan = "crouch";
        c.down = true;
      } else {
        this.plan = "retreat";
      }
    } else {
      // close range
      if (r < aggressive) {
        const q = Math.random();
        if (q < 0.44) p.light = true;
        else if (q < 0.72) p.heavy = true;
        else if (q < 0.82) p.throw = true;
        else if (q < 0.9) { p.heavy = true; c.down = true; }
        else { c.up = true; }
        this.plan = "approach";
      } else if (r < aggressive + (1 - aggressive) * 0.55) {
        this.plan = "block";
        if (toward > 0) c.left = true; else c.right = true;
        this.blockTimer = 12 + Math.random() * 10;
      } else if (r < 0.94) {
        this.plan = "retreat";
        c.left = toward > 0; c.right = toward < 0;
      } else {
        this.plan = "crouch";
        c.down = true;
      }
    }
    if (self.meter >= 100 && dist < 200 && Math.random() < this.cfg.super * 0.35) p.super = true;
    clamp(dist, 0, 2000);
  }
}
