/* Original canvas caricature art: portraits, fighters, stages, props. */
import { ROSTER } from "./roster.js";

const OUTLINE = "#1b0f08";
const PORTRAIT_SIZE = 260;
const STAGE_W = 1280;
const STAGE_H = 720;

const portraitCache = new Map();
const stageCache = new Map();
const thumbCache = new Map();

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

function ellipse(ctx, x, y, rx, ry, fill, stroke) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); }
}

function poly(ctx, pts, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); }
}

function limb(ctx, x1, y1, x2, y2, x3, y3, width, color) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.stroke();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.stroke();
}

function headShape(ctx, cx, cy, rx, ry, skin) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawEyes(ctx, cx, cy, rx, look, expression, glasses) {
  const lx = cx - rx * 0.34 + look;
  const rx2 = cx + rx * 0.3 + look;
  if (expression === "hurt" || expression === "ko") {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(lx - 6, cy - 3); ctx.lineTo(lx + 6, cy + 3); ctx.moveTo(lx - 6, cy + 3); ctx.lineTo(lx + 6, cy - 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(rx2 - 6, cy - 3); ctx.lineTo(rx2 + 6, cy + 3); ctx.moveTo(rx2 - 6, cy + 3); ctx.lineTo(rx2 + 6, cy - 3); ctx.stroke();
  } else {
    ellipse(ctx, lx, cy, 4.2, 5.2, "#20130c");
    ellipse(ctx, rx2, cy, 4.2, 5.2, "#20130c");
    ellipse(ctx, lx + 1, cy - 1.5, 1.2, 1.4, "#fff3dc");
    ellipse(ctx, rx2 + 1, cy - 1.5, 1.2, 1.4, "#fff3dc");
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.4;
    const brow = expression === "angry" ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(lx - 7, cy - 10); ctx.lineTo(lx + 7, cy - 10 + brow);
    ctx.moveTo(rx2 - 7, cy - 10 + brow); ctx.lineTo(rx2 + 7, cy - 10);
    ctx.stroke();
  }
  if (glasses) {
    ctx.strokeStyle = "#2a2118";
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.roundRect(lx - 9, cy - 8, 18, 15, 3); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(rx2 - 9, cy - 8, 18, 15, 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(lx + 9, cy - 1); ctx.lineTo(rx2 - 9, cy - 1); ctx.stroke();
  }
}

function drawHat(ctx, kind, cx, cy, rx, colors, t = 0) {
  const { ac, trim, hair } = colors;
  if (kind === "topi") {
    poly(ctx, [[cx - rx * 0.9, cy - rx * 0.48], [cx - rx * 0.7, cy - rx * 1.02], [cx + rx * 0.7, cy - rx * 1.02], [cx + rx * 0.92, cy - rx * 0.45]], "#f2ead6", OUTLINE);
    ctx.strokeStyle = "rgba(80,60,40,0.5)"; ctx.lineWidth = 1.2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(cx + i * 7, cy - rx * 0.95); ctx.lineTo(cx + i * 9, cy - rx * 0.52); ctx.stroke();
    }
    ctx.fillStyle = trim;
    ctx.fillRect(cx - rx * 0.9, cy - rx * 0.58, rx * 1.82, 4);
  } else if (kind === "bandana") {
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.ellipse(cx, cy - rx * 0.62, rx * 0.98, rx * 0.42, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2.4; ctx.stroke();
    poly(ctx, [[cx + rx * 0.7, cy - rx * 0.66], [cx + rx * 1.4, cy - rx * 0.5], [cx + rx * 0.74, cy - rx * 0.35]], trim, OUTLINE);
  } else if (kind === "royalcap") {
    poly(ctx, [[cx - rx * 0.9, cy - rx * 0.6], [cx - rx * 0.8, cy - rx * 1.12], [cx + rx * 0.8, cy - rx * 1.12], [cx + rx * 0.95, cy - rx * 0.58]], "#2e2340", OUTLINE);
    ctx.fillStyle = trim;
    ctx.fillRect(cx - rx * 0.82, cy - rx * 0.74, rx * 1.68, 5);
    ellipse(ctx, cx, cy - rx * 0.86, 5, 5, ac);
  } else if (kind === "bob") {
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.ellipse(cx, cy - rx * 0.12, rx * 1.06, rx * 1.06, 0, Math.PI * 0.85, Math.PI * 2.15);
    ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.92, cy + rx * 0.28, rx * 0.27, rx * 0.62, -0.14, 0, Math.PI * 2);
    ctx.ellipse(cx + rx * 0.94, cy + rx * 0.28, rx * 0.25, rx * 0.62, 0.14, 0, Math.PI * 2);
    ctx.fillStyle = hair; ctx.fill();
  } else if (kind === "cap") {
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.ellipse(cx, cy - rx * 0.55, rx * 0.98, rx * 0.55, 0, Math.PI, Math.PI * 2);
    ctx.fill(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = trim;
    rr(ctx, cx + rx * 0.1, cy - rx * 0.62, rx * 1.08, 7, 3); ctx.fill(); ctx.stroke();
    ellipse(ctx, cx - rx * 0.2, cy - rx * 0.92, 3, 3, ac);
  } else if (kind === "crown") {
    poly(ctx, [[cx - rx * 0.88, cy - rx * 0.66], [cx - rx * 0.96, cy - rx * 1.28], [cx - rx * 0.38, cy - rx * 0.93], [cx, cy - rx * 1.38], [cx + rx * 0.38, cy - rx * 0.93], [cx + rx * 0.96, cy - rx * 1.28], [cx + rx * 0.88, cy - rx * 0.66]], "#e8b83a", OUTLINE);
    ellipse(ctx, cx, cy - rx * 0.9, 4.5, 4.5, "#b91c1c");
    ellipse(ctx, cx - rx * 0.55, cy - rx * 0.85, 3.4, 3.4, "#1d4ed8");
    ellipse(ctx, cx + rx * 0.55, cy - rx * 0.85, 3.4, 3.4, "#15803d");
  } else if (kind === "helmet") {
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.ellipse(cx, cy - rx * 0.55, rx * 1.02, rx * 0.64, 0, Math.PI, Math.PI * 2);
    ctx.fill(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2.6; ctx.stroke();
    rr(ctx, cx - rx * 1.08, cy - rx * 0.62, rx * 2.16, 6, 3); ctx.fillStyle = trim; ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    rr(ctx, cx - rx * 0.6, cy - rx * 0.95, rx * 0.4, 5, 2); ctx.fill();
  } else if (kind === "gamchha") {
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.ellipse(cx, cy - rx * 0.5, rx * 0.98, rx * 0.35, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.strokeStyle = ac; ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(cx + i * 7, cy - rx * 0.78); ctx.lineTo(cx + i * 8, cy - rx * 0.26); ctx.stroke();
    }
  }
}

function drawFace(ctx, def, colors, cx, cy, rx, ry, expression, look) {
  headShape(ctx, cx, cy, rx, ry, colors.skin);
  // ear
  ellipse(ctx, cx - rx * 0.98, cy + 2, 5, 8, colors.skin, OUTLINE);
  ellipse(ctx, cx + rx * 0.98, cy + 2, 5, 8, colors.skin, OUTLINE);
  drawEyes(ctx, cx, cy - ry * 0.12, rx, look, expression, def.art.glasses);
  // nose
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + 1, cy + ry * 0.1);
  ctx.quadraticCurveTo(cx + 9, cy + ry * 0.28, cx + 1, cy + ry * 0.34);
  ctx.stroke();
  // mouth
  ctx.beginPath();
  if (expression === "hurt" || expression === "ko") {
    ctx.ellipse(cx + 3, cy + ry * 0.62, 8, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#5a1b0e"; ctx.fill();
  } else if (expression === "shout") {
    ctx.ellipse(cx + 3, cy + ry * 0.6, 7, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#5a1b0e"; ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.stroke();
  } else {
    ctx.moveTo(cx - 8, cy + ry * 0.6);
    ctx.quadraticCurveTo(cx + 2, cy + ry * 0.7, cx + 12, cy + ry * 0.55);
    ctx.stroke();
  }
  if (def.art.mustache) {
    ctx.fillStyle = colors.hair;
    ctx.beginPath();
    ctx.ellipse(cx + 2, cy + ry * 0.5, 15, 5, 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.6; ctx.stroke();
  }
  if (def.art.beard) {
    ctx.fillStyle = colors.hair;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.7, cy + ry * 0.45);
    ctx.quadraticCurveTo(cx, cy + ry * 1.42, cx + rx * 0.72, cy + ry * 0.42);
    ctx.quadraticCurveTo(cx, cy + ry * 0.7, cx - rx * 0.7, cy + ry * 0.45);
    ctx.fill();
  }
  drawHat(ctx, def.art.hat, cx, cy, rx, colors);
}

function drawProp(ctx, def, colors, x, y, pose) {
  const prop = def.art.prop;
  ctx.save();
  if (prop === "mic") {
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y + 22); ctx.lineTo(x + 3, y - 6); ctx.stroke();
    ellipse(ctx, x + 3, y - 10, 6, 8, colors.trim, OUTLINE);
    ctx.strokeStyle = "#d9c2a3"; ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(x - 2, y - 14 + i * 3); ctx.lineTo(x + 8, y - 14 + i * 3); ctx.stroke(); }
  } else if (prop === "cane") {
    ctx.strokeStyle = "#5a3a1f"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, y + 40); ctx.lineTo(x, y - 38); ctx.stroke();
    ctx.strokeStyle = colors.accent; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(x, y - 40, 8, Math.PI, Math.PI * 2.1); ctx.stroke();
  } else if (prop === "lathi") {
    ctx.strokeStyle = "#7a4a22"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x - 8, y + 60); ctx.lineTo(x + 6, y - 60); ctx.stroke();
    ctx.strokeStyle = colors.trim; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 5, y + 44); ctx.lineTo(x + 7, y - 44); ctx.stroke();
  } else if (prop === "clipboard") {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.18);
    rr(ctx, -14, -19, 28, 38, 3); ctx.fillStyle = "#e8ddc4"; ctx.fill(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = "#6b5a44";
    for (let i = -10; i < 12; i += 6) { ctx.fillRect(-9, i, 18, 2); }
    ctx.fillStyle = colors.trim; ctx.fillRect(-6, -23, 12, 6);
    ctx.restore();
  } else if (prop === "phone") {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.12);
    rr(ctx, -8, -15, 16, 30, 3); ctx.fillStyle = "#141414"; ctx.fill(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#7dd3fc"; ctx.fillRect(-6, -11, 12, 21);
    ctx.restore();
  } else if (prop === "seal") {
    ctx.fillStyle = colors.accent;
    ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = "#7a4a0f"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.stroke();
  } else if (prop === "umbrella") {
    ctx.strokeStyle = "#3a2a20"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y + 44); ctx.lineTo(x, y - 30); ctx.stroke();
    ctx.strokeStyle = colors.trim; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(x, y - 30, 17, Math.PI, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function fighterPose(f, t) {
  const p = { crouch: 0, bob: 0, lean: 0, head: 0, armL: [0, 0], armR: [0, 0], legL: [0, 0], legR: [0, 0], rot: 0, prone: false, scale: 1 };
  const state = f.state;
  const phase = t * 9;
  if (state === "ko") { p.prone = true; return p; }
  if (state === "crouch") p.crouch = 1;
  if (state === "walk") { p.bob = Math.abs(Math.sin(phase)) * -2; p.legL[0] = Math.sin(phase) * 0.55; p.legR[0] = -Math.sin(phase) * 0.55; p.armL[0] = -Math.sin(phase) * 0.3; p.armR[0] = Math.sin(phase) * 0.3; p.lean = 0.04; }
  if (state === "jump") { p.legL[0] = 0.5; p.legR[0] = 0.35; p.armL[0] = -0.5; p.armR[0] = 0.7; p.crouch = 0.4; }
  if (state === "block") { p.lean = -0.06; p.armL[0] = -1.2; p.armR[0] = -1.05; }
  if (state === "parry") { p.lean = 0.02; p.armL[0] = -1.35; p.armR[0] = -1.2; }
  if (state === "hit") { p.lean = -0.22; p.head = -0.16; p.armL[0] = -0.6; p.armR[0] = -0.9; }
  if (state === "attack") {
    const kind = f.attackKind;
    if (kind === "light") { p.lean = 0.1; p.armR[0] = 1.35; p.armR[1] = -0.1; }
    else if (kind === "heavy") { p.lean = 0.12; p.legR[0] = 1.05; p.legR[1] = 0.1; p.armL[0] = -0.7; p.armR[0] = 0.4; }
    else if (kind === "sweep") { p.crouch = 1; p.lean = 0.16; p.legR[0] = 1.35; p.legR[1] = 0.25; }
    else if (kind === "launcher") { p.lean = 0.08; p.armR[0] = 1.9; p.armR[1] = 0.0; p.crouch = 0.15; }
    else if (kind === "throw") { p.lean = 0.14; p.armL[0] = 1.25; p.armR[0] = 1.3; }
    else if (kind === "air") { p.legR[0] = 1.0; p.legL[0] = 0.2; p.lean = 0.15; }
    else if (kind === "special") { p.lean = 0.04; p.armL[0] = 1.9; p.armR[0] = 1.9; p.bob = -3; }
    else if (kind === "counter") { p.armL[0] = 1.2; p.armR[0] = 1.15; p.lean = -0.05; }
  }
  if (state === "super") { p.armL[0] = -1.8; p.armR[0] = -1.75; p.lean = 0.02; p.bob = -8; }
  if (state === "idle") { p.bob = Math.sin(t * 2.4) * 1.4; p.armL[0] = -0.15; p.armR[0] = 0.12; }
  if (state === "win") { p.armR[0] = -2.2; p.armL[0] = -0.2; }
  return p;
}

export const Art = {
  preload(onProgress) {
    const tasks = [];
    for (const def of ROSTER) {
      for (let v = 0; v < def.palettes.length; v++) {
        tasks.push({ kind: "portrait", def, v });
      }
    }
    for (const id of ["sansad", "maitighar", "pokhara"]) tasks.push({ kind: "stage", id });
    return new Promise(resolve => {
      let done = 0;
      const step = () => {
        if (tasks.length === 0) { resolve(); return; }
        const task = tasks.shift();
        if (task.kind === "portrait") {
          const key = task.def.id + ":" + task.v;
          if (!portraitCache.has(key)) {
            const c = document.createElement("canvas");
            c.width = PORTRAIT_SIZE; c.height = PORTRAIT_SIZE;
            this._drawPortrait(c.getContext("2d"), task.def, task.v);
            portraitCache.set(key, c);
          }
        } else {
          if (!stageCache.has(task.id)) {
            const c = document.createElement("canvas");
            c.width = STAGE_W; c.height = STAGE_H;
            this._drawStageStatic(c.getContext("2d"), task.id);
            stageCache.set(task.id, c);
          }
        }
        done++;
        onProgress?.(done / (done + tasks.length));
        if (tasks.length === 0) resolve();
        else setTimeout(step, 0);
      };
      step();
    });
  },

  portrait(def, variant) {
    const key = def.id + ":" + variant;
    if (!portraitCache.has(key)) {
      const c = document.createElement("canvas");
      c.width = PORTRAIT_SIZE; c.height = PORTRAIT_SIZE;
      this._drawPortrait(c.getContext("2d"), def, variant);
      portraitCache.set(key, c);
    }
    return portraitCache.get(key);
  },

  stage(id) {
    if (!stageCache.has(id)) {
      const c = document.createElement("canvas");
      c.width = STAGE_W; c.height = STAGE_H;
      this._drawStageStatic(c.getContext("2d"), id);
      stageCache.set(id, c);
    }
    return stageCache.get(id);
  },

  stageThumb(id, w, h) {
    const key = id + ":" + w + "x" + h;
    if (!thumbCache.has(key)) {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const ctx = c.getContext("2d");
      ctx.drawImage(this.stage(id), 0, 0, STAGE_W, STAGE_H, 0, 0, w, h);
      thumbCache.set(key, c);
    }
    return thumbCache.get(key);
  },

  drawPortraitInto(canvas, def, variant) {
    const src = this.portrait(def, variant);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 120;
    const h = canvas.clientHeight || 120;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(src, 0, 0, w, h);
  },

  _drawPortrait(ctx, def, variant) {
    const colors = def.palettes[variant] || def.palettes[0];
    const W = PORTRAIT_SIZE, H = PORTRAIT_SIZE;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, colors.bg);
    bg.addColorStop(1, "#140a05");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // sun rays
    ctx.save();
    ctx.translate(W / 2, H * 0.44);
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = def.partyColor;
    for (let i = 0; i < 14; i++) {
      ctx.rotate(Math.PI * 2 / 14);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W, 18);
      ctx.lineTo(W, -18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // halftone
    ctx.fillStyle = "rgba(255,235,190,0.06)";
    for (let y = 0; y < H; y += 7) {
      for (let x = (y / 7) % 2 ? 4 : 0; x < W; x += 8) ctx.fillRect(x, y, 1.6, 1.6);
    }
    // shoulders
    ctx.save();
    ctx.translate(W / 2, H * 0.97);
    const shoulderW = 42 + (def.art.build === "broad" ? 16 : def.art.build === "slim" ? -2 : 4);
    ctx.beginPath();
    ctx.moveTo(-shoulderW * 2.3, 0);
    ctx.quadraticCurveTo(-shoulderW * 1.7, -H * 0.34, -shoulderW * 0.5, -H * 0.39);
    ctx.lineTo(shoulderW * 0.5, -H * 0.39);
    ctx.quadraticCurveTo(shoulderW * 1.7, -H * 0.34, shoulderW * 2.3, 0);
    ctx.closePath();
    ctx.fillStyle = def.art.coat ? colors.coat : colors.suit;
    ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 5; ctx.stroke();
    // lapels
    ctx.beginPath();
    ctx.moveTo(-shoulderW * 0.5, -H * 0.39);
    ctx.lineTo(0, -H * 0.18);
    ctx.lineTo(shoulderW * 0.5, -H * 0.39);
    ctx.strokeStyle = colors.trim; ctx.lineWidth = 6; ctx.stroke();
    if (def.art.coat) {
      ctx.beginPath();
      ctx.moveTo(-8, -H * 0.37); ctx.lineTo(-6, 0);
      ctx.moveTo(8, -H * 0.37); ctx.lineTo(6, 0);
      ctx.strokeStyle = "rgba(0,0,0,0.28)"; ctx.lineWidth = 2; ctx.stroke();
      // shirt triangle
      poly(ctx, [[-12, -H * 0.37], [12, -H * 0.37], [0, -H * 0.18]], colors.suit, null);
    }
    ctx.restore();
    // neck
    ctx.fillStyle = colors.skin;
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 3;
    rr(ctx, W / 2 - 15, H * 0.62, 30, 34, 8); ctx.fill(); ctx.stroke();
    // head
    drawFace(ctx, def, colors, W / 2, H * 0.44, 47, 54, "angry", 2);
    // party tag
    ctx.save();
    ctx.translate(16, 18);
    ctx.fillStyle = "rgba(5,3,2,0.66)";
    rr(ctx, 0, 0, 64, 20, 4); ctx.fill();
    ctx.fillStyle = def.partyColor;
    ctx.fillRect(0, 0, 4, 20);
    ctx.fillStyle = "#ffe9b8";
    ctx.font = "700 9px system-ui, sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText(def.party.replace("Team ", "").toUpperCase().slice(0, 11), 10, 11);
    ctx.restore();
    // bottom fade
    const fade = ctx.createLinearGradient(0, H * 0.8, 0, H);
    fade.addColorStop(0, "rgba(5,3,2,0)");
    fade.addColorStop(1, "rgba(5,3,2,0.88)");
    ctx.fillStyle = fade;
    ctx.fillRect(0, H * 0.8, W, H * 0.2);
    ctx.fillStyle = "#ffe9b8";
    ctx.font = "400 25px 'Bebas Neue', Impact, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(def.name.toUpperCase(), W / 2, H - 24);
    ctx.textAlign = "left";
    // variant mark
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = "700 9px ui-monospace, monospace";
    ctx.fillText("V" + (variant + 1), W - 28, 26);
    // ink border
    ctx.strokeStyle = "rgba(255,210,63,0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 2, H - 2);
  },

  /* ---------- fighters ---------- */
  drawFighter(ctx, f, alpha = 1, opts = {}) {
    const def = f.def;
    const colors = def.palettes[f.variant] || def.palettes[0];
    const t = f.animTime;
    const pose = f.poseOverride || fighterPose(f, t);
    const x = f.drawX, y = f.drawY;
    const facing = f.facing;
    const scale = f.scale || 1;

    ctx.save();
    // shadow
    if (!pose.prone) {
      const sh = ctx.createRadialGradient(x, y + 4, 2, x, y + 4, 40 * scale);
      sh.addColorStop(0, "rgba(0,0,0,0.42)");
      sh.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.ellipse(x, y + 4, 38 * scale, 9 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.translate(x, y);
    ctx.scale(facing * scale, scale);
    if (pose.prone) {
      ctx.rotate(-0.12);
      ctx.translate(0, -18);
    } else {
      ctx.rotate(pose.lean);
    }
    const crouch = pose.crouch;
    const hipY = -64 + crouch * 28 + pose.bob;
    const shoulderY = -126 + crouch * 50 + pose.bob;
    const headR = 22;
    const headY = shoulderY - 28 + pose.head * 20;
    const legSwing = pose.legL[0];
    const legSwingR = pose.legR[0];
    const bodyLean = 0;
    const bw = def.art.build === "broad" ? 34 : def.art.build === "slim" ? 24 : 28;
    const legColor = colors.coat || colors.suit;
    const limbColor = colors.suit;
    // back arm
    const backArmSw = pose.armL[0];
    limb(ctx, -bw * 0.6, shoulderY + 8, -bw * 0.9 - 4 - backArmSw * 12, shoulderY + 34 + Math.sin(backArmSw) * 16, -bw * 0.5 - 14 - backArmSw * 25, shoulderY + 52 + Math.cos(backArmSw) * 12, 13, colors.skin);
    // back leg
    limb(ctx, -bw * 0.4, hipY, -bw * 0.6 + legSwing * 18, hipY + 30, -bw * 0.4 + legSwing * 42, hipY + 56, 17, legColor);
    // front leg
    limb(ctx, bw * 0.35, hipY, bw * 0.55 - legSwingR * 18, hipY + 30, bw * 0.4 - legSwingR * 46, hipY + 56, 18, legColor);
    // shoes
    ellipse(ctx, -bw * 0.4 + legSwing * 42, hipY + 59, 13, 7, "#2b1a10", OUTLINE);
    ellipse(ctx, bw * 0.4 - legSwingR * 46, hipY + 59, 13, 7, "#2b1a10", OUTLINE);
    // torso
    ctx.beginPath();
    ctx.moveTo(-bw * 0.78, shoulderY + 4);
    ctx.quadraticCurveTo(-bw * 1.08, hipY - 20, -bw * 0.72, hipY + 4);
    ctx.lineTo(bw * 0.72, hipY + 4);
    ctx.quadraticCurveTo(bw * 1.08, hipY - 20, bw * 0.78, shoulderY + 4);
    ctx.closePath();
    ctx.fillStyle = def.art.coat ? colors.coat : colors.suit;
    ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 3; ctx.stroke();
    // daura / shirt V
    if (!def.art.coat) {
      poly(ctx, [[-bw * 0.34, shoulderY + 2], [bw * 0.34, shoulderY + 2], [0, shoulderY + 36]], colors.suit, null);
      ctx.strokeStyle = colors.trim; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-bw * 0.34, shoulderY + 2); ctx.lineTo(0, shoulderY + 36); ctx.lineTo(bw * 0.34, shoulderY + 2); ctx.stroke();
    } else {
      poly(ctx, [[-13, shoulderY + 2], [13, shoulderY + 2], [0, shoulderY + 24]], colors.suit, null);
      ctx.strokeStyle = colors.trim; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-13, shoulderY + 2); ctx.lineTo(0, shoulderY + 24); ctx.lineTo(13, shoulderY + 2); ctx.stroke();
    }
    // sash / party trim
    ctx.strokeStyle = def.partyColor; ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-bw * 0.72, shoulderY + 14);
    ctx.lineTo(bw * 0.6, hipY - 12);
    ctx.stroke();
    // belt
    ctx.fillStyle = "#2a1a10";
    ctx.fillRect(-bw * 0.74, hipY - 6, bw * 1.48, 8);
    ctx.fillStyle = colors.accent;
    ctx.fillRect(-5, hipY - 6, 10, 8);
    // front arm
    const armSw = pose.armR[0];
    const armLen = 26;
    const elbowX = bw * 0.8 + Math.sin(armSw) * armLen;
    const elbowY = shoulderY + 26 + Math.cos(armSw) * 10;
    const handX = elbowX + Math.sin(armSw * 1.2) * armLen;
    const handY = elbowY + Math.cos(armSw * 1.2) * 12;
    limb(ctx, bw * 0.6, shoulderY + 8, elbowX, elbowY, handX, handY, 14, colors.suit);
    ellipse(ctx, handX, handY, 8, 8, colors.skin, OUTLINE);
    drawProp(ctx, def, colors, handX, handY, pose);
    // head
    const headCx = bw * 0.08;
    drawFace(ctx, def, colors, headCx, headY, headR, headR * 1.12, f.expression || "angry", Math.sin(t * 1.8) * 1.2);
    // sweat / effects for hurt
    if (f.state === "hit") {
      ctx.fillStyle = "#9bd7ff";
      ctx.beginPath(); ctx.ellipse(headCx - 26, headY - 8, 3, 5, -0.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },

  drawBust(ctx, def, variant, x, y, scale) {
    const colors = def.palettes[variant];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    // torso
    ctx.beginPath();
    ctx.moveTo(-46, 0); ctx.quadraticCurveTo(-44, -56, -20, -66);
    ctx.lineTo(20, -66); ctx.quadraticCurveTo(44, -56, 46, 0); ctx.closePath();
    ctx.fillStyle = def.art.coat ? colors.coat : colors.suit; ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = def.partyColor; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-40, -12); ctx.lineTo(36, -56); ctx.stroke();
    // neck
    ctx.fillStyle = colors.skin; rr(ctx, -12, -90, 24, 32, 7); ctx.fill(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 3; ctx.stroke();
    drawFace(ctx, def, colors, 0, -112, 38, 44, "angry", 0);
    ctx.restore();
  },

  /* ---------- stage statics ---------- */
  _drawStageStatic(ctx, id) {
    if (id === "sansad") this._stageSansad(ctx);
    else if (id === "maitighar") this._stageMaitighar(ctx);
    else this._stagePokhara(ctx);
    // shared vignette + grain
    const v = ctx.createRadialGradient(640, 330, 180, 640, 360, 760);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.55)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, 1280, 720);
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = "#000";
    for (let y = 0; y < 720; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < 1280; x += 4) {
      if ((x * 7 + y * 13) % 17 === 0) ctx.fillRect(x, y, 1, 1);
    }
    ctx.globalAlpha = 1;
  },

  _stageSansad(ctx) {
    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, 520);
    sky.addColorStop(0, "#2a1020");
    sky.addColorStop(0.42, "#7c2d1c");
    sky.addColorStop(0.72, "#d2642c");
    sky.addColorStop(1, "#2a120c");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 1280, 720);
    // sun
    const sun = ctx.createRadialGradient(880, 250, 10, 880, 250, 190);
    sun.addColorStop(0, "rgba(255,224,150,0.95)");
    sun.addColorStop(0.3, "rgba(255,180,80,0.55)");
    sun.addColorStop(1, "rgba(255,140,50,0)");
    ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(880, 250, 190, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,232,178,0.82)"; ctx.beginPath(); ctx.arc(880, 250, 64, 0, Math.PI * 2); ctx.fill();
    // himalaya
    poly(ctx, [[-20, 452], [120, 300], [230, 392], [330, 268], [470, 402], [610, 296], [760, 408], [900, 320], [1080, 420], [1180, 340], [1300, 450], [1300, 540], [-20, 540]], "#3a1b20", null);
    poly(ctx, [[-20, 470], [150, 340], [270, 424], [360, 318], [480, 430], [620, 342], [780, 446], [940, 356], [1090, 448], [1200, 386], [1300, 470], [1300, 552], [-20, 552]], "#55252a", null);
    // snow caps
    ctx.fillStyle = "rgba(255,224,198,0.55)";
    poly(ctx, [[330, 268], [300, 312], [330, 300], [350, 322], [362, 296]], null, null);
    poly(ctx, [[610, 296], [582, 338], [610, 326], [632, 348], [642, 320]], null, null);
    poly(ctx, [[900, 320], [872, 360], [900, 346], [920, 368], [934, 340]], null, null);
    // parliament building
    ctx.save();
    ctx.translate(640, 0);
    // base steps
    ctx.fillStyle = "#c9b48f";
    ctx.fillRect(-330, 500, 660, 26);
    ctx.fillStyle = "#b7a17d";
    ctx.fillRect(-300, 476, 600, 26);
    ctx.fillStyle = "#d6c39f";
    ctx.fillRect(-270, 452, 540, 26);
    // colonnade
    ctx.fillStyle = "#e5d2ac";
    ctx.fillRect(-250, 382, 500, 74);
    ctx.fillStyle = "rgba(90,60,35,0.22)";
    for (let i = 0; i < 9; i++) ctx.fillRect(-222 + i * 55, 394, 16, 62);
    ctx.fillStyle = "#f0dfb9";
    for (let i = 0; i < 10; i++) {
      ctx.fillRect(-240 + i * 53, 388, 20, 68);
      ctx.fillStyle = "#d6c39f";
      ctx.fillRect(-240 + i * 53 + 14, 388, 6, 68);
      ctx.fillStyle = "#f0dfb9";
    }
    // entablature
    ctx.fillStyle = "#ead7b0"; ctx.fillRect(-268, 354, 536, 34);
    ctx.fillStyle = "#c2ad86"; ctx.fillRect(-268, 384, 536, 6);
    // pediment
    poly(ctx, [[-260, 354], [0, 300], [260, 354]], "#efe0bd", "#5a3a24");
    poly(ctx, [[-190, 348], [0, 312], [190, 348]], "#cbb58c", null);
    // dome
    ctx.fillStyle = "#e8d6af";
    ctx.beginPath(); ctx.arc(0, 296, 66, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#5a3a24"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#c7ae82"; ctx.fillRect(-70, 292, 140, 14);
    ctx.fillStyle = "#e8d6af"; ctx.fillRect(-8, 218, 16, 24);
    ctx.beginPath(); ctx.arc(0, 214, 8, 0, Math.PI * 2); ctx.fill();
    // flag
    ctx.strokeStyle = "#5a3a24"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 206); ctx.lineTo(0, 150); ctx.stroke();
    poly(ctx, [[0, 152], [66, 168], [0, 188]], "#e63946", "#5a1a10");
    poly(ctx, [[0, 168], [48, 179], [0, 190]], "#123c8c", "#0a1f4d");
    // sign
    ctx.fillStyle = "#1d120b";
    rr(ctx, -112, 326, 224, 26, 3); ctx.fill();
    ctx.fillStyle = "#ffd23f"; ctx.font = "600 15px 'Teko', sans-serif"; ctx.textAlign = "center";
    ctx.fillText("SANSAD BHAWAN · संसद भवन", 0, 344);
    ctx.textAlign = "left";
    ctx.restore();
    // ground
    const floor = ctx.createLinearGradient(0, 540, 0, 720);
    floor.addColorStop(0, "#3a1710");
    floor.addColorStop(0.3, "#681f16");
    floor.addColorStop(1, "#260d08");
    ctx.fillStyle = floor; ctx.fillRect(0, 540, 1280, 180);
    // red carpet
    ctx.fillStyle = "#8f1d16"; ctx.beginPath();
    ctx.moveTo(330, 720); ctx.lineTo(470, 548); ctx.lineTo(810, 548); ctx.lineTo(950, 720); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,210,63,0.32)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(348, 720); ctx.lineTo(480, 552); ctx.moveTo(932, 720); ctx.lineTo(800, 552); ctx.stroke();
    // benches
    ctx.fillStyle = "#2a100a";
    for (let i = 0; i < 5; i++) {
      const bx = 60 + i * 250;
      ctx.fillRect(bx, 636 - i * 6, 90, 12);
      ctx.fillRect(bx + 6, 648, 8, 26);
      ctx.fillRect(bx + 76, 648, 8, 26);
    }
    // crowd silhouettes
    ctx.fillStyle = "rgba(15,6,4,0.8)";
    for (let i = 0; i < 26; i++) {
      const cx = 30 + i * 48;
      ctx.beginPath(); ctx.arc(cx, 660 + (i % 3) * 4, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(cx - 11, 668 + (i % 3) * 4, 22, 30);
    }
    // chandeliers / mics hanging
    ctx.strokeStyle = "rgba(255,210,63,0.22)"; ctx.lineWidth = 1.5;
    for (const mx of [250, 640, 1030]) {
      ctx.beginPath(); ctx.moveTo(mx, 0); ctx.lineTo(mx, 112); ctx.stroke();
      ctx.fillStyle = "rgba(255,210,63,0.3)";
      ctx.beginPath(); ctx.arc(mx, 116, 8, 0, Math.PI * 2); ctx.fill();
    }
  },

  _stageMaitighar(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 520);
    sky.addColorStop(0, "#15203f");
    sky.addColorStop(0.5, "#3c3a63");
    sky.addColorStop(0.8, "#b05940");
    sky.addColorStop(1, "#2a1712");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 1280, 720);
    // buildings
    const blocks = [
      [30, 300, 120, 250], [160, 250, 80, 300], [250, 330, 100, 220], [360, 210, 66, 340],
      [440, 300, 130, 250], [580, 260, 90, 290], [700, 330, 100, 220], [820, 240, 70, 310],
      [900, 290, 120, 260], [1030, 230, 90, 320], [1130, 310, 130, 240]
    ];
    for (let i = 0; i < blocks.length; i++) {
      const [x, y, w, h] = blocks[i];
      ctx.fillStyle = i % 3 === 0 ? "#232b43" : i % 3 === 1 ? "#1d2538" : "#2a3147";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "rgba(255,210,120,0.5)";
      for (let wy = y + 18; wy < y + h - 20; wy += 22) {
        for (let wx = x + 12; wx < x + w - 12; wx += 19) {
          if ((wx * 3 + wy * 5 + i) % 7 < 4) ctx.fillRect(wx, wy, 6, 8);
        }
      }
    }
    // hills
    poly(ctx, [[-20, 470], [180, 380], [360, 448], [560, 372], [780, 452], [980, 392], [1200, 462], [1300, 430], [1300, 560], [-20, 560]], "#26243a", null);
    // mandala roundabout
    ctx.fillStyle = "#44404b";
    ctx.fillRect(0, 540, 1280, 180);
    ctx.fillStyle = "#57515b";
    ctx.beginPath(); ctx.ellipse(640, 600, 520, 150, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3b3741";
    ctx.beginPath(); ctx.ellipse(640, 604, 380, 100, 0, 0, Math.PI * 2); ctx.fill();
    // mandala rings
    ctx.strokeStyle = "rgba(255,180,80,0.55)"; ctx.lineWidth = 3;
    for (let r = 90; r <= 320; r += 55) {
      ctx.beginPath(); ctx.ellipse(640, 612, r, r * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // centre pillar / statue
    ctx.fillStyle = "#8d8577"; ctx.fillRect(628, 420, 24, 150);
    ctx.fillStyle = "#b8ae9a"; ctx.fillRect(604, 408, 72, 18);
    ctx.beginPath(); ctx.arc(640, 380, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#6c6558"; ctx.beginPath(); ctx.arc(640, 388, 18, 0, Math.PI * 2); ctx.fill();
    // banners along sides
    const flagCols = ["#c93636", "#e5b93c", "#2f69b8", "#3a9b62"];
    for (let i = 0; i < 8; i++) {
      const bx = 90 + i * 160;
      ctx.strokeStyle = "#3a2a1a"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(bx, 560); ctx.lineTo(bx, 430); ctx.stroke();
      poly(ctx, [[bx, 434 + i * 3], [bx + 60, 448 + i * 5], [bx + 60, 486 + i * 5], [bx, 472 + i * 3]], flagCols[i % 4], "rgba(0,0,0,0.35)");
    }
    // crowd
    ctx.fillStyle = "rgba(12,9,10,0.85)";
    for (let i = 0; i < 24; i++) {
      const cx = 20 + i * 54;
      ctx.beginPath(); ctx.arc(cx, 650 + (i % 4) * 3, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(cx - 12, 658 + (i % 4) * 3, 24, 40);
      if (i % 3 === 0) ctx.fillRect(cx + 14, 620, 3, 44);
    }
    // traffic lights
    for (const lx of [190, 1090]) {
      ctx.fillStyle = "#1a1a1f"; ctx.fillRect(lx, 452, 10, 110);
      ctx.fillStyle = "#2b2b32"; rr(ctx, lx - 10, 440, 30, 56, 4); ctx.fill();
      ctx.fillStyle = "#ff4b3e"; ctx.beginPath(); ctx.arc(lx + 5, 452, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#4a4a2a"; ctx.beginPath(); ctx.arc(lx + 5, 468, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2c5a2c"; ctx.beginPath(); ctx.arc(lx + 5, 484, 6, 0, Math.PI * 2); ctx.fill();
    }
    // overhead wires
    ctx.strokeStyle = "rgba(15,12,18,0.8)"; ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 120 + i * 14);
      ctx.bezierCurveTo(300, 160 + i * 20, 900, 90 + i * 20, 1280, 140 + i * 14);
      ctx.stroke();
    }
  },

  _stagePokhara(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 520);
    sky.addColorStop(0, "#0f3b4c");
    sky.addColorStop(0.38, "#2a7e86");
    sky.addColorStop(0.62, "#e19b62");
    sky.addColorStop(1, "#2a2a3c");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 1280, 720);
    // sun
    const glow = ctx.createRadialGradient(920, 270, 6, 920, 270, 150);
    glow.addColorStop(0, "rgba(255,240,190,0.9)");
    glow.addColorStop(1, "rgba(255,190,120,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(920, 270, 150, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,235,180,0.8)"; ctx.beginPath(); ctx.arc(920, 270, 46, 0, Math.PI * 2); ctx.fill();
    // peaks
    const range = [[-40, 452], [120, 262], [220, 360], [330, 190], [470, 380], [610, 222], [760, 390], [880, 250], [1030, 378], [1160, 300], [1320, 420], [1320, 520], [-40, 520]];
    poly(ctx, range, "#2d4a55", null);
    poly(ctx, [[330, 190], [286, 260], [330, 246], [354, 294], [382, 250], [430, 300], [470, 260]], "#e8eef0", null);
    poly(ctx, [[610, 222], [566, 292], [612, 276], [640, 316], [662, 278], [720, 296]], "#dfe9ec", null);
    poly(ctx, [[880, 250], [842, 304], [884, 292], [906, 330], [930, 292]], "#e8eef0", null);
    poly(ctx, [[120, 262], [92, 300], [126, 292], [146, 318]], "#dbe7ea", null);
    // lower hills
    poly(ctx, [[-40, 456], [180, 400], [380, 442], [590, 392], [800, 450], [1030, 404], [1320, 452], [1320, 540], [-40, 540]], "#20403f", null);
    // lake
    const lake = ctx.createLinearGradient(0, 500, 0, 640);
    lake.addColorStop(0, "#2f6d74");
    lake.addColorStop(0.5, "#1d4e59");
    lake.addColorStop(1, "#123540");
    ctx.fillStyle = lake; ctx.fillRect(0, 500, 1280, 150);
    // reflection
    ctx.globalAlpha = 0.25; ctx.fillStyle = "#ffd9a0";
    for (let i = 0; i < 16; i++) ctx.fillRect(900 + Math.sin(i * 2.3) * 22, 510 + i * 8, 22 + (i % 4) * 8, 3);
    ctx.globalAlpha = 1;
    // shoreline
    ctx.fillStyle = "#3c3a2e"; ctx.fillRect(0, 638, 1280, 82);
    ctx.fillStyle = "#4d4a38";
    ctx.beginPath(); ctx.moveTo(0, 640); ctx.quadraticCurveTo(640, 620, 1280, 646); ctx.lineTo(1280, 660); ctx.quadraticCurveTo(640, 636, 0, 656); ctx.closePath(); ctx.fill();
    // wooden ghat
    ctx.fillStyle = "#5b4227"; ctx.fillRect(0, 660, 1280, 60);
    ctx.strokeStyle = "rgba(30,18,8,0.65)"; ctx.lineWidth = 2;
    for (let x = 0; x < 1280; x += 34) { ctx.beginPath(); ctx.moveTo(x, 660); ctx.lineTo(x + 8, 720); ctx.stroke(); }
    // pagoda left
    ctx.save(); ctx.translate(150, 520);
    ctx.fillStyle = "#2a2018"; ctx.fillRect(-30, 0, 60, 120);
    for (let i = 0; i < 3; i++) {
      const w = 110 - i * 20;
      poly(ctx, [[-w / 2, -i * 34], [w / 2, -i * 34], [w / 2 - 16, -i * 34 - 24], [-w / 2 + 16, -i * 34 - 24]], "#6b3b2a", "rgba(20,10,5,0.6)");
    }
    ctx.fillStyle = "#c9a24a"; ctx.beginPath(); ctx.arc(0, -118, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // boats
    const boat = (bx, by, s) => {
      ctx.save(); ctx.translate(bx, by); ctx.scale(s, s);
      ctx.fillStyle = "#2a1a10";
      ctx.beginPath(); ctx.moveTo(-42, 0); ctx.quadraticCurveTo(0, 18, 42, 0); ctx.lineTo(32, 10); ctx.quadraticCurveTo(0, 24, -32, 10); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#8a6a44"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-5, -2); ctx.lineTo(-5, -44); ctx.stroke();
      poly(ctx, [[-5, -42], [38, -14], [-5, -12]], "#e2d7bd", "rgba(30,20,10,0.5)");
      ctx.restore();
    };
    boat(380, 586, 0.9);
    boat(1010, 602, 1.15);
    boat(720, 572, 0.55);
    // flags on ghat
    for (let i = 0; i < 6; i++) {
      const fx = 210 + i * 190;
      ctx.strokeStyle = "#2d2114"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(fx, 664); ctx.lineTo(fx, 590); ctx.stroke();
      poly(ctx, [[fx, 592], [fx + 44, 602], [fx, 618]], ["#d33a3a", "#e5b93c", "#3a75c4", "#3da06b", "#d33a3a", "#b56ac9"][i], "rgba(20,10,5,0.4)");
    }
    // crowd silhouettes on right
    ctx.fillStyle = "rgba(15,12,10,0.75)";
    for (let i = 0; i < 12; i++) {
      const cx = 900 + i * 34;
      ctx.beginPath(); ctx.arc(cx, 664, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(cx - 10, 671, 20, 30);
    }
  },
};
