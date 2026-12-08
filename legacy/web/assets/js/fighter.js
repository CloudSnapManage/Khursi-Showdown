/* Fighter state, moves, hurtboxes and per-frame physics. */
import { clamp, GRAVITY, FLOOR_Y, STAGE_LEFT, STAGE_RIGHT, aabb } from "./physics.js";

export const MOVES = {
  light:    { startup: 4, active: 3, recovery: 8,  damage: 34, hitstun: 14, blockstun: 8,  hitstop: 4, kb: 70,  vy: 0,    meter: 7,  sound: "light", reach: 1.0, high: 0, kind: "light" },
  heavy:    { startup: 8, active: 4, recovery: 16, damage: 78, hitstun: 19, blockstun: 13, hitstop: 6, kb: 220, vy: 0,    meter: 11, sound: "heavy", reach: 1.16, high: 0, kind: "heavy" },
  sweep:    { startup: 7, active: 4, recovery: 19, damage: 62, hitstun: 24, blockstun: 12, hitstop: 5, kb: 160, vy: 0,    meter: 9,  sound: "heavy", reach: 1.12, high: -1, kind: "sweep", knockdown: true },
  launcher: { startup: 9, active: 4, recovery: 20, damage: 72, hitstun: 26, blockstun: 12, hitstop: 6, kb: 90,  vy: -520, meter: 10, sound: "heavy", reach: 1.0, high: 0, kind: "launcher" },
  airLight: { startup: 3, active: 4, recovery: 7,  damage: 30, hitstun: 14, blockstun: 9,  hitstop: 4, kb: 60,  vy: 0,    meter: 6,  sound: "light", reach: 1.0, high: 0, kind: "air" },
  airHeavy: { startup: 6, active: 5, recovery: 11, damage: 60, hitstun: 18, blockstun: 12, hitstop: 5, kb: 120, vy: 0,    meter: 9,  sound: "heavy", reach: 1.05, high: 0, kind: "air" },
  throw:    { startup: 4, active: 2, recovery: 16, damage: 96, hitstun: 28, blockstun: 0,  hitstop: 7, kb: 260, vy: -240, meter: 12, sound: "heavy", reach: 0.86, high: 0, kind: "throw", unblockable: true },
};

const MAX_HEALTH = 1000;

export class Fighter {
  constructor(def, variant, side, x, facing, opts = {}) {
    this.def = def;
    this.variant = variant;
    this.side = side;
    this.index = side === "p1" ? 0 : 1;
    this.isCPU = !!opts.cpu;
    this.cpuLevel = opts.level || "normal";
    this.startX = x;
    this.startFacing = facing;
    this.x = x; this.y = FLOOR_Y; this.vx = 0; this.vy = 0;
    this.drawX = x; this.drawY = FLOOR_Y; this.prevX = x; this.prevY = FLOOR_Y;
    this.facing = facing;
    this.health = MAX_HEALTH;
    this.maxHealth = MAX_HEALTH;
    this.meter = 0;
    this.state = "idle";
    this.stateTimer = 0;
    this.animTime = 0;
    this.attack = null;
    this.attackKind = "";
    this.attackTimer = 0;
    this.move = null;
    this.hasHit = false;
    this.hitstun = 0;
    this.blockstun = 0;
    this.parryWindow = 0;
    this.parryCooldown = 0;
    this.invuln = 0;
    this.airborne = false;
    this.crouching = false;
    this.blocking = false;
    this.ko = false;
    this.juggleHits = 0;
    this.juggleLock = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.walkDir = 0;
    this.lastHitBy = null;
    this.flash = 0;
    this.guardFlash = 0;
    this.stats = { damageDealt: 0, damageTaken: 0, maxCombo: 0, supers: 0, parries: 0, hits: 0 };
    this.expression = "angry";
    this.pendingSuper = null;
    this.superArmor = 0;
    this.counterReady = 0;
    this.specialTimer = 0;
    this.specialData = null;
    this.comboWindow = 0;
    this.bufferedLight = 0;
    this.bufferedHeavy = 0;
    this.landLag = 0;
    this.throwCooldown = 0;
    this.hitConfirmFlash = 0;
    this.scale = 1;
    this.poseOverride = null;
    this.koRotation = 0;
    this.assist = null;
  }

  resetRound() {
    this.x = this.startX; this.y = FLOOR_Y; this.vx = 0; this.vy = 0;
    this.drawX = this.x; this.drawY = this.y; this.prevX = this.x; this.prevY = this.y;
    this.facing = this.startFacing;
    this.health = this.maxHealth;
    this.meter = Math.min(this.meter, 55);
    this.state = "idle"; this.stateTimer = 0; this.attack = null; this.move = null;
    this.hitstun = 0; this.blockstun = 0; this.parryWindow = 0; this.parryCooldown = 0;
    this.invuln = 0; this.airborne = false; this.crouching = false; this.blocking = false;
    this.ko = false; this.juggleHits = 0; this.juggleLock = 0; this.combo = 0; this.comboTimer = 0;
    this.flash = 0; this.guardFlash = 0; this.expression = "angry";
    this.superArmor = 0; this.counterReady = 0; this.specialTimer = 0; this.specialData = null;
    this.attackKind = ""; this.attackTimer = 0; this.hasHit = false; this.bufferedLight = 0; this.bufferedHeavy = 0;
    this.landLag = 0; this.throwCooldown = 0; this.koRotation = 0;
  }

  get alive() { return this.health > 0; }
  get fullMeter() { return this.meter >= 100; }

  addMeter(v) {
    this.meter = clamp(this.meter + v, 0, 100);
  }

  canAct() {
    if (this.ko || this.hitstun > 0 || this.blockstun > 0) return false;
    if (this.state === "attack" || this.state === "super" || this.state === "parry" || this.state === "thrown") return false;
    return true;
  }

  startMove(kind, game) {
    if (!this.canAct() || this.ko) return false;
    const mv = MOVES[kind];
    if (!mv) return false;
    this.attack = mv;
    this.move = mv;
    this.attackKind = mv.kind;
    this.attackTimer = 0;
    this.hasHit = false;
    this.state = "attack";
    this.stateTimer = 0;
    this.expression = "shout";
    this.blocking = false;
    this.crouching = kind === "sweep";
    if (kind === "heavy" || kind === "launcher" || kind === "throw") this.vx += this.facing * 40;
    if (kind === "airLight" || kind === "airHeavy") this.vy = Math.min(this.vy, 60);
    game?.sound?.play("whoosh", 0.8);
    return true;
  }

  tryAttack(game, playerInput, opponent) {
    if (!this.canAct()) {
      // small buffer during recovery
      if (this.state === "attack" && this.attackTimer >= (this.move.startup + this.move.active)) {
        if (playerInput("light")) this.bufferedLight = 8;
        if (playerInput("heavy")) this.bufferedHeavy = 8;
      }
      return;
    }
    if (this.ko) return;
    const airborne = this.airborne || this.y < FLOOR_Y - 2;
    if (playerInput("super") && this.fullMeter) {
      game.activateSuper(this);
      return;
    }
    if (playerInput("parry") && this.parryCooldown <= 0 && !airborne) {
      this.state = "parry";
      this.parryWindow = 3;
      this.parryCooldown = 24;
      this.stateTimer = 0;
      this.expression = "focused";
      return;
    }
    if (playerInput("throw") && !airborne && this.throwCooldown <= 0) {
      this.startMove("throw", game);
      this.throwCooldown = 36;
      return;
    }
    if (playerInput("light")) {
      this.startMove(airborne ? "airLight" : "light", game);
      return;
    }
    if (playerInput("heavy")) {
      if (airborne) this.startMove("airHeavy", game);
      else if (playerInput("down")) this.startMove("sweep", game);
      else if (playerInput("forward")) this.startMove("launcher", game);
      else this.startMove("heavy", game);
      return;
    }
    if (this.bufferedLight > 0) {
      this.bufferedLight = 0;
      this.startMove(airborne ? "airLight" : "light", game);
    } else if (this.bufferedHeavy > 0) {
      this.bufferedHeavy = 0;
      if (airborne) this.startMove("airHeavy", game);
      else if (playerInput("down")) this.startMove("sweep", game);
      else this.startMove("heavy", game);
    }
  }

  /** Returns the active hitbox for this frame, or null. */
  getHitbox() {
    if (!this.move || this.state !== "attack") return null;
    const m = this.move;
    const f = this.attackTimer;
    if (f < m.startup || f >= m.startup + m.active) return null;
    const reach = this.def.reach * (m.reach || 1);
    let w = 62 * reach, h = 42, ox = 12, oy = -116;
    if (m.kind === "heavy") { w = 78 * reach; h = 52; oy = -112; }
    if (m.kind === "sweep") { w = 88 * reach; h = 32; oy = -46; ox = 10; }
    if (m.kind === "launcher") { w = 66 * reach; h = 82; oy = -148; ox = 8; }
    if (m.kind === "throw") { w = 54 * reach; h = 74; oy = -100; ox = 6; }
    if (m.kind === "air") { w = 70 * reach; h = 54; oy = -118; }
    const x = this.facing === 1 ? this.x + ox : this.x - ox - w;
    return { x, y: this.y + oy, w, h, move: m, fighter: this };
  }

  getHurtbox() {
    if (this.ko) return { x: this.x - 46, y: this.y - 48, w: 92, h: 48 };
    if (this.crouching && !this.airborne) return { x: this.x - 26, y: this.y - 98, w: 52, h: 98 };
    if (this.airborne) return { x: this.x - 25, y: this.y - 132, w: 50, h: 118 };
    return { x: this.x - 26, y: this.y - 148, w: 52, h: 148 };
  }

  takeHit(move, attacker, game) {
    if (this.ko || this.invuln > 0) return { outcome: "miss" };
    // parry
    if (this.parryWindow > 0 && !move.unblockable) {
      this.parryWindow = 0;
      this.state = "parry";
      this.stateTimer = 0;
      this.parryCooldown = 26;
      this.guardFlash = 14;
      this.addMeter(16);
      this.stats.parries += 1;
      attacker.hitstun = 34;
      attacker.state = "hit";
      attacker.expression = "hurt";
      attacker.vx = -attacker.facing * 130;
      game.onParry(this, attacker);
      return { outcome: "parry" };
    }
    if (this.superArmor > 0 && move.kind !== "throw") {
      this.superArmor = 0;
      this.health = Math.max(1, this.health - Math.round(move.damage * 0.3));
      this.flash = 6;
      game.onArmor(this, attacker);
      return { outcome: "armor" };
    }
    const isBlocking = this.blocking && !this.airborne && !move.unblockable;
    const scale = game.comboScaleFor(attacker);
    if (isBlocking) {
      const chip = Math.max(1, Math.round(move.damage * 0.14));
      this.health = Math.max(0, this.health - chip);
      this.blockstun = move.blockstun;
      this.guardFlash = 8;
      this.vx = -this.facing * 70;
      this.stats.damageTaken += chip;
      attacker.stats.damageDealt += chip;
      game.onBlock(this, attacker, move, chip);
      if (this.health <= 0) this.knockOut(game);
      return { outcome: "block", damage: chip };
    }
    // juggle limit
    if (this.airborne && this.juggleHits >= 3) {
      return { outcome: "miss" };
    }
    if (this.airborne) this.juggleHits += 1;
    const dmg = Math.max(1, Math.round(move.damage * (0.9 + this.def.stats.defense * 0.008) * scale * (0.92 + attacker.def.stats.power * 0.012)));
    this.health = Math.max(0, this.health - dmg);
    this.hitstun = Math.round(move.hitstun * (1.1 - this.def.weight * 0.06));
    this.state = "hit";
    this.stateTimer = 0;
    this.expression = "hurt";
    this.attack = null;
    this.blocking = false;
    this.flash = 7;
    this.vx = -attacker.facing * move.kb / (0.7 + this.def.weight * 0.3);
    if (move.vy !== 0) {
      this.vy = move.vy;
      this.airborne = true;
      this.y -= 2;
    } else if (this.airborne) {
      this.vy = Math.min(this.vy, -140);
    }
    this.lastHitBy = attacker;
    this.stats.damageTaken += dmg;
    attacker.stats.damageDealt += dmg;
    attacker.stats.hits += 1;
    this.hitConfirmFlash = 6;
    // corner pushback on the attacker
    if (this.x <= STAGE_LEFT + 18 || this.x >= STAGE_RIGHT - 18) {
      attacker.x = clamp(attacker.x - attacker.facing * 12, STAGE_LEFT + 20, STAGE_RIGHT - 20);
    }
    if (this.health <= 0) this.knockOut(game);
    game.onHit(this, attacker, move, dmg);
    return { outcome: "hit", damage: dmg };
  }

  knockOut(game) {
    if (this.ko) return;
    this.ko = true;
    this.health = 0;
    this.state = "ko";
    this.stateTimer = 0;
    this.attack = null;
    this.vx = -this.facing * 180;
    this.vy = -260;
    this.airborne = true;
    this.expression = "ko";
    game.onKO(this);
  }

  update(game, controls) {
    this.prevX = this.x;
    this.prevY = this.y;
    const dt = 1 / 60;
    this.animTime += dt;
    this.stateTimer += 1;
    if (this.flash > 0) this.flash--;
    if (this.guardFlash > 0) this.guardFlash--;
    if (this.parryCooldown > 0) this.parryCooldown--;
    if (this.throwCooldown > 0) this.throwCooldown--;
    if (this.superArmor > 0) this.superArmor--;
    if (this.counterReady > 0) this.counterReady--;
    if (this.bufferedLight > 0) this.bufferedLight--;
    if (this.bufferedHeavy > 0) this.bufferedHeavy--;
    if (this.comboTimer > 0) { this.comboTimer--; if (this.comboTimer === 0) { this.combo = 0; this.juggleHits = 0; } }
    if (this.hitConfirmFlash > 0) this.hitConfirmFlash--;

    if (this.ko) {
      // ragdoll slide
      this.vx *= 0.93;
      this.x += this.vx * dt;
      this.vy += GRAVITY * 0.5 * dt;
      this.y += this.vy * dt;
      if (this.y > FLOOR_Y) { this.y = FLOOR_Y; this.vy = 0; this.vx *= 0.7; }
      this.x = clamp(this.x, STAGE_LEFT + 20, STAGE_RIGHT - 20);
      return;
    }

    if (game.introLock) {
      this.state = "idle";
      this.blocking = false;
      this.vx = 0;
      return;
    }

    if (this.state === "thrown") {
      this.vx *= 0.96;
      this.x = clamp(this.x + this.vx * dt, STAGE_LEFT + 20, STAGE_RIGHT - 20);
      if (this.stateTimer > 20) this.state = "idle";
      return;
    }

    if (this.parryWindow > 0) {
      this.parryWindow--;
      if (this.parryWindow === 1) {
        // parry whiff
        this.state = "parry";
      }
    }
    if (this.state === "parry" && this.stateTimer > 19) {
      this.state = "idle";
      this.stateTimer = 0;
    }

    if (this.hitstun > 0) {
      this.hitstun--;
      this.state = "hit";
      this.expression = "hurt";
      this.stateTimer = 0;
    } else if (this.blockstun > 0) {
      this.blockstun--;
      this.state = "block";
      this.blocking = true;
      this.stateTimer = 0;
    }

    // attack progression
    if (this.state === "attack" && this.move) {
      this.attackTimer++;
      const total = this.move.startup + this.move.active + this.move.recovery;
      if (this.attackTimer >= total) {
        this.state = this.airborne ? "jump" : "idle";
        this.attack = null;
        this.move = null;
        this.attackKind = "";
        this.stateTimer = 0;
        this.expression = "angry";
      }
    }

    const blocked = this.hitstun > 0 || this.state === "attack" || this.state === "parry" || this.state === "super";
    const grounded = this.y >= FLOOR_Y - 0.5 && !this.airborne;
    this.crouching = false;

    if (!blocked) {
      const dir = controls.left ? -1 : controls.right ? 1 : 0;
      const away = this.facing === 1 ? controls.left : controls.right;
      this.walkDir = dir;
      if (grounded) {
        if (controls.down) {
          this.crouching = true;
          this.state = "crouch";
          this.vx = 0;
          this.blocking = !!away;
          if (this.blocking) this.state = "block";
        } else if (away && this.hitstun === 0) {
          this.blocking = true;
          this.state = "block";
          this.vx = dir * 20;
        } else {
          this.blocking = false;
          const speed = this.def.walk * (dir === this.facing ? 1 : 0.82);
          this.vx = dir * speed;
          if (dir === 0) this.state = "idle";
          else this.state = "walk";
        }
        if (controls.up && grounded) {
          this.vy = -this.def.jump;
          this.airborne = true;
          this.state = "jump";
          this.blocking = false;
          this.crouching = false;
          game.sound?.play("jump", 0.7);
        }
      } else {
        if (dir) this.vx += dir * 620 * dt;
        this.vx = clamp(this.vx, -this.def.walk * 1.15, this.def.walk * 1.15);
        this.blocking = false;
        this.state = "jump";
      }
      // combat buttons handled by game for edge presses
    } else {
      this.blocking = this.state === "block";
      this.vx *= 0.82;
    }

    // gravity and ground
    if (this.airborne) {
      this.vy += GRAVITY * dt;
      if (this.state !== "attack" && this.state !== "hit" && this.state !== "super") this.state = "jump";
      if (this.y >= FLOOR_Y && this.vy > 0) {
        this.y = FLOOR_Y;
        this.vy = 0;
        this.airborne = false;
        this.juggleHits = 0;
        this.state = "idle";
        if (this.hitstun > 0) { this.hitstun = Math.max(this.hitstun, 8); this.state = "hit"; }
        game.sound?.play("land", 0.4);
      }
    }
    if (!this.airborne && !this.crouching) this.y = FLOOR_Y;

    // movement integration
    this.x += this.vx * dt;
    if (!this.airborne) this.vx *= 0.72;
    if (Math.abs(this.vx) < 2) this.vx = 0;
    this.x = clamp(this.x, STAGE_LEFT + 20, STAGE_RIGHT - 20);
    if (grounded && this.hitstun === 0) this.y = FLOOR_Y;

    // auto-face while neutral
    if (!blocked && this.hitstun === 0 && this.state !== "hit") {
      const opp = game.opponentOf(this);
      if (opp && Math.abs(opp.x - this.x) > 10) {
        const shouldFace = opp.x > this.x ? 1 : -1;
        if (this.state === "idle" || this.state === "walk" || this.state === "crouch" || this.state === "block") this.facing = shouldFace;
      }
    }

    // visual interpolation
    this.drawX = this.x;
    this.drawY = this.y;
  }

  interpolate(alpha) {
    this.renderX = this.prevX + (this.x - this.prevX) * alpha;
    this.renderY = this.prevY + (this.y - this.prevY) * alpha;
    this.drawX = this.renderX;
    this.drawY = this.renderY;
  }
}

export { aabb };
