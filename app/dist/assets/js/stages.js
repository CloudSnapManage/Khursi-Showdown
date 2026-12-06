/* Himalayan stages: animated backdrops and mild, telegraphed hazards. */
import { Art } from "./art.js";
import { clamp } from "./physics.js";

const STAGE_IDS = ["sansad", "maitighar", "pokhara"];

function makeHazard() {
  return {
    active: false, kind: "", phase: "warn", x: 0, y: 0, vx: 0, vy: 0, w: 40, h: 40,
    t: 0, timer: 0, warn: 60, damage: 38, hit: false, dir: 1, label: "", shape: "",
  };
}

export class Stage {
  constructor(id, hazardsOn, sound) {
    this.id = STAGE_IDS.includes(id) ? id : STAGE_IDS[0];
    this.hazardsOn = hazardsOn;
    this.sound = sound;
    this.reset();
  }

  reset() {
    this.frame = 0;
    this.nextHazard = 320 + Math.random() * 160;
    this.hazards = Array.from({ length: 7 }, makeHazard);
    this.dynamic = {
      busX: -400, boatX: 120, gust: 0, banner: 0, traffic: Math.random() * 300,
    };
    this.activeHazard = null;
  }

  setHazards(on) { this.hazardsOn = on; }

  /** Called by the game every active frame. */
  update(fighters, game) {
    this.frame++;
    const d = this.dynamic;
    d.traffic += 0.6;
    d.boatX += 0.12;
    if (d.boatX > 1500) d.boatX = -300;
    if (d.busX > 1500) d.busX = -800;
    if (this.id === "maitighar" && this.frame % 640 === 300) d.busX = -700;
    if (d.busX >= -700) d.busX += 4.4;
    if (d.gust > 0) d.gust--;

    if (this.hazardsOn) {
      this.nextHazard--;
      if (this.nextHazard <= 0 && !this.activeHazard) this.spawn();
      let live = null;
      for (const h of this.hazards) {
        if (!h.active) continue;
        h.t++;
        if (h.phase === "warn") {
          if (h.t >= h.warn) { h.phase = "active"; h.t = 0; }
        } else if (h.phase === "active") {
          this.moveHazard(h);
          if (!h.hit) this.hitFighters(h, fighters, game);
          if (h.t > h.timer) { h.active = false; h.phase = "warn"; h.hit = false; }
        }
        if (h.active) live = h;
      }
      this.activeHazard = live;
    } else {
      for (const h of this.hazards) h.active = false;
      this.activeHazard = null;
    }
    if (this.id === "pokhara" && this.frame % 900 === 420) d.gust = 90;
    if (this.id === "maitighar" && this.frame % 780 === 220) d.banner = 80;
    if (d.banner > 0) d.banner--;
  }

  spawn() {
    const h = this.hazards.find(x => !x.active);
    if (!h) return;
    h.active = true;
    h.phase = "warn";
    h.t = 0;
    h.hit = false;
    h.dir = Math.random() < 0.5 ? -1 : 1;
    if (this.id === "sansad") {
      if (Math.random() < 0.55) {
        h.kind = "chair";
        h.x = 280 + Math.random() * 720;
        h.y = -80;
        h.w = 56; h.h = 58;
        h.warn = 62;
        h.timer = 130;
        h.label = "CHAIR INCOMING";
      } else {
        h.kind = "mic";
        h.x = 640 + (Math.random() < 0.5 ? -180 : 180);
        h.y = 300;
        h.w = 52; h.h = 80;
        h.warn = 46;
        h.timer = 110;
        h.t = 0;
        h.label = "MIC SWING";
      }
    } else if (this.id === "maitighar") {
      h.kind = "traffic";
      h.x = h.dir === 1 ? -120 : 1400;
      h.y = 536;
      h.w = 128; h.h = 78;
      h.warn = 66;
      h.timer = 150;
      h.label = "HORN! TRAFFIC";
    } else {
      if (Math.random() < 0.58) {
        h.kind = "wake";
        h.x = h.dir === 1 ? -80 : 1360;
        h.y = 556;
        h.w = 80; h.h = 60;
        h.warn = 62;
        h.timer = 145;
        h.label = "BOAT WAKE";
      } else {
        h.kind = "gust";
        h.x = 640; h.y = 300;
        h.w = 1280; h.h = 400;
        h.warn = 70;
        h.timer = 82;
        h.label = "GUST OF WIND";
        this.dynamic.gust = 110;
      }
    }
    this.nextHazard = 520 + Math.random() * 260;
    this.sound?.play(this.id === "maitighar" ? "horn" : this.id === "sansad" ? "chair" : "whoosh", 0.6);
  }

  moveHazard(h) {
    if (h.kind === "chair") {
      h.vy += 1.7;
      h.y += h.vy;
      if (h.y > 560) { h.y = 560; h.vy = 0; }
    } else if (h.kind === "mic") {
      h.x += h.dir * 5.2;
      h.y = 300 + Math.sin(h.t * 0.1) * 70;
    } else if (h.kind === "traffic") {
      h.x += h.dir * 8.4;
    } else if (h.kind === "wake") {
      h.x += h.dir * 6.2;
    }
    if (h.kind === "gust") {
      h.x = 640;
    }
  }

  hazardBox(h) {
    if (h.kind === "mic") return { x: h.x - 26, y: h.y, w: 52, h: 78 };
    if (h.kind === "gust") return { x: 0, y: 240, w: 1280, h: 380 };
    return { x: h.x - h.w / 2, y: h.y, w: h.w, h: h.h };
  }

  hitFighters(h, fighters, game) {
    if (h.phase !== "active") return;
    if (h.kind === "gust") {
      for (const f of fighters) {
        if (f.ko) continue;
        const push = (f.x < 640 ? -1 : 1) * 2.2;
        f.x = clamp(f.x + push, 100, 1180);
        f.vx += push * 8;
      }
      if (h.t > 45) h.hit = true;
      return;
    }
    const box = this.hazardBox(h);
    let any = false;
    for (const f of fighters) {
      if (f.ko || f.invuln > 0) continue;
      const hb = f.getHurtbox();
      if (box.x < hb.x + hb.w && box.x + box.w > hb.x && box.y < hb.y + hb.h && box.y + box.h > hb.y) {
        any = true;
        if (h.kind === "traffic") {
          f.hitstun = 26;
          f.state = "hit";
          f.expression = "hurt";
          f.vx = h.dir * 300;
          f.health = Math.max(0, f.health - 42);
        } else if (h.kind === "wake") {
          f.hitstun = 20;
          f.state = "hit";
          f.vx = h.dir * 250;
          f.vy = -360;
          f.airborne = true;
          f.health = Math.max(0, f.health - 34);
        } else if (h.kind === "chair") {
          f.hitstun = 30;
          f.state = "hit";
          f.expression = "hurt";
          f.vx = (f.x < 640 ? -1 : 1) * 180;
          f.health = Math.max(0, f.health - 46);
        } else if (h.kind === "mic") {
          f.hitstun = 24;
          f.state = "hit";
          f.vx = h.dir * 220;
          f.health = Math.max(0, f.health - 38);
        }
        f.flash = 8;
        game.shake = Math.max(game.shake, 7);
        game.hitstop = Math.max(game.hitstop, 4);
        game.spawnBurst(f.x, f.y - 100, "#ffd23f", 12);
        game.addDamageNumber(f.x, f.y - 160, 40, "#ffb43a");
        game.sound?.play("chair", 0.8);
        game.callout(h.label, h.kind === "traffic" ? "ट्राफिक!" : "सावधान!", "#ffd23f");
        if (f.health <= 0) f.knockOut(game);
      }
    }
    if (any) h.hit = true;
  }

  /** Telegraph marker for the AI and for the HUD. */
  threat() {
    const h = this.activeHazard;
    if (!h || h.phase !== "warn") return null;
    return { x: h.x, frames: h.warn - h.t, kind: h.kind };
  }

  drawBack(ctx, frame) {
    ctx.drawImage(Art.stage(this.id), 0, 0, 1280, 720);
    const d = this.dynamic;
    if (this.id === "maitighar") {
      // moving bus in the mid background
      if (d.busX > -800 && d.busX < 1400) this.drawBus(ctx, d.busX, 492);
      // waving banners
      const wobble = Math.sin(frame * 0.06) * 0.16;
      ctx.save();
      ctx.globalAlpha = 0.9;
      const cols = ["#c93636", "#e5b93c", "#2f69b8", "#3a9b62"];
      for (let i = 0; i < 8; i++) {
        const bx = 90 + i * 160;
        ctx.save();
        ctx.translate(bx, 434 + i * 3);
        ctx.rotate(wobble * (i % 2 ? 1 : -1));
        ctx.fillStyle = cols[i % 4];
        ctx.fillRect(0, 0, 60, 52);
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.fillRect(0, 40, 60, 12);
        ctx.restore();
      }
      ctx.restore();
    } else if (this.id === "pokhara") {
      // shimmer and boats
      ctx.save();
      ctx.globalAlpha = 0.32;
      ctx.strokeStyle = "#ffe4b0";
      for (let i = 0; i < 12; i++) {
        const y = 520 + i * 9;
        const x = 120 + ((i * 147 + frame * 0.5) % 1040);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 34 + (i % 4) * 10, y);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
      // bobbing boat
      ctx.save();
      ctx.translate(d.boatX, 584 + Math.sin(frame * 0.04) * 2);
      ctx.fillStyle = "#f0e2c4";
      ctx.beginPath(); ctx.moveTo(-24, 0); ctx.quadraticCurveTo(0, 10, 24, 0); ctx.lineTo(18, 7); ctx.quadraticCurveTo(0, 14, -18, 7); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#3a2a1a"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#e5b93c"; ctx.fillRect(-2, -22, 4, 22);
      ctx.restore();
    } else {
      // drifting papers
      ctx.save();
      ctx.globalAlpha = 0.5;
      for (let i = 0; i < 6; i++) {
        const x = (i * 233 + frame * 0.4) % 1320 - 20;
        const y = 180 + ((i * 91 + frame * 0.2) % 320);
        ctx.save(); ctx.translate(x, y); ctx.rotate(frame * 0.01 + i);
        ctx.fillStyle = "#f4ead8"; ctx.fillRect(-5, -3, 10, 7);
        ctx.strokeStyle = "#9a8667"; ctx.lineWidth = 0.8; ctx.strokeRect(-5, -3, 10, 7);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  drawBus(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    const body = "#1f6b5a";
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.roundRect(0, 0, 250, 82, 8);
    ctx.fill();
    ctx.fillStyle = "#164a3e";
    ctx.fillRect(0, 58, 250, 24);
    ctx.fillStyle = "#bfe8e3";
    for (let i = 0; i < 5; i++) ctx.fillRect(16 + i * 44, 14, 34, 26);
    ctx.fillStyle = "#ffd23f";
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.fillText("NAYA BATO", 18, 52);
    ctx.fillStyle = "#2a1a10";
    ctx.beginPath(); ctx.arc(48, 86, 12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(204, 86, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffe9b8";
    ctx.beginPath(); ctx.arc(250, 44, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawHazards(ctx, frame) {
    for (const h of this.hazards) {
      if (!h.active) continue;
      if (h.phase === "warn") this.drawWarning(ctx, h, frame);
      else this.drawHazard(ctx, h, frame);
    }
  }

  drawWarning(ctx, h, frame) {
    const pulse = 0.5 + Math.sin(frame * 0.35) * 0.25;
    ctx.save();
    if (h.kind === "chair") {
      ctx.globalAlpha = pulse;
      ctx.fillStyle = "#000";
      ctx.beginPath(); ctx.ellipse(h.x, 606, 40, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(255,210,63,0.9)";
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 8]);
      ctx.beginPath(); ctx.moveTo(h.x, 70); ctx.lineTo(h.x, 580); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#ffd23f";
      ctx.font = "700 15px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("!", h.x, 552);
      ctx.font = "700 11px system-ui, sans-serif";
      ctx.fillText("CHAIR", h.x, 572);
    } else if (h.kind === "mic") {
      ctx.strokeStyle = "rgba(255,210,63,0.55)";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.arc(640, 0, 640, 0.7, 1.4); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(255,210,63,0.85)";
      ctx.font = "700 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("MIC!", h.x, h.y + 20);
    } else if (h.kind === "traffic" || h.kind === "wake") {
      ctx.globalAlpha = pulse + 0.2;
      ctx.fillStyle = h.kind === "traffic" ? "#ffd23f" : "#7dd3fc";
      ctx.beginPath();
      const ax = h.dir === 1 ? 30 : 1250;
      ctx.moveTo(ax, 540);
      ctx.lineTo(ax + h.dir * 40, 512);
      ctx.lineTo(ax + h.dir * 40, 568);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = h.kind === "traffic" ? "#ffd23f" : "#7dd3fc";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 7]);
      ctx.beginPath(); ctx.moveTo(0, 560); ctx.lineTo(1280, 560); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = "700 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff3dc";
      ctx.fillText(h.kind === "traffic" ? "HORN! DODGE" : "WAKE INCOMING", 640, 520);
    } else if (h.kind === "gust") {
      ctx.strokeStyle = "rgba(125,211,252,0.65)";
      ctx.lineWidth = 4;
      for (let i = 0; i < 5; i++) {
        const y = 250 + i * 55 + Math.sin(frame * 0.1 + i) * 8;
        ctx.beginPath(); ctx.moveTo(120, y); ctx.quadraticCurveTo(640, y - 30, 1160, y); ctx.stroke();
      }
      ctx.fillStyle = "#bde9ff";
      ctx.font = "700 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("GUST OF WIND", 640, 230);
    }
    ctx.restore();
  }

  drawHazard(ctx, h, frame) {
    ctx.save();
    if (h.kind === "chair") {
      const swing = Math.sin(frame * 0.3) * 0.35;
      ctx.translate(h.x, h.y);
      ctx.rotate(swing);
      ctx.fillStyle = "#3a2414";
      ctx.fillRect(-22, -28, 44, 10);
      ctx.fillRect(-18, -18, 8, 34);
      ctx.fillRect(10, -18, 8, 34);
      ctx.fillStyle = "#8a4b1f";
      ctx.fillRect(-22, -26, 44, 22);
      ctx.strokeStyle = "#1b0f08";
      ctx.lineWidth = 2;
      ctx.strokeRect(-22, -28, 44, 44);
    } else if (h.kind === "mic") {
      ctx.translate(h.x, h.y);
      ctx.rotate(Math.sin(frame * 0.2) * 0.5);
      ctx.strokeStyle = "#2a2018"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, -80); ctx.lineTo(0, 0); ctx.stroke();
      ctx.fillStyle = "#d9c2a3";
      ctx.beginPath(); ctx.ellipse(0, 10, 17, 23, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#4a3320"; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = "#8a6a44"; ctx.lineWidth = 1.4;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(-13, i * 8); ctx.lineTo(13, i * 8); ctx.stroke(); }
    } else if (h.kind === "traffic") {
      ctx.translate(h.x, h.y);
      ctx.scale(h.dir, 1);
      ctx.fillStyle = "#d6452f";
      ctx.beginPath(); ctx.roundRect(-44, 0, 88, 38, 8); ctx.fill();
      ctx.fillStyle = "#2a1a10";
      ctx.beginPath(); ctx.arc(-24, 40, 11, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(24, 40, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffe9b8";
      ctx.beginPath(); ctx.arc(38, 10, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#7a2018";
      ctx.fillRect(-20, 8, 28, 12);
    } else if (h.kind === "wake") {
      ctx.translate(h.x, h.y);
      ctx.fillStyle = "rgba(190,235,245,0.85)";
      ctx.beginPath();
      ctx.ellipse(0, 30, 40, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2f6d74";
      ctx.beginPath();
      ctx.moveTo(-40, 18); ctx.quadraticCurveTo(0, 54, 40, 18); ctx.lineTo(32, 40); ctx.quadraticCurveTo(0, 66, -32, 40); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-40, 30); ctx.quadraticCurveTo(0, 58, 40, 30); ctx.stroke();
    } else if (h.kind === "gust") {
      ctx.globalAlpha = 0.22;
      const gr = ctx.createLinearGradient(0, 0, 1280, 0);
      gr.addColorStop(0, "rgba(190,235,255,0)");
      gr.addColorStop(0.5, "rgba(190,235,255,0.9)");
      gr.addColorStop(1, "rgba(190,235,255,0)");
      ctx.fillStyle = gr;
      ctx.fillRect(0, 300, 1280, 300);
    }
    ctx.restore();
  }
}

export { STAGE_IDS };
