/* Boot: preload original vector art, wire the modules, expose a small test API. */
import { Art } from "./art.js";
import { Sound } from "./audio.js";
import { Input, bindTouch } from "./input.js";
import { Game } from "./game.js";
import { UI } from "./ui.js";
import { ROSTER_BY_ID, ROSTER } from "./roster.js";
import { getSave, writeSave } from "./save.js";

const params = new URLSearchParams(location.search);
const canvas = document.getElementById("game");
const sound = new Sound();
const input = new Input();

input.attach();
sound.attachUnlock();
bindTouch(input, document.getElementById("touchControls"));

const game = new Game(canvas, sound, input);
const ui = new UI(game, sound, input);
ui.forceTouch = params.get("touch") === "1";
game.ui = ui;
game.debug = getSave().debug;

let booting = true;

async function boot() {
  // Keep the loading bar moving while the cached caricature canvases are rendered.
  await Art.preload(p => game.setLoading(Math.max(0.02, p)));
  game.setLoading(1);
  game.ready();
  booting = false;
  ui.show("home");
  ui.updateTouchMode(false);
  applyScene(params);
  window.__SSN_READY__ = true;
  window.dispatchEvent(new CustomEvent("ssn-ready"));
  if (params.get("test") === "1") runTests();
}

function choose(id) {
  return ROSTER_BY_ID[id] ? id : null;
}

function sceneConfig(params) {
  const p1 = choose(params.get("p1")) || "satta";
  const p2 = choose(params.get("p2")) || "andolan";
  const stage = ["sansad", "maitighar", "pokhara"].includes(params.get("stage"))
    ? params.get("stage")
    : "sansad";
  const mode = params.get("mode") === "local" ? "local" : "cpu";
  const difficulty = ["easy", "normal", "hard"].includes(params.get("difficulty"))
    ? params.get("difficulty")
    : "normal";
  return {
    p1: { def: ROSTER_BY_ID[p1], variant: 0 },
    p2: { def: ROSTER_BY_ID[p2], variant: 1 },
    stage,
    mode,
    difficulty,
  };
}

function prepareSelection(params) {
  const p1 = choose(params.get("p1")) || "satta";
  const p2 = choose(params.get("p2")) || "andolan";
  ui.mode = params.get("mode") === "local" ? "local" : "cpu";
  ui.difficulty = ["easy", "normal", "hard"].includes(params.get("difficulty"))
    ? params.get("difficulty")
    : ui.difficulty;
  ui.selection = { p1, p2 };
  ui.variants = { p1: 0, p2: 1 };
  ui.stage = ["sansad", "maitighar", "pokhara", "random"].includes(params.get("stage"))
    ? params.get("stage")
    : "sansad";
  ui.activeSlot = "p1";
  if (ui.startMode) {
    // startMode resets the picks, so restore them for scene URLs.
    ui.mode = params.get("mode") === "local" ? "local" : "cpu";
    ui.selection = { p1, p2 };
    ui.variants = { p1: 0, p2: 1 };
    ui.stage = ["sansad", "maitighar", "pokhara", "random"].includes(params.get("stage"))
      ? params.get("stage")
      : "sansad";
  }
}

function startDirect(config) {
  document.getElementById("vsOverlay")?.classList.remove("open");
  game.prepareMatch(config);
  game.startMatch(config);
  ui.show("fight");
  ui.updateTouchMode(true);
}

function applyScene(p) {
  const scene = p.get("scene");
  if (p.get("skipLegal") === "1" || p.get("scene")) {
    if (document.getElementById("legal")?.hidden === false) ui.closeLegal();
  }
  if (!scene) return;

  if (scene === "legal") {
    ui.openLegal();
    return;
  }
  if (scene === "roster") {
    prepareSelection(p);
    ui.startMode(ui.mode);
    ui.selection = { p1: choose(p.get("p1")) || "satta", p2: choose(p.get("p2")) || "andolan" };
    ui.variants = { p1: 0, p2: 1 };
    ui.syncRosterUI();
    return;
  }
  if (scene === "stage") {
    prepareSelection(p);
    ui.startMode(ui.mode);
    ui.selection = { p1: choose(p.get("p1")) || "satta", p2: choose(p.get("p2")) || "andolan" };
    ui.variants = { p1: 0, p2: 1 };
    ui.syncRosterUI();
    ui.goStageScreen();
    return;
  }
  if (scene === "fight" || scene === "pause" || scene === "super") {
    const cfg = sceneConfig(p);
    startDirect(cfg);
    input.enabled = true;
    if (scene === "pause") {
      setTimeout(() => game.pause(), 220);
    }
    if (scene === "super") {
      setTimeout(() => {
        game.introLock = false;
        game.phase = "fight";
        game.phaseTimer = 0;
        game.fighters[0].meter = 100;
        game.activateSuper(game.fighters[0]);
      }, 350);
    }
    return;
  }
  if (scene === "result") {
    const cfg = sceneConfig(p);
    game.prepareMatch(cfg);
    game.startMatch(cfg);
    game.matchOver = true;
    game.matchWinner = 0;
    game.wins = [2, 1];
    game.fighters[0].stats = { damageDealt: 842, damageTaken: 611, maxCombo: 7, supers: 2, parries: 4, hits: 18 };
    game.fighters[1].stats = { damageDealt: 611, damageTaken: 842, maxCombo: 4, supers: 1, parries: 2, hits: 13 };
    setTimeout(() => {
      ui.showResult({
        winner: game.fighters[0],
        loser: game.fighters[1],
        score: [2, 1],
        seed: 424242,
      });
    }, 180);
    return;
  }
  if (scene === "settings" || scene === "controls" || scene === "access" || scene === "audio") {
    ui.openSettings(scene === "settings" ? "game" : scene);
    return;
  }
  if (scene === "help") { ui.openModal("helpModal"); return; }
  if (scene === "chai") { ui.openModal("chaiModal"); return; }
  if (scene === "vs") {
    prepareSelection(p);
    const cfg = sceneConfig(p);
    ui.showVS(cfg);
  }
}

async function runTests() {
  try {
    const { runTests: execute } = await import("./tests.js");
    const results = await execute({ game, ui, sound, input, Art, ROSTER });
    const box = document.createElement("pre");
    box.id = "testReport";
    box.setAttribute("data-pass", String(results.failed === 0));
    box.textContent = results.lines.join("\n") + `\n${results.passed}/${results.total} passed`;
    box.style.cssText = "position:fixed;inset:0;z-index:9999;margin:0;padding:20px;overflow:auto;background:#0b0704;color:#e9d8be;font:12px ui-monospace,monospace;white-space:pre-wrap";
    document.body.appendChild(box);
    window.__SSN_TEST_RESULT__ = results;
    document.title = results.failed === 0 ? "SSN TESTS PASS" : "SSN TESTS FAIL";
  } catch (err) {
    const box = document.createElement("pre");
    box.id = "testReport";
    box.setAttribute("data-pass", "false");
    box.textContent = "TEST HARNESS ERROR\n" + (err?.stack || err);
    box.style.cssText = "position:fixed;inset:0;z-index:9999;margin:0;padding:20px;overflow:auto;background:#0b0704;color:#ffb4a8;font:12px ui-monospace,monospace;white-space:pre-wrap";
    document.body.appendChild(box);
    document.title = "SSN TESTS ERROR";
    console.error(err);
  }
}

window.__SSN__ = {
  game, ui, sound, input, Art,
  params,
  scene: applyScene,
  startDirect,
  get booting() { return booting; },
  save: () => getSave(),
  writeSave,
  test: runTests,
};

boot();
