/* DOM screens: menus, character select, settings, newspaper result. */
import { ROSTER, ROSTER_BY_ID, STAGE_INFO } from "./roster.js";
import { Art } from "./art.js";
import { getSave, writeSave, resetSave, markLegalSeen, showLegalAgain, recordResult, DEFAULT_BINDS, ACTION_LABELS } from "./save.js";
import { keyLabel, isTouchDevice } from "./input.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const HEADLINES = [
  (w, l) => `${w} WINS THE KURSI CLASSIC`,
  (w, l) => `COALITION COLLAPSES AS ${w} TAKES THE FLOOR`,
  (w, l) => `${w} DECLARES VICTORY; ${l} DEMANDS RECOUNT`,
  (w, l) => `THE FLOOR IS YOURS: ${w} STORMS PARLIAMENT`,
  (w, l) => `CHAIR, MICROPHONE, ${w}: A NIGHT OF DRAMA`,
  (w, l) => `${w} WINS. EXPERTS BLAME THE TEA BREAK.`,
  (w, l) => `NEWSPAPER SELLS OUT AFTER ${w} SHOCK`,
  (w, l) => `BUDGET PASSED BY KNOCKOUT: ${w} PREVAILS`,
  (w, l) => `${w} PROMISES STABILITY AFTER BEATING ${l}`,
  (w, l) => `FINAL BELL: ${w} FORMS THE NEXT GOVERNMENT`,
];

const DECKS = [
  (w, l) => `A packed press gallery, one swinging microphone and a result nobody in the tea shop predicted. ${w} leaves with the belt; ${l} leaves with a recount petition.`,
  (w, l) => `${w} survived an early scare, a falling chair and a very long speech to take the best-of-three on Sunday. The Election Commission (fictional) called the turnout “excellent”.`,
  (w, l) => `The bout at Parliament ended with confetti, a broken microphone stand and a promise to form a committee. ${l} has already announced a press conference about the press conference.`,
  (w, l) => `After three rounds of jabs, decrees and one extremely theatrical SHAKTI special, ${w} stood tall. ${l}'s campaign has requested a recount, a re-match and a fresh pot of tea.`,
];

const BODY = [
  (w, l) => `KATHMANDU — ${w} won a bad-tempered, good-humoured contest at the ring on Sunday, finishing ${l} with a combination that began as a policy announcement and ended as a very clean uppercut. Ringside observers described the atmosphere as “loud, but in a nice way”.`,
  (w, l) => `The result was never comfortable. ${l} opened strongly, landing a heavy attack and briefly holding the centre of the stage. But ${w} found a rhythm after the tea break, blocked the big finish and answered with a SHAKTI special that sent paperwork flying across the front row.`,
  (w, l) => `Officials from the fictional Election Commission said the count was clean, the microphone was unplugged at the right moment, and the chair that fell from the ceiling was “not a metaphor”. ${w} thanked the crowd; ${l} thanked the crowd and then complained about the crowd.`,
];

function formatDate(d = new Date()) {
  try {
    return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  } catch {
    return "Sunday, December 6, 2026";
  }
}

function pick(list, seed) {
  return list[Math.abs(seed) % list.length];
}

export class UI {
  constructor(game, sound, input) {
    this.game = game;
    this.sound = sound;
    this.input = input;
    this.save = getSave();
    this.mode = "cpu";
    this.difficulty = this.save.difficulty || "normal";
    this.selection = { p1: null, p2: null };
    this.variants = { p1: 0, p2: 1 };
    this.activeSlot = "p1";
    this.stage = "random";
    this.lastResult = null;
    this.screens = {};
    this.modalStack = [];
    this._bind();
    this.applySettings();
    this.renderRoster();
    this.renderStages();
    this.syncSettingsInputs();
    this.buildKeybinds();
    this.showLegalIfNeeded();
    this.updateTouchMode();
    this.setupTicker();
  }

  /* ---------- screen plumbing ---------- */
  cacheScreens() {
    this.screens = {
      home: $("#homeScreen"),
      roster: $("#rosterScreen"),
      stage: $("#stageScreen"),
      result: $("#resultScreen"),
    };
  }

  show(name) {
    if (!this.screens.home) this.cacheScreens();
    for (const k of Object.keys(this.screens)) {
      this.screens[k]?.classList.toggle("open", k === name);
    }
    if (name === "roster") {
      this.renderRoster();
      setTimeout(() => $("#rosterGrid .fighter-card")?.focus({ preventScroll: true }), 30);
    }
    if (name === "stage") {
      this.renderStages();
      this.updateMatchupLine();
    }
    if (name === "home") {
      $("#homeScreen")?.querySelector("button")?.focus({ preventScroll: true });
    }
    const frame = $("#stageFrame");
    if (frame) {
      frame.classList.toggle("fighting", name === "fight");
      frame.classList.toggle("menu-mode", name === "roster" || name === "stage" || name === "result");
    }
  }

  isFighting() { return this.game.inMatch && !this.game.matchOver; }

  onHome() {
    this.mode = "cpu";
    this.selection = { p1: null, p2: null };
    this.variants = { p1: 0, p2: 1 };
    this.activeSlot = "p1";
    this.game.quitToHome();
    this.show("home");
    this.updateTouchMode(false);
  }

  /* ---------- roster ---------- */
  startMode(mode) {
    this.mode = mode;
    this.selection = { p1: null, p2: null };
    this.variants = { p1: 0, p2: 1 };
    this.activeSlot = "p1";
    $("#difficultyWrap").style.display = mode === "cpu" ? "" : "none";
    $("#slot2Who").textContent = mode === "cpu" ? "Computer" : "Player two";
    $("#toStages").disabled = true;
    $("#pickHint").textContent = "Now choosing: player one";
    this.show("roster");
    this.sound.play("select", 0.8);
  }

  renderRoster() {
    const grid = $("#rosterGrid");
    if (!grid) return;
    grid.innerHTML = "";
    for (const def of ROSTER) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "fighter-card";
      card.dataset.id = def.id;
      card.setAttribute("role", "option");
      card.setAttribute("aria-selected", "false");
      card.setAttribute("aria-label", `${def.name}, ${def.archetype}, ${def.style}. ${def.tagline}`);
      const art = document.createElement("div");
      art.className = "art";
      const canvas = document.createElement("canvas");
      canvas.width = 260; canvas.height = 260;
      art.appendChild(canvas);
      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = def.style;
      art.appendChild(badge);
      const name = document.createElement("div");
      name.className = "cname";
      name.textContent = def.name;
      const team = document.createElement("div");
      team.className = "cteam";
      team.textContent = def.party;
      const swatches = document.createElement("div");
      swatches.className = "swatches";
      def.palettes.forEach((p, i) => {
        const sw = document.createElement("button");
        sw.type = "button";
        sw.className = "swatch";
        sw.style.background = p.trim;
        sw.title = `Colour variant ${i + 1}`;
        sw.setAttribute("aria-label", `Colour variant ${i + 1} for ${def.name}`);
        sw.addEventListener("click", (e) => {
          e.stopPropagation();
          this.chooseVariant(def.id, i);
        });
        swatches.appendChild(sw);
      });
      card.append(art, name, team, swatches);
      card.addEventListener("click", () => this.chooseFighter(def.id));
      card.addEventListener("dblclick", () => { this.chooseFighter(def.id); this.chooseFighter(def.id); });
      grid.appendChild(card);
      requestAnimationFrame(() => Art.drawPortraitInto(canvas, def, this.variantFor(def.id)));
    }
    this.syncRosterUI();
  }

  variantFor(id) {
    if (this.selection.p1 === id) return this.variants.p1;
    if (this.selection.p2 === id) return this.variants.p2;
    return 0;
  }

  chooseFighter(id) {
    if (this.activeSlot === "p1") {
      this.selection.p1 = id;
      this.variants.p1 = this.variants.p1 ?? 0;
      this.activeSlot = "p2";
    } else {
      if (this.selection.p1 === id && this.mode === "local") {
        // allow mirror matches, but pick the opposite colour so the two are readable
      }
      this.selection.p2 = id;
      this.variants.p2 = this.selection.p1 === id ? (this.variants.p1 + 1) % 3 : (this.variants.p2 ?? 1);
    }
    this.sound.play("select", 0.8);
    this.syncRosterUI();
    if (this.selection.p1 && this.selection.p2) {
      $("#toStages").disabled = false;
      $("#pickHint").textContent = "Both picked. Choose a stage.";
      setTimeout(() => $("#toStages").focus({ preventScroll: true }), 40);
    } else {
      $("#pickHint").textContent = this.activeSlot === "p1" ? "Now choosing: player one" : "Now choosing: player two";
    }
  }

  chooseVariant(id, variant) {
    if (this.selection.p1 === id) this.variants.p1 = variant;
    else if (this.selection.p2 === id) this.variants.p2 = variant;
    else {
      if (this.activeSlot === "p1") { this.selection.p1 = id; this.variants.p1 = variant; this.activeSlot = "p2"; }
      else { this.selection.p2 = id; this.variants.p2 = variant; }
    }
    this.sound.play("select", 0.6);
    this.syncRosterUI();
  }

  setSlot(slot) {
    this.activeSlot = slot;
    $("#pickHint").textContent = slot === "p1" ? "Now choosing: player one" : "Now choosing: player two";
    this.syncRosterUI();
  }

  syncRosterUI() {
    const s = this.selection;
    const ids = [s.p1, s.p2];
    for (const card of $$("#rosterGrid .fighter-card")) {
      const id = card.dataset.id;
      card.classList.toggle("selected-p1", id === s.p1);
      card.classList.toggle("selected-p2", id === s.p2 && (s.p1 !== s.p2 || true));
      card.setAttribute("aria-selected", id === s.p1 || id === s.p2 ? "true" : "false");
      const def = ROSTER_BY_ID[id];
      const variant = s.p1 === id ? this.variants.p1 : s.p2 === id ? this.variants.p2 : 0;
      const cv = card.querySelector(".art canvas");
      if (cv) Art.drawPortraitInto(cv, def, variant);
      card.querySelectorAll(".swatch").forEach((sw, i) => {
        sw.classList.toggle("active", i === variant && (id === s.p1 || id === s.p2));
      });
    }
    this.slotUI("p1", s.p1, this.variants.p1);
    this.slotUI("p2", s.p2, this.variants.p2);
    $("#toStages").disabled = !(s.p1 && s.p2);
    if (s.p1 && s.p2) $("#pickHint").textContent = "Both picked. Choose a stage.";
    $("#difficultySeg").querySelectorAll("button").forEach(b => {
      b.setAttribute("aria-pressed", b.dataset.diff === this.difficulty ? "true" : "false");
    });
  }

  slotUI(slot, id, variant) {
    const nameEl = $(`#slot${slot === "p1" ? "1" : "2"}Name`);
    const teamEl = $(`#slot${slot === "p1" ? "1" : "2"}Team`);
    const portrait = $(`#slot${slot === "p1" ? "1" : "2"}Portrait`);
    if (!nameEl) return;
    if (!id) {
      nameEl.textContent = "Choose a neta";
      teamEl.textContent = "Team —";
      portrait.innerHTML = "";
      return;
    }
    const def = ROSTER_BY_ID[id];
    nameEl.textContent = def.name;
    teamEl.textContent = `${def.party} · ${def.style}`;
    portrait.innerHTML = "";
    const cv = document.createElement("canvas");
    cv.width = 120; cv.height = 120;
    portrait.appendChild(cv);
    requestAnimationFrame(() => Art.drawPortraitInto(cv, def, variant));
  }

  randomize() {
    const all = ROSTER.map(f => f.id);
    const pickTwo = () => {
      let a = all[Math.floor(Math.random() * all.length)];
      let b = all[Math.floor(Math.random() * all.length)];
      if (a === b && this.mode === "cpu") b = all[(all.indexOf(b) + 3) % all.length];
      return [a, b];
    };
    if (!this.selection.p1 || !this.selection.p2) {
      const [a, b] = pickTwo();
      this.selection.p1 = this.selection.p1 || a;
      this.selection.p2 = this.selection.p2 || b;
    } else {
      const [a, b] = pickTwo();
      this.selection.p1 = a; this.selection.p2 = b;
    }
    this.variants = { p1: Math.floor(Math.random() * 3), p2: Math.floor(Math.random() * 3) };
    this.activeSlot = "p1";
    this.sound.play("select", 0.8);
    this.syncRosterUI();
  }

  setDifficulty(level) {
    if (!["easy", "normal", "hard"].includes(level)) return;
    this.difficulty = level;
    writeSave({ difficulty: level });
    syncDifficultyHint();
    this.syncRosterUI();
    this.sound.play("select", 0.6);
  }

  /* ---------- stages ---------- */
  renderStages() {
    const grid = $("#stageGrid");
    if (!grid) return;
    grid.innerHTML = "";
    for (const st of STAGE_INFO) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "stage-card" + (this.stage === st.id ? " selected" : "");
      card.dataset.id = st.id;
      card.setAttribute("role", "option");
      card.setAttribute("aria-selected", this.stage === st.id ? "true" : "false");
      if (st.id === "random") {
        const div = document.createElement("div");
        div.className = "thumb random";
        div.textContent = "🎲";
        card.appendChild(div);
      } else {
        const thumb = document.createElement("div");
        thumb.className = "thumb";
        const cv = document.createElement("canvas");
        cv.width = 320; cv.height = 180;
        thumb.appendChild(cv);
        card.appendChild(thumb);
        requestAnimationFrame(() => {
          const ctx = cv.getContext("2d");
          ctx.drawImage(Art.stageThumb(st.id, 320, 180), 0, 0);
        });
      }
      const name = document.createElement("div");
      name.className = "sname";
      name.textContent = st.name;
      const desc = document.createElement("div");
      desc.className = "sdesc";
      desc.textContent = st.desc;
      card.append(name, desc);
      card.addEventListener("click", () => {
        this.stage = st.id;
        this.renderStages();
        this.sound.play("select", 0.7);
      });
      grid.appendChild(card);
    }
    $("#hazardToggle").checked = this.save.hazards;
    $("#reducedToggle").checked = this.save.reducedMotion;
  }

  updateMatchupLine() {
    const p1 = this.selection.p1 ? ROSTER_BY_ID[this.selection.p1] : null;
    const p2 = this.selection.p2 ? ROSTER_BY_ID[this.selection.p2] : null;
    const st = STAGE_INFO.find(s => s.id === this.stage);
    if (!p1 || !p2) return;
    $("#matchupLine").textContent = `${p1.name} vs ${p2.name} · ${st.name} · best of 3 · ${this.mode === "cpu" ? "CPU " + this.difficulty : "local 2P"}`;
  }

  goStageScreen() {
    if (!this.selection.p1 || !this.selection.p2) return;
    this.stage = this.stage || "random";
    this.show("stage");
    this.sound.play("select", 0.8);
  }

  startFight() {
    if (!this.selection.p1 || !this.selection.p2) return;
    const stageId = this.stage === "random"
      ? ["sansad", "maitighar", "pokhara"][Math.floor(Math.random() * 3)]
      : this.stage;
    const config = {
      mode: this.mode,
      difficulty: this.difficulty,
      p1: { def: ROSTER_BY_ID[this.selection.p1], variant: this.variants.p1 },
      p2: { def: ROSTER_BY_ID[this.selection.p2], variant: this.variants.p2 },
      stage: stageId,
    };
    this.showVS(config);
  }

  showVS(config) {
    const overlay = $("#vsOverlay");
    if (!overlay) { this.game.startMatch(config); return; }
    const one = $("#vsFighter1"), two = $("#vsFighter2");
    one.querySelector(".n").textContent = config.p1.def.name;
    one.querySelector(".t").textContent = `${config.p1.def.party} · P1`;
    two.querySelector(".n").textContent = config.p2.def.name;
    two.querySelector(".t").textContent = `${config.p2.def.party} · ${config.mode === "cpu" ? "CPU " + config.difficulty.toUpperCase() : "P2"}`;
    this.drawVSPortrait(one.querySelector("canvas"), config.p1.def, config.p1.variant);
    this.drawVSPortrait(two.querySelector("canvas"), config.p2.def, config.p2.variant);
    $("#vsStage").textContent = `${STAGE_INFO.find(s => s.id === config.stage)?.name || config.stage} · best of 3`;
    overlay.classList.add("open");
    overlay.setAttribute("aria-hidden", "false");
    this.sound.play("bell", 0.7);
    this.game.prepareMatch(config);
    this.show("fight");
    this.updateTouchMode(true);
    setTimeout(() => {
      overlay.classList.remove("open");
      overlay.setAttribute("aria-hidden", "true");
      this.game.startMatch(config);
      $("#game")?.focus({ preventScroll: true });
    }, 1650);
  }

  drawVSPortrait(canvas, def, variant) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 220;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(Art.portrait(def, variant), 0, 0, w, w);
  }

  /* ---------- result ---------- */
  showResult(data) {
    this.lastResult = data;
    this.updateTouchMode(false);
    this.show("result");
    const winner = data.winner.def;
    const loser = data.loser.def;
    const seed = data.seed || Date.now();
    const headline = pick(HEADLINES, seed)(winner.name.toUpperCase(), loser.name.toUpperCase());
    const deck = pick(DECKS, seed >> 3)(winner.name, loser.name);
    $("#paperHeadline").textContent = headline;
    $("#paperDeck").textContent = deck;
    $("#paperLead").textContent = pick(BODY, seed >> 5)(winner.name, loser.name);
    const superUsed = data.winner.stats.supers > 0;
    $("#paperBody").textContent = `${winner.name} finished with ${data.score[0]}–${data.score[1]} on the scoreboard, ${data.winner.stats.damageDealt} points of damage dealt and a best combo of ${data.winner.stats.maxCombo || 1}. ${superUsed ? `The ${winner.special.name} super was the turning point; the front row is still looking for its paperwork.` : "No super was needed, which the winner's media team has described as fiscal discipline."} ${loser.name} took the result with dignity, then asked for a rematch before the ink was dry.`;
    $("#paperScore").textContent = `${data.score[0]} – ${data.score[1]}`;
    $("#paperPips").textContent = `${"●".repeat(data.score[0])}${"○".repeat(Math.max(0, 2 - data.score[0]))}  ${"◆".repeat(data.score[1])}${"◇".repeat(Math.max(0, 2 - data.score[1]))}`;
    $("#paperDate").textContent = formatDate(new Date());
    const ed = Math.abs(seed) % 900 + 99;
    $("#paperEdition").textContent = `Vol. ${8 + (seed % 3)} · No. ${ed}`;
    $("#paperCaption").textContent = `${winner.name} of ${winner.party} acknowledges the press, briefly. The microphone has been removed from the ceiling for safety.`;
    const stats = [
      ["Rounds", `${data.score[0]} – ${data.score[1]}`],
      ["Damage dealt", `${data.winner.stats.damageDealt}`],
      ["Best combo", `${data.winner.stats.maxCombo || 1} hits`],
      ["SHAKTI specials", `${data.winner.stats.supers}`],
      ["Parries", `${data.winner.stats.parries}`],
      ["Hits landed", `${data.winner.stats.hits}`],
      ["Loser's damage", `${data.loser.stats.damageDealt}`],
    ];
    $("#paperStats").innerHTML = stats.map(([k, v]) => `<div class="stat-line"><span>${k}</span><b>${v}</b></div>`).join("");
    this.drawWinnerPhoto($("#paperPhoto"), data.winner, seed);
    recordResult(winner.id, data.winner.stats);
    this.game.finishMatch();
    this.sound.play("win", 1);
    setTimeout(() => $("#rematchBtn")?.focus({ preventScroll: true }), 50);
  }

  drawWinnerPhoto(canvas, fighter, seed) {
    const ctx = canvas.getContext("2d");
    const W = 800, H = 500;
    canvas.width = W; canvas.height = H;
    const def = fighter.def;
    const colors = def.palettes[fighter.variant];
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#3a2a1a");
    bg.addColorStop(1, "#1a120a");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // rays
    ctx.save(); ctx.translate(W / 2, 230);
    ctx.globalAlpha = 0.2; ctx.fillStyle = def.partyColor;
    for (let i = 0; i < 18; i++) {
      ctx.rotate(Math.PI * 2 / 18);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(600, 22); ctx.lineTo(600, -22); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // confetti
    const cols = [def.partyColor, "#ffd23f", "#fff3dc", "#f08a12"];
    for (let i = 0; i < 90; i++) {
      const x = (i * 97 + seed * 13) % W;
      const y = (i * 53 + seed * 7) % (H - 80);
      ctx.save(); ctx.translate(x, y); ctx.rotate((i * 1.7) % 6);
      ctx.fillStyle = cols[i % 4]; ctx.globalAlpha = 0.65;
      ctx.fillRect(-4, -2, 8, 4); ctx.restore();
    }
    // platform
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath(); ctx.ellipse(W / 2, H - 40, 180, 30, 0, 0, Math.PI * 2); ctx.fill();
    // winner bust
    Art.drawBust(ctx, def, fighter.variant, W / 2, H - 60, 2.55);
    // trophy/umbrella
    if (def.art.prop === "umbrella") {
      ctx.strokeStyle = "#3a2a20"; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(620, 400); ctx.lineTo(620, 260); ctx.stroke();
      ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.arc(620, 260, 40, Math.PI, Math.PI * 2); ctx.stroke();
    }
    // frame
    ctx.strokeStyle = "#2a1c10"; ctx.lineWidth = 12; ctx.strokeRect(0, 0, W, H);
    ctx.fillStyle = "rgba(239,226,198,0.9)";
    ctx.fillRect(0, H - 30, W, 30);
    ctx.fillStyle = "#3a2a1a";
    ctx.font = "700 13px ui-monospace, monospace";
    ctx.fillText(`HERALD PHOTO · ${def.name.toUpperCase()} · ${new Date().getFullYear()}`, 18, H - 10);
    ctx.fillStyle = "#ffd23f";
    ctx.font = "400 34px 'Bebas Neue', Impact, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("VICTORY", W - 18, H - 40);
    ctx.textAlign = "left";
  }

  /* ---------- settings and modals ---------- */
  openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    this.modalStack.push(id);
    el.classList.add("open");
    const focusable = el.querySelector("button, [href], input, select");
    setTimeout(() => focusable?.focus({ preventScroll: true }), 30);
  }

  closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("open");
    this.modalStack = this.modalStack.filter(x => x !== id);
  }

  closeTopModal() {
    const id = this.modalStack[this.modalStack.length - 1];
    if (!id) return;
    if (id === "pauseModal" && this.game.inMatch && this.game.paused) {
      this.game.resume();
      return;
    }
    this.closeModal(id);
    if (id === "settingsModal" && this.game.pausedModal && this.game.inMatch) {
      this.openModal("pauseModal");
    }
  }

  openSettings(tab = "game") {
    if (!this.game.paused && this.game.inMatch) this.game.pause();
    this.openModal("settingsModal");
    this.setSettingsTab(tab);
  }

  setSettingsTab(tab) {
    $$(".settings-tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === tab ? "true" : "false"));
    $$(".panel").forEach(p => p.classList.toggle("active", p.dataset.panel === tab));
    if (tab === "controls") this.buildKeybinds();
  }

  syncSettingsInputs() {
    const s = this.save;
    $("#setHazards").checked = !!s.hazards;
    $("#setDifficulty").value = s.difficulty || "normal";
    $("#setDebug").checked = !!s.debug;
    $("#setMute").checked = !!s.muted;
    $("#setReduced").checked = !!s.reducedMotion;
    $("#setMarkers").checked = s.markers !== false;
    $("#setTouchBig").checked = !!s.touchBig;
    $("#musicVol").value = s.music;
    $("#sfxVol").value = s.sfx;
    $("#musicVal").textContent = s.music;
    $("#sfxVal").textContent = s.sfx;
    $("#touchOpacity").value = s.touchOpacity;
    $("#touchVal").textContent = s.touchOpacity;
  }

  applySettings() {
    const s = this.save;
    document.documentElement.classList.toggle("reduced-motion", !!s.reducedMotion);
    document.body.classList.toggle("large-touch", !!s.touchBig);
    const tc = $("#touchControls");
    if (tc) {
      tc.style.setProperty("--touch-opacity", (s.touchOpacity / 100).toFixed(2));
      tc.classList.toggle("big", !!s.touchBig);
    }
    this.updateMuteUI();
  }

  updateMuteUI() {
    const btn = $("#muteBtn");
    if (!btn) return;
    btn.textContent = this.sound.muted ? "🔇" : "🔊";
    btn.setAttribute("aria-pressed", this.sound.muted ? "true" : "false");
    btn.setAttribute("aria-label", this.sound.muted ? "Unmute sound" : "Mute sound");
  }

  buildKeybinds() {
    const wrap = $("#keybindList");
    if (!wrap) return;
    wrap.innerHTML = "";
    const head = document.createElement("div");
    head.className = "keybind-row keybind-head";
    head.innerHTML = "<span>Action</span><span>Player one</span><span>Player two</span>";
    wrap.appendChild(head);
    for (const action of Object.keys(ACTION_LABELS)) {
      const row = document.createElement("div");
      row.className = "keybind-row";
      const label = document.createElement("div");
      label.className = "kb-label";
      label.textContent = ACTION_LABELS[action];
      row.appendChild(label);
      for (const player of ["p1", "p2"]) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = keyLabel(getSave().binds[player][action]);
        btn.setAttribute("aria-label", `Change ${ACTION_LABELS[action]} for ${player === "p1" ? "player one" : "player two"}`);
        btn.addEventListener("click", () => {
          this.sound.play("select", 0.5);
          btn.textContent = "Press a key…";
          btn.classList.add("listening");
          this.input.beginCapture((code) => {
            btn.classList.remove("listening");
            if (!code) { btn.textContent = keyLabel(getSave().binds[player][action]); return; }
            const s = getSave();
            // avoid duplicate bindings inside the same player
            for (const a of Object.keys(s.binds[player])) {
              if (s.binds[player][a] === code) s.binds[player][a] = "";
            }
            s.binds[player][action] = code;
            writeSave();
            btn.textContent = keyLabel(code);
            this.sound.play("select", 0.6);
          });
        });
        row.appendChild(btn);
      }
      wrap.appendChild(row);
    }
    const reset = $("#resetKeys");
    if (reset && !reset.dataset.bound) {
      reset.dataset.bound = "1";
      reset.addEventListener("click", () => {
        const s = getSave();
        s.binds = JSON.parse(JSON.stringify(DEFAULT_BINDS));
        writeSave();
        this.buildKeybinds();
        this.sound.play("select", 0.6);
      });
    }
  }

  showLegalIfNeeded() {
    if (!this.save.legalSeen) this.openLegal();
    else $("#legal").hidden = true;
  }

  openLegal() {
    $("#legal").hidden = false;
    document.body.classList.add("legal-open");
    setTimeout(() => $("#legalOk")?.focus({ preventScroll: true }), 60);
  }

  closeLegal() {
    markLegalSeen();
    $("#legal").hidden = true;
    document.body.classList.remove("legal-open");
    this.save = getSave();
    $("#game")?.focus({ preventScroll: true });
  }

  /* ---------- ticker, touch, rotate ---------- */
  setupTicker() {
    const skip = $("#tickerSkip");
    const rail = $("#tickerRail");
    if (skip && rail) {
      skip.addEventListener("click", () => {
        const paused = rail.style.animationPlayState === "paused";
        rail.style.animationPlayState = paused ? "running" : "paused";
        skip.textContent = paused ? "SKIP ›" : "RESUME ›";
      });
    }
    // duplicate the ticker content so the -50% loop is seamless
    if (rail) {
      const original = rail.innerHTML;
      rail.innerHTML = original + original;
    }
  }

  updateTouchMode(inFight) {
    const on = isTouchDevice() || !!this.forceTouch;
    const tc = $("#touchControls");
    const fighting = inFight ?? false;
    tc?.classList.toggle("on", on && fighting);
    // rotate hint only when a portrait phone is showing the game
    this.updateRotateHint(on && fighting);
  }

  updateRotateHint(force) {
    const hint = $("#rotateHint");
    if (!hint) return;
    const portrait = window.innerHeight > window.innerWidth;
    const small = Math.min(window.innerWidth, window.innerHeight) < 600;
    const legalOpen = $("#legal") && !$("#legal").hidden;
    const show = force !== false && !this.rotateDismissed && (isTouchDevice() || this.forceTouch) && portrait && small && this.game?.inMatch && !legalOpen;
    hint.classList.toggle("open", !!show);
  }

  /* ---------- bindings ---------- */
  _bind() {
    const sound = this.sound;
    $$("[data-mode]").forEach(btn => btn.addEventListener("click", () => { this.startMode(btn.dataset.mode); }));
    $("#homeHelp")?.addEventListener("click", () => { sound.play("select"); this.openModal("helpModal"); });
    $("#homeChai")?.addEventListener("click", () => { sound.play("select"); this.openModal("chaiModal"); });
    $("#settingsBtn")?.addEventListener("click", () => { sound.play("select"); this.openSettings("game"); });
    $("#muteBtn")?.addEventListener("click", () => this.toggleMute());
    $("#fsBtn")?.addEventListener("click", () => this.toggleFullscreen());
    $("#rotateDismiss")?.addEventListener("click", () => {
      this.rotateDismissed = true;
      $("#rotateHint")?.classList.remove("open");
      this.sound.play("select");
    });

    $("#rosterBack")?.addEventListener("click", () => { sound.play("back"); this.onHome(); });
    $("#rosterRandom")?.addEventListener("click", () => this.randomize());
    $("#toStages")?.addEventListener("click", () => this.goStageScreen());
    $("#stageBack")?.addEventListener("click", () => { sound.play("back"); this.show("roster"); });
    $("#startFight")?.addEventListener("click", () => this.startFight());

    $("#slot1")?.addEventListener("click", () => this.setSlot("p1"));
    $("#slot2")?.addEventListener("click", () => this.setSlot("p2"));
    $$("#difficultySeg button").forEach(btn => btn.addEventListener("click", () => this.setDifficulty(btn.dataset.diff)));

    $("#hazardToggle")?.addEventListener("change", (e) => {
      this.save.hazards = e.target.checked;
      writeSave({ hazards: e.target.checked });
      window.dispatchEvent(new CustomEvent("ssn-settings"));
    });
    $("#reducedToggle")?.addEventListener("change", (e) => {
      this.save.reducedMotion = e.target.checked;
      writeSave({ reducedMotion: e.target.checked });
      $("#setReduced").checked = e.target.checked;
      this.applySettings();
    });

    // pause
    $("#resumeBtn")?.addEventListener("click", () => { this.closeModal("pauseModal"); this.game.resume(); });
    $("#pauseSettings")?.addEventListener("click", () => { this.closeModal("pauseModal"); this.openSettings("game"); });
    $("#pauseHelp")?.addEventListener("click", () => { this.openModal("helpModal"); });
    $("#quitBtn")?.addEventListener("click", () => { this.closeModal("pauseModal"); this.game.resume(); this.onHome(); });

    // settings tabs
    $$(".settings-tabs button").forEach(btn => btn.addEventListener("click", () => this.setSettingsTab(btn.dataset.tab)));
    $$("[data-close]").forEach(btn => btn.addEventListener("click", () => {
      const map = { pause: "pauseModal", settings: "settingsModal", help: "helpModal", chai: "chaiModal" };
      const id = map[btn.dataset.close] || btn.dataset.close;
      if (id === "pauseModal" && this.game.inMatch && this.game.paused) {
        this.game.resume();
        return;
      }
      this.closeModal(id);
      if (id === "settingsModal" && this.game.pausedModal && this.game.inMatch) {
        // return to pause when settings came from pause
        this.openModal("pauseModal");
      }
    }));

    // game settings
    $("#setHazards")?.addEventListener("change", (e) => { this.save.hazards = e.target.checked; writeSave({ hazards: e.target.checked }); window.dispatchEvent(new CustomEvent("ssn-settings")); });
    $("#setDifficulty")?.addEventListener("change", (e) => this.setDifficulty(e.target.value));
    $("#setDebug")?.addEventListener("change", (e) => { this.save.debug = e.target.checked; writeSave({ debug: e.target.checked }); this.game.debug = e.target.checked; });
    $("#setMute")?.addEventListener("change", (e) => { sound.setMuted(e.target.checked); this.updateMuteUI(); });
    $("#setReduced")?.addEventListener("change", (e) => { this.save.reducedMotion = e.target.checked; writeSave({ reducedMotion: e.target.checked }); this.applySettings(); $("#reducedToggle").checked = e.target.checked; });
    $("#setMarkers")?.addEventListener("change", (e) => { this.save.markers = e.target.checked; writeSave({ markers: e.target.checked }); window.dispatchEvent(new CustomEvent("ssn-settings")); });
    $("#setTouchBig")?.addEventListener("change", (e) => { this.save.touchBig = e.target.checked; writeSave({ touchBig: e.target.checked }); this.applySettings(); });
    $("#musicVol")?.addEventListener("input", (e) => { sound.setMusic(+e.target.value); $("#musicVal").textContent = e.target.value; });
    $("#sfxVol")?.addEventListener("input", (e) => { sound.setSfx(+e.target.value); $("#sfxVal").textContent = e.target.value; });
    $("#touchOpacity")?.addEventListener("input", (e) => {
      const v = +e.target.value;
      $("#touchVal").textContent = v;
      this.save.touchOpacity = v;
      writeSave({ touchOpacity: v });
      $("#touchControls")?.style.setProperty("--touch-opacity", (v / 100).toFixed(2));
    });
    $("#reopenLegal")?.addEventListener("click", () => { this.closeModal("settingsModal"); showLegalAgain(); this.openLegal(); });
    $("#aboutLegal")?.addEventListener("click", () => this.openLegal());
    $("#resetSave")?.addEventListener("click", () => {
      if (!window.confirm("Reset every saved setting and record on this device?")) return;
      resetSave();
      this.save = getSave();
      sound.setMuted(false); sound.setMusic(this.save.music); sound.setSfx(this.save.sfx);
      this.syncSettingsInputs();
      this.applySettings();
      this.buildKeybinds();
      window.dispatchEvent(new CustomEvent("ssn-settings"));
      this.sound.play("select", 0.7);
    });
    $("#legalOk")?.addEventListener("click", () => this.closeLegal());
    $("#tickerSkip")?.addEventListener("click", () => sound.play("select", 0.5));

    $("#rematchBtn")?.addEventListener("click", () => {
      // rematch with the same fighters, new stage, reset score
      this.game.rematch();
      this.updateTouchMode(true);
    });
    $("#changeBtn")?.addEventListener("click", () => { this.startMode(this.mode); });
    $("#homeBtn")?.addEventListener("click", () => this.onHome());

    window.addEventListener("keydown", (e) => {
      if (!$("#legal").hidden) {
        if (e.code === "Enter") { e.preventDefault(); this.closeLegal(); }
        return;
      }
      if (e.code === "Escape" || e.code === "KeyP") {
        if (this.modalStack.length) { e.preventDefault(); this.closeTopModal(); return; }
        if (this.game.inMatch) { e.preventDefault(); this.game.togglePause(); }
      }
      if ((e.code === "Enter" || e.code === "Space") && !this.game.inMatch && !this.modalStack.length) {
        const tag = document.activeElement?.tagName;
        if (tag !== "BUTTON" && tag !== "A" && tag !== "INPUT") {
          e.preventDefault();
          this.startMode("cpu");
          return;
        }
      }
      if (e.code === "KeyM") { this.toggleMute(); }
      if (e.code === "KeyF") { this.toggleFullscreen(); }
      if (e.code === "F3") { e.preventDefault(); this.game.debug = !this.game.debug; $("#setDebug").checked = this.game.debug; writeSave({ debug: this.game.debug }); }
    });
    window.addEventListener("resize", () => { this.updateTouchMode(this.game?.inMatch && !this.game?.matchOver); });
    document.addEventListener("fullscreenchange", () => {
      $("#fsBtn")?.setAttribute("aria-label", document.fullscreenElement ? "Exit full screen" : "Enter full screen");
    });
  }

  toggleMute() {
    this.sound.setMuted(!this.sound.muted);
    this.updateMuteUI();
    $("#setMute").checked = this.sound.muted;
    this.sound.play("select", 0.5);
  }

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  onPauseChanged(paused) {
    if (paused) this.openModal("pauseModal");
    else this.closeModal("pauseModal");
  }
}

function syncDifficultyHint() {
  const wrap = $("#difficultyWrap");
  if (wrap) wrap.dataset.level = "";
}
