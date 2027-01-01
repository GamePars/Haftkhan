// Main game loop and rules. Rendering-free rules live in ./boss-rules.js, ./run-systems.js, ./spawner.js and
// ./progression.js; this file wires them to the world, input, UI and platform.
import * as THREE from 'three';
import { World } from '../world/world.js';
import { ZONES, KHANS } from '../world/zones.js';
import { buildHero, animateHero, HERO_TOP_STAND, HERO_TOP_DUCK, setHeroSkin } from '../entities/hero.js';
import { buildDiv, animateDiv, buildSimorgh, animateSimorgh, buildSheep, animateSheep, buildSoldier, animateSoldier } from '../entities/actors.js';
import { buildObstacle, buildPowerup, buildDrop, coinGeometry, COIN_MATERIAL } from '../entities/obstacles.js';
import { buildLion, animateLion, buildDragon, animateDragon, buildWitch, animateWitch, buildOlad, animateOlad, buildArjang, animateArjang } from '../entities/bosses.js';
import { toon, geo, sprite, mesh } from '../gfx/materials.js';
import Tex from '../gfx/textures.js';
import { Spawner, LANES, SPAWN_Z, predictedHeroY } from './spawner.js';
import { upgradeValue, applyRunMetrics, checkAchievements, khanLabel, recordRunCompletion, claimRunFinalization, UPGRADES, applyCampaignResult, deathCause, suggestNext, RELIC_PERKS, relicEffects } from './progression.js';
import { COMBO_WINDOW_SECONDS, createComboState, registerComboAction, tickCombo, rollBlessingOffer, createSeededRandom, getBlessing, getRakhshSkill, combineEffects, addBondXp } from './run-systems.js';
import { createEncounter, tickEncounter, progressEncounter, openWindow, consumeWindow, ENCOUNTER_DEFS, bossHp } from './boss-rules.js';
import { directorFor } from './encounters.js';
import { createFeel, startChain, tickChain, tickFeel, cancelChain, gradeTiming, gradeLabel, gradePoints, windupK, strikeK, shakeFor, FEEL } from './feel.js';
import { KHAN_LEN, trialAt, pickSideObjective, createSideState, progressSide, sideLabel, ENV_EVENTS, planEvents, createEvent, tickEvent, planFragments, fragmentKey, totalFragments, createPuzzle, puzzleProgress, PATH_CHOICE, PATH_EFFECTS, RIDE_MARKS } from './events.js';
import { clamp, faNum } from '../core/util.js';
import { Store, SAVE_VERSION } from '../core/storage.js';
import { AudioEngine } from '../core/audio.js';
import { UI } from '../ui/ui.js';
import { HUD } from '../ui/hud.js';
import { Notify } from '../ui/notify.js';
import { Platform } from '../platform/platform.js';
import { TREASURE } from '../ui/content.js';
import { APP_VERSION } from '../config.js';

const HERO_HALF_W = 0.5, HERO_HALF_D = 0.75;
const JUMP_V = 10.6, G_UP = 26, G_DOWN = 34;
const FLY_Y = 5.5, DESCENT = 1.4;
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1), _m = new THREE.Matrix4(), _zero = new THREE.Vector3(0, 0, 0);
const zi0 = (g) => Math.max(0, g.khan);
const relicName = (id) => TREASURE.find((t) => t.id === id)?.name || id; // treasury names belong to the content stream
const CAUSE_BY_ZONE = ['lion', 'thirst', 'dragon', 'witch', 'olad', 'arjang', 'div'];
const BESTIARY_BY_ZONE = ['lion', 'mirage', 'dragon', 'witch', 'olad', 'arjang', 'div'];

export class Game {
  constructor() {
    this.store = new Store();
    const s = this.store.data.settings;
    this.platform = new Platform();
    this.canvas = document.getElementById('c');
    this.isMobile = (navigator.maxTouchPoints || 0) > 0 && Math.min(innerWidth, innerHeight) < 900;
    this.quality = s.quality === 'auto' ? (this.isMobile ? 'medium' : 'high') : s.quality;
    this.reducedMotion = s.reducedMotion;

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: this.quality !== 'low', powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.quality === 'high' ? 2 : 1.5));
    this.renderer.setSize(innerWidth, innerHeight); this.vw = innerWidth; this.vh = innerHeight;
    this.renderer.shadowMap.enabled = this.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1500);
    this.camPos = new THREE.Vector3(4.27, 1.7, -7.0); this.camLook = new THREE.Vector3(0, 1.45, 0); this.fov = 36; // = the menu showcase camera, so the first frame is already framed
    this.world = new World(this.scene, this.quality);
    Notify.init(this); // messaging service needs the scene (lane decals) before the first resetRun()
    this.audio = new AudioEngine(s);
    addEventListener('pointerdown', () => { if (!this.audio.playing) { this.audio.setScene('menu'); this.audio.startMusic(); } }, { once: true }); // menu music needs a gesture

    this.hero = buildHero(); this.scene.add(this.hero.group);
    this.div = buildDiv(); this.div.group.position.set(0, 0, 16); this.scene.add(this.div.group);
    this.simorgh = buildSimorgh(); this.simorgh.group.visible = false; this.simorgh.group.scale.setScalar(0.72); this.scene.add(this.simorgh.group);
    this.sheep = buildSheep(); this.sheep.group.visible = false; this.scene.add(this.sheep.group);
    // lasso rope (khan 5 capture) — a thin line from the hero's hand toward Olad
    this.rope = new THREE.Mesh(geo('cyl', 0.04, 0.04, 1, 6), toon('#d9c9a0', { hard: true })); this.rope.visible = false; this.scene.add(this.rope);

    // coins
    this.coinMesh = new THREE.InstancedMesh(coinGeometry(0.36), COIN_MATERIAL(), 260); // Blender sun-lion disc (glint pulse via world.tickMaterials)
    this.coinMesh.frustumCulled = false; this.coinMesh.castShadow = false;
    this.scene.add(this.coinMesh);
    this.coins = []; for (let i = 0; i < 260; i++) this.coins.push({ active: false, x: 0, y: 1, z: 0, base: 1 });

    // water orbs (خان دوم) — real drops
    this.waterMesh = new THREE.InstancedMesh(buildDrop(), toon('#4fc3f7', { em: '#1e88e5', ei: 0.9, hard: true }), 12); // teardrop
    this.waterMesh.frustumCulled = false; this.waterMesh.castShadow = false; this.scene.add(this.waterMesh);
    this.waters = []; for (let i = 0; i < 12; i++) this.waters.push({ active: false, x: 0, z: 0, mirage: false });
    // mirages (سراب) — paler, wobbling
    this.mirageMesh = new THREE.InstancedMesh(geo('sph', 0.42, 14, 12), toon('#bfefff', { em: '#e0a0ff', ei: 0.6, hard: true, trans: true, op: 0.75 }), 8);
    this.mirageMesh.frustumCulled = false; this.mirageMesh.castShadow = false; this.scene.add(this.mirageMesh);

    // obstacle slots
    this.slots = [];
    for (let i = 0; i < 48; i++) { const g = new THREE.Group(); g.visible = false; this.scene.add(g); this.slots.push({ group: g, active: false }); }
    this.pus = [];
    for (let i = 0; i < 8; i++) { const g = new THREE.Group(); g.visible = false; this.scene.add(g); this.pus.push({ group: g, active: false, type: '', inner: null, z: 0, x: 0 }); }

    // boss actors (lazy)
    this.actors = {};
    this.actor = (k) => { if (!this.actors[k]) { this.actors[k] = { lion: buildLion, dragon: buildDragon, witch: buildWitch, olad: buildOlad, arjang: buildArjang }[k](); this.actors[k].group.visible = false; this.scene.add(this.actors[k].group); } return this.actors[k]; };
    this.buildFx();

    this.spawner = new Spawner();
    this.state = 'menu';
    this.mode = 'campaign'; this.startKhan = 0;
    this.t = 0; this.last = performance.now();
    this.resetRun();
    this.speed = 6;
    this.applySkin();
    HUD.init(this); UI.init(this);
    UI.showScreen('menu');
    UI.refreshMeta();
    this.bindInput();
    this.bindBackButton();
    addEventListener('resize', () => this.onResize());
    document.addEventListener('visibilitychange', () => { if (document.hidden && ['running', 'victory'].includes(this.state)) this.pause(); if (document.hidden && this.state === 'blessingSelect') this.store.save(); });
    addEventListener('pagehide', () => { if (this.state === 'over' && !this.run.finalized) this.finalizeRun(); this.store.save(); });
    this.platform.event('app_open', { version: APP_VERSION, save: SAVE_VERSION, mode: this.platform.rewardedMode });
    // warm up shader compilation to avoid a first-frame hitch
    this.renderer.compile(this.scene, this.camera);
    requestAnimationFrame((now) => this.loop(now));
  }

  onResize() {
    this.renderer.setSize(innerWidth, innerHeight); this.vw = innerWidth; this.vh = innerHeight;
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------ run lifecycle
  resetRun() {
    this.dist = 0; this.speed = 0; this.coinsRun = 0; this.bonus = 0;
    this.lane = 1; this.prevLane = 1; this.x = 0; this.y = 0; this.vy = 0; this.grounded = true;
    this.duckT = 0; this.duckAmt = 0; this.jumpBuf = 0; this.duckQueued = false;
    this.invT = 0; this.graceT = 0; this.magnet = 0; this.fly = 0; this.descending = false;
    this.stumbleT = 0; this.shake = 0; this.divMode = 'far'; this.divT = 0; this.divZ = 16; this.divSide = 1.9;
    this.spawnDist = 26; this.powerDist = 200; this.runT = 0; this.dieT = 0; this.hintsT = 8;
    this.livesLeft = upgradeValue(this.store.data, 'life'); this.usedRevive = false;
    this.coinMul = upgradeValue(this.store.data, 'coinmul');
    this.run = { coins: 0, jumps: 0, ducks: 0, powerups: 0, smashed: 0, feathers: 0, bosses: [0, 0, 0, 0, 0, 0, 0], victories: 0, khan: 0, finalized: false, fragments: 0, sideObjectives: 0, puzzles: 0 };
    this.actions = { jumps: 0, ducks: 0, dodges: 0, counters: 0, perfects: 0 };
    this.runId = ''; this.runSeed = 0; this.blessingOffer = []; this.blessings = []; this.midRun = false; this.effects = {};
    this.combo = createComboState(); this.guardCharges = 0; this.warningSeconds = 0; this.comboWindowBonus = 0; this.thirstResistance = 0; this.freeRevives = 0;
    this.boss = null; this.director = null; this.encounterDone = false; this.encounterFailed = false; this.finalePending = false;
    this.audio?.setBoss(false);
    this.thirst = 100; this.thirstActive = false; this.victoryT = 0; this.won = false; this.completed = false;
    this.khan = -1; this.zoneDist = 0; this.lap = 0; this.deathCause = 'obstacle'; this.summary = null;
    this.nearFlagged = false; this.side = null; this._sideHidden = false; this.env = []; this.envActive = null; this.puzzle = null; this.eventWarnBonus = 0; this.khanCoinMul = 1; this.coinFrac = 0; this.pathChoice = null; this.choiceT = 0; this.puzzlePrompt = null; this.slideT = 0; this.slideKick = 0; this.midMarked = false; this.spots = []; this.run.fragments = 0; this.run.sideObjectives = 0; this.run.puzzles = 0; this.hazeAmount = 0;
    this.reactT = 0; this.reactKind = ''; this.ropeT = 0; this.hintT = 0;
    this.slowT = 0; this.coachKind = ''; this.bossBarDelay = 0; this.camDip = 0; this.camRoll = 0; Notify.reset();
    this.feel = createFeel(this.reducedMotion); this.chainTarget = null; this.chainOnImpact = null; this.chainOffset.set(0, 0, 0); this.chainColor = '#ffe9a8';
    this.winDur = {}; this.finisher = null; this._act = this._act || { kind: '', w: 0, s: 0 }; this.lastPhaseIndex = 0; this.gradeCounts = { perfect: 0, good: 0, late: 0, miss: 0 };
    for (const b of this.fx.bolts) { b.active = false; b.group.visible = false; } for (const r of this.fx.rings) { r.active = false; r.mesh.visible = false; } for (const f of this.fx.flashes) { f.active = false; f.sprite.visible = false; } for (const s of this.fx.smokes) { s.active = false; s.sprite.visible = false; }
    this._lionSmoke = this._dragonSmoke = this._witchSmoke = this._witchHit = this._oladRing = this._arjangHit = this._arjangSmoke = this._springBurst = false; this.torchesLit = 0;
    for (const k in this.actors) { const a = this.actors[k]; a.hitT = 0; if (a.weak) a.weak.visible = false; }
    HUD.popupClear?.();
    for (const s of this.slots) { this.clearSlot(s); }
    for (const c of this.coins) c.active = false;
    for (const w of this.waters) w.active = false;
    for (const p of this.pus) { p.active = false; p.group.visible = false; p.finale = false; }
    for (const k in this.actors) this.actors[k].group.visible = false;
    this.spawner.reset();
    this.hero.group.rotation.set(0, 0, 0); this.hero.group.position.set(0, 0, 0);
    this.simorgh.group.visible = false; this.sheep.group.visible = false; this.rope.visible = false;
    this.div.group.position.set(0, 0, 16); this.div.group.rotation.set(0, 0, 0);
    this.world.setMood('normal'); this.world.setZone(this.startKhan || 0, true);
  }

  /** Begin a run. `mode`: 'campaign' (from a checkpoint khan) or 'endless'. The blessing choice follows. */
  startRun(mode = this.mode || 'campaign', startKhan = 0) {
    if (['running', 'paused', 'over', 'dying', 'reviving'].includes(this.state)) this.finalizeRun();
    this.mode = mode === 'endless' ? 'endless' : 'campaign';
    this.startKhan = this.mode === 'campaign' ? clamp(startKhan | 0, 0, 6) : 0;
    this.resetRun();
    this.runSeed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
    this.random = createSeededRandom(this.runSeed);
    this.runId = globalThis.crypto?.randomUUID?.() || `${this.runSeed.toString(36)}-${Date.now().toString(36)}`;
    this.blessingOffer = rollBlessingOffer(this.runSeed, 3);
    this.midRun = false;
    this.state = 'blessingSelect';
    UI.showScreen('none');
    UI.showBlessingChoice(this.blessingOffer, { midRun: false });
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  /** Leave the initial blessing choice without starting. */
  cancelBlessing() {
    if (this.state !== 'blessingSelect' || this.midRun) return false;
    this.resetRun(); this.state = 'menu'; this.speed = 6; UI.hideBlessingChoice(); UI.refreshMeta(); UI.showScreen('menu');
    return true;
  }

  recomputeEffects() {
    const bond = this.store.data.rakhsh?.bond || 0;
    const skill = getRakhshSkill(this.store.data.rakhsh?.activeSkill, bond);
    this.activeRakhshSkill = skill.id;
    const eff = combineEffects(null, skill);
    for (const id of this.blessings) combineInto(eff, getBlessing(id));
    this.effects = eff;
    this.guardCharges = eff.guardCharges; this.freeRevives = Math.max(this.freeRevives, eff.freeRevive);
    this.warningSeconds = eff.warningSeconds; this.comboWindowBonus = eff.comboWindow; this.thirstResistance = eff.thirstResistance;
    this.relicEff = relicEffects(this.store.data.treasure); // 2.3: permanent relic perks, additive
    this.coinMul = upgradeValue(this.store.data, 'coinmul') * eff.coinMultiplier * this.relicEff.coinMultiplier;
    return eff;
  }

  selectBlessing(id) {
    if (this.state !== 'blessingSelect' || !this.blessingOffer.includes(id)) return false;
    const blessing = getBlessing(id);
    if (!blessing) return false;
    this.blessings.push(blessing.id);
    this.recomputeEffects();
    UI.hideBlessingChoice();
    if (this.midRun) {
      this.midRun = false; this.state = 'running'; UI.showScreen('none');
      Notify.banner({ title: blessing.name, sub: 'برکت تازه', tone: 'teal', icon: 'star', ttl: 2.0 }); this.audio.resume();
      this.platform.event('blessing_pick', { id, midRun: true, khan: this.khan });
      return true;
    }
    this.state = 'running';
    if (this.khan < 0) { this.khan = this.startKhan; this.enterKhan(); }
    UI.showScreen('none'); HUD.hintsFade(false);
    this.audio.ensure(); this.audio.startMusic(); this.audio.resume();
    const hs = upgradeValue(this.store.data, 'headstart');
    if (hs > 3) { this.invT = hs; Notify.push({ kind: 'reward', text: 'تاختِ بی‌باک!', icon: 'star' }); }
    this.divMode = 'near'; this.divT = 2.2;
    this.platform.event('run_start', { runId: this.runId, seed: this.runSeed, mode: this.mode, startKhan: this.startKhan, blessing: id, rakhshSkill: this.activeRakhshSkill, headstart: hs > 3 });
    return true;
  }

  /** Mid-run roguelite pick: offered after a khan is cleared (PRD §18). */
  offerMidRunBlessing() {
    if (this.blessings.length >= 4 || this.state !== 'running') return false;
    const seed = (this.runSeed ^ (this.khan * 2654435761) ^ (this.blessings.length * 40503)) >>> 0;
    this.blessingOffer = rollBlessingOffer(seed, 3, this.blessings);
    if (!this.blessingOffer.length) return false;
    this.midRun = true; this.state = 'blessingSelect';
    UI.showBlessingChoice(this.blessingOffer, { midRun: true, khan: this.khan });
    this.platform.event('blessing_offer', { khan: this.khan, count: this.blessings.length + 1 });
    return true;
  }

  addComboAction(action) {
    const result = registerComboAction(this.combo, action, this.comboWindowBonus);
    if (!result.accepted) return;
    this.bonus += result.points;
    if (action === 'counter') this.actions.counters++;
    this.actions.perfects++;
    HUD.combo(this.combo, COMBO_WINDOW_SECONDS + this.comboWindowBonus);
    this.platform.event('combo_action', { action, count: result.count, multiplier: result.multiplier });
  }

  progressBoss(event) {
    const b = this.boss; if (!b) return false;
    if (!progressEncounter(b, event)) return false;
    const comboAction = event === 'water_collected' ? 'water' : event === 'true_illusion' ? 'reveal' : event === 'lasso_evaded' ? 'lasso' : (event === 'finale_strike' || event === 'clean_counter' || event === 'fatigue_strike' || event === 'timed_aid' || event === 'lasso_capture') ? 'counter' : 'dodge';
    this.addComboAction(comboAction);
    if (comboAction === 'dodge') this.actions.dodges++;
    this.platform.event('boss_objective', { zone: b.zone, event, progress: b.progress, phase: b.phaseIndex });
    if (b.status === 'completed') { if (b.zone === KHANS - 1) this.winEncounter(); else this.beginFinisher(b); }
    else HUD.bossBar(b);
    return true;
  }

  /** Pause is allowed during the ride and during a trial's finisher cinematic (state 'victory'); resume returns to that same state. */
  pause() { if (!['running', 'victory'].includes(this.state)) return; this._pausedFrom = this.state; this.state = 'paused'; Notify.setPaused(true); Notify.clearPrompt(); UI.showPause(); UI.showScreen('pause'); this.audio.suspend(); this.platform.event('run_pause', { dist: Math.floor(this.dist) }); }
  resume() { if (this.state !== 'paused') return; this.state = this._pausedFrom === 'victory' ? 'victory' : 'running'; this._pausedFrom = ''; Notify.setPaused(false); UI.showScreen('none'); this.audio.resume(); this.platform.event('run_resume', { dist: Math.floor(this.dist) }); }
  toMenu() {
    if (['running', 'paused', 'dying', 'reviving'].includes(this.state)) { this.deathCause = 'quit'; this.finalizeRun(); }
    else if (this.state === 'over') this.finalizeRun();
    if (this.state === 'blessingSelect') { UI.hideBlessingChoice(); }
    this.midRun = false; this.startKhan = 0; this.resetRun(); this.state = 'menu'; this.speed = 6; UI.refreshMeta(); UI.showScreen('menu'); this.audio.setScene('menu'); this.audio.setAmbience?.(null); HUD.choice(null); HUD.haze(0); HUD.sideObjective(null); this.audio.setBoss(false); this.audio.resume(); Notify.setPaused(true);
  }

  score() { return Math.floor(this.dist) + this.coinsRun * 5 + this.bonus; }
  baseSpeed() { return 14 + 13 * (1 - Math.exp(-this.dist / 1500)) + this.lap * 2.5; }
  gap() { return clamp(this.speed * 0.85, 14, 30); }

  // ------------------------------------------------------------------ input
  bindInput() {
    addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      switch (e.code) {
        case 'ArrowLeft': case 'KeyA': this.left(); break;
        case 'ArrowRight': case 'KeyD': this.right(); break;
        case 'ArrowUp': case 'KeyW': case 'Space': this.jump(); break;
        case 'ArrowDown': case 'KeyS': this.duck(); break;
        case 'KeyF': this.tap(); break;
        case 'KeyP': case 'Escape': if (this.state === 'running' || this.state === 'victory') this.pause(); else if (this.state === 'paused') this.resume(); break;
        case 'Enter': if (this.state === 'menu' || this.state === 'over') this.startRun(); break;
      }
    });
    const c = this.canvas; let sx = 0, sy = 0, st = 0, moved = false;
    const threshold = () => ({ low: 44, normal: 26, high: 16 }[this.store.data.settings.swipeSens] || 26);
    c.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; sx = t.clientX; sy = t.clientY; st = performance.now(); moved = false; }, { passive: true });
    c.addEventListener('touchmove', (e) => {
      if (moved) return;
      const t = e.changedTouches[0]; const dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold()) return;
      moved = true; this.swipe(dx, dy);
    }, { passive: true });
    c.addEventListener('touchend', (e) => {
      if (moved) return;
      const t = e.changedTouches[0]; const dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold() - 4) { if (performance.now() - st < 300) this.tap(); return; }
      this.swipe(dx, dy);
    }, { passive: true });
  }
  bindBackButton() {
    // Android hardware back: close overlays, pause a run, otherwise leave the app (Capacitor App plugin).
    const listen = () => {
      const App = window.Capacitor?.Plugins?.App;
      if (!App || !App.addListener) return;
      App.addListener('backButton', () => {
        if (!document.getElementById('screen-meta').classList.contains('hidden')) { document.querySelector('[data-close]')?.click(); return; }
        if (!document.getElementById('modal-daily').classList.contains('hidden')) { document.getElementById('btn-daily-close').click(); return; }
        if (this.state === 'blessingSelect') { this.cancelBlessing(); return; }
        if (this.state === 'running') { this.pause(); return; }
        if (this.state === 'paused') { this.resume(); return; }
        if (this.state === 'over') { this.toMenu(); return; }
        if (this.state === 'menu') { // sheets over the home close first instead of exiting
          if (['screen-mode', 'screen-profile'].some((id) => { const el = document.getElementById(id); return el && !el.classList.contains('hidden'); })) { UI.closeSheets(); UI.showScreen('menu'); return; }
        }
        App.exitApp();
      });
    };
    if (this.platform.caps) this.platform.ready.then(listen).catch(() => {}); else listen();
  }
  /** A tap is the encounter's "action" input (counter / aid / capture / reveal / finale). It only jumps outside trials. */
  tap() {
    if (this.state !== 'running') return false;
    if (this.puzzlePrompt) { this.puzzleTap(); return true; }
    if (this.boss && this.director?.onTap) { if (this.director.onTap(this, this.boss)) return true; }
    if (this.boss) {
      const target = this.slots.find((s) => s.active && s.timed && s.z > -22 && s.z <= 1.5);
      if (target && this.boss.windows[target.timed] > 0 && consumeWindow(this.boss, target.timed)) {
        this.hideWindowPrompt(); this.timedStrike(target, target.timed); return true;
      }
      if ([2, 3, 4, 5, 6].includes(this.boss.zone)) return true; // taps are reserved for the trial's mechanic
    }
    if (this.store.data.settings.tapJump !== false) { this.jump(); return true; }
    return false;
  }
  swipe(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy)) { if (dx > 0) this.right(); else this.left(); }
    else if (dy < 0) this.jump(); else this.duck();
  }
  left() { if (this.state !== 'running' || this.lane <= 0) return; this.prevLane = this.lane; this.lane--; if (this.slideT > 0) this.slideKick = -1.1; this.audio.play('lane'); this.platform.haptic(8); this.coachDone('full'); this.onEvent({ type: 'lane' }); }
  right() { if (this.state !== 'running' || this.lane >= 2) return; this.prevLane = this.lane; this.lane++; if (this.slideT > 0) this.slideKick = 1.1; this.audio.play('lane'); this.platform.haptic(8); this.coachDone('full'); this.onEvent({ type: 'lane' }); }
  jump() {
    if (this.state !== 'running' || this.fly > 0 || this.descending) return;
    if (this.grounded && this.y <= 0.01) { this.vy = JUMP_V * (1 + (this.effects.jumpBonus || 0)); this.grounded = false; this.duckT = 0; this.duckQueued = false; this.audio.play('jump'); this.run.jumps++; this.actions.jumps++; this.platform.haptic(10); this.coachDone('low'); this.onEvent({ type: 'jump' }); }
    else this.jumpBuf = 0.14;
  }
  duck() {
    if (this.state !== 'running' || this.fly > 0) return;
    if (!this.grounded && !this.descending) { this.vy = Math.min(this.vy, -18); this.duckQueued = true; }
    else if (this.duckT <= 0) { this.duckT = 0.9; this.audio.play('duck'); this.run.ducks++; this.actions.ducks++; this.platform.haptic(6); this.coachDone('high'); this.onEvent({ type: 'duck' }); }
    else this.duckT = Math.max(this.duckT, 0.6);
  }

  // ------------------------------------------------------------------ loop
  loop(now) {
    requestAnimationFrame((n) => this.loop(n));
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    this.t += dt;
    try { this.update(dt); this.renderer.render(this.scene, this.camera); if (!this.firstFrame) { this.firstFrame = true; this.onFirstFrame?.(); } }
    catch (e) { console.error(e); this.fatalGuard(e); }
  }
  /** A thrown error inside update must not leave the player stuck in a broken run (PRD §31). */
  fatalGuard(e) {
    if (this._fatalCount === undefined) this._fatalCount = 0;
    if (++this._fatalCount < 5) return;
    this._fatalCount = 0;
    try { if (['running', 'paused', 'dying', 'reviving'].includes(this.state)) { this.state = 'over'; this.finalizeRun(); Notify.push({ kind: 'info', text: 'خطایی رخ داد؛ سفر ذخیره شد.' }); } } catch (err) { console.error(err); }
  }

  update(dt) {
    // teaching moments run in slow motion (real time keeps flowing for UI/messaging)
    const slow = this.slowT > 0; if (slow) this.slowT = Math.max(0, this.slowT - dt);
    Notify.setPaused(!['running', 'dying', 'reviving', 'victory'].includes(this.state));
    Notify.update(dt, { boss: !!this.boss });
    if (this.state === 'running') this.updateRunning(slow ? dt * 0.45 : dt);
    else if (this.state === 'menu' || this.state === 'over' || this.state === 'paused' || this.state === 'blessingSelect') {
      if (this.state === 'menu') { this.speed = 6; this.dist += this.speed * dt; }
      else if (this.state === 'over') this.speed += (0 - this.speed) * Math.min(1, dt * 3);
      this.world.update(dt, this.state === 'paused' || this.state === 'blessingSelect' ? 0 : this.speed, this.dist, this.t, this.camPos);
      this.moveStuff(dt);
    } else if (this.state === 'dying' || this.state === 'reviving') this.updateDying(dt);
    else if (this.state === 'victory') this.updateVictory(dt);
    this.updateFx(dt);
    this.animateActors(dt);
    this.updateCamera(dt);
  }

  updateRunning(dtReal) {
    const dt = dtReal * tickFeel(this.feel, dtReal, this.reducedMotion); // hit-stop (feel.js): the world slows for ~75 ms after an impact
    this.runT += dt;
    this.updateChain(dtReal);
    tickCombo(this.combo, dt); HUD.combo(this.combo, COMBO_WINDOW_SECONDS + this.comboWindowBonus);
    this.hintsT -= dt; if (this.hintsT < 0) HUD.hintsFade(true);
    const inTrial = !!this.boss;
    const target = this.baseSpeed() * (this.invT > 0 ? 1.3 : 1) * (inTrial ? 0.92 : 1);
    this.speed += (target - this.speed) * Math.min(1, dt * (this.runT < 1.5 ? 1.4 : 0.9));
    this.dist += this.speed * dt;
    this.zoneDist += this.speed * dt;
    this.stumbleT = Math.max(0, this.stumbleT - dt);
    this.invT = Math.max(0, this.invT - dt); this.graceT = Math.max(0, this.graceT - dt); this.magnet = Math.max(0, this.magnet - dt);
    this.reactT = Math.max(0, this.reactT - dt); this.ropeT = Math.max(0, this.ropeT - dt); this.hintT = Math.max(0, this.hintT - dt);
    if (this.rope) { this.rope.visible = this.ropeT > 0; if (this.rope.visible) { const a = this.actor('olad'); const k = 1 - this.ropeT / 0.6; const from = new THREE.Vector3(this.x + 0.6, 2.4, 0), to = a.group.position.clone().add(new THREE.Vector3(0, 2, 0)); const mid = from.clone().lerp(to, k); const len = from.distanceTo(mid) || 0.01; this.rope.position.copy(mid); this.rope.scale.set(1, len, 1); this.rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), mid.clone().sub(from).normalize()); } }

    // lane
    if (this.slideT > 0) { this.slideT -= dt; this.slideKick *= Math.max(0, 1 - dt * 3.2); } else this.slideKick = 0;
    this.x += (LANES[this.lane] + this.slideKick - this.x) * Math.min(1, dt * 11);

    // vertical
    if (this.fly > 0) {
      this.fly -= dt; this.grounded = false; this.vy = 0;
      this.y += (FLY_Y - this.y) * Math.min(1, dt * 2.5);
      if (this.fly <= 0) this.descending = true;
    } else if (this.descending) {
      this.y += (0 - this.y) * Math.min(1, dt * 2.2); this.vy = -3;
      if (this.y < 0.06) { this.y = 0; this.vy = 0; this.grounded = true; this.descending = false; this.graceT = 1.0; this.audio.play('land'); if (!this.reducedMotion) this.camDip = 0.1; }
    } else if (!this.grounded) {
      this.vy -= (this.vy > 0 ? G_UP : G_DOWN) * dt; this.y += this.vy * dt;
      if (this.y <= 0) {
        const impact = -this.vy;
        this.y = 0; this.vy = 0; this.grounded = true; this.audio.play('land'); if (!this.reducedMotion) this.camDip = Math.min(0.16, 0.04 + impact * 0.01);
        if (this.duckQueued) { this.duckQueued = false; this.duckT = 0.6; }
        if (this.jumpBuf > 0) { this.jumpBuf = 0; this.jump(); }
      }
    }
    this.jumpBuf -= dt; this.duckT -= dt;
    this.duckAmt += ((this.duckT > 0 ? 1 : 0) - this.duckAmt) * Math.min(1, dt * 14);

    // ---- khan progression: the trial holds the khan open until it resolves (never auto-wins at the boundary)
    if (this.khan < 0) { this.khan = this.startKhan; this.enterKhan(); }
    if (this.thirstActive && !this.boss) { this.khanWaterT = (this.khanWaterT ?? 1.2) - dt; if (this.khanWaterT <= 0) { this.khanWaterT = 1.8 + this.random(); this.spawnWater(Math.floor(this.random() * 3), -60, false); } }
    if (!this.boss && !this.finisher && !this.encounterDone && this.zoneDist >= trialAt(zi0(this)) - Math.max(60, this.speed * 5) && !this.nearFlagged) { this.nearFlagged = true; this.audio.setEncounterNear?.(true); }
    if (!this.boss && !this.finisher && !this.encounterDone && this.zoneDist >= trialAt(zi0(this))) this.startEncounter();
    if (!this.boss && !this.finisher && this.zoneDist >= this.khanLen(this.khan)) this.advanceKhan(); // the finisher holds the khan like the trial did
    if (this.finisher) this.updateFinisher(dt); else if (this.boss) this.updateEncounter(dt);
    if (!this.boss && !this.finisher) this.updateKhanContent(dtReal, dt);
    if (this.state !== 'running') return;

    // thirst (khan 2): the heat bar runs for the whole khan; the trial drains it faster
    if (this.thirstActive) {
      this.thirst = Math.max(0, this.thirst - dt * (this.boss ? 7.5 : 4.2) * (1 - this.thirstResistance));
      HUD.thirst(this.thirst); HUD.hasHeat(true);
      if (this.thirst <= 0) {
        if (this.boss) { this.failEncounter('thirst'); return; }
        this.thirst = 45; this.stumbleT = 0.7; this.speed *= 0.8; this.divT = 4; this.divMode = 'near'; this.audio.play('stumble'); Notify.hit(); Notify.danger('تشنگی! قطره‌های چشمه را بگیر', 'drop');
      }
    }

    this.tutorialHints();

    // spawning (regular rows; reduced during trials)
    if (!this.finisher) this.spawnDist -= this.speed * dt;
    const inBoss = !!this.boss || !!this.finisher;
    if (this.spawnDist <= 0) {
      // trials stay readable: regular traffic is thinned out while a khan's mechanic is on stage (PRD §2 "clarity before complexity")
      const skip = inBoss ? this.random() < (this.boss.zone === 1 ? 0.5 : 0.78) : false;
      if (skip) this.spawnDist += this.gap() * 0.8; else this.spawnDist += this.gap() + this.spawnRow();
    }
    this.powerDist -= this.speed * dt;
    if (this.powerDist <= 0 && !inBoss) { this.spawnPowerup(); this.powerDist = 260 + this.random() * 220; }

    this.world.update(dt, this.speed, this.dist, this.t, this.camPos);
    this.moveStuff(dt);
    this.collisions();
    if (this.state !== 'running') return;

    // chaser
    this.divT = Math.max(0, this.divT - dt);
    if (this.divT <= 0 && this.divMode === 'near') this.divMode = 'far';

    // HUD
    const zi = Math.max(0, this.khan), loop = this.lap;
    HUD.hud({ score: this.score(), coins: this.coinsRun, dist: Math.floor(this.dist), khanNum: khanLabel(zi) + (loop > 0 && this.mode === 'endless' ? ' — دور ' + faNum(loop + 1) : ''), khanName: ZONES[zi].name, khanFrac: Math.min(1, this.zoneDist / this.khanLen(zi)), khan: zi, cleared: this.mode === 'campaign' ? this.store.data.campaign.cleared : this.run.bosses.map((n) => n > 0) });
    const pws = [];
    if (this.fly > 0) pws.push({ type: 'feather', frac: Math.min(1, this.fly / upgradeValue(this.store.data, 'feather')) });
    if (this.invT > 0) pws.push({ type: 'mace', frac: Math.min(1, this.invT / 5) });
    if (this.magnet > 0) pws.push({ type: 'cup', frac: Math.min(1, this.magnet / upgradeValue(this.store.data, 'magnet')) });
    HUD.powerups(pws);
    HUD.bossBar(this.bossBarDelay > 0 ? null : this.boss);
    if (this.side && !this.side.resolved) HUD.sideObjective({ icon: this.side.def.icon, name: this.side.def.name, progress: sideLabel(this.side, faNum), done: this.side.done });
    else if (this.side && this.side.resolved && !this._sideHidden) { this._sideHidden = true; HUD.sideObjective(null); }
    this.audio.intensity = clamp((this.speed - 14) / 16, 0, 1) * 0.7 + (inBoss ? 0.3 : 0);
    this.world.setStreak?.(this.reducedMotion ? 0 : clamp((this.speed - 17) / 10, 0, 1)); // speed streaks once Rakhsh is at full gallop
  }

  /** first-run contextual hints: appear exactly when the matching obstacle approaches */
  tutorialHints() {
    const st = this.store.data.settings; if (!st.tutorial || this.khan > 0 || this.graceT > 5 || this.invT > 0) return;
    st.hintsShown = st.hintsShown || {};
    const msgs = { low: { gesture: 'up', title: 'بپر!', sub: 'انگشتت را بالا بکش یا ↑' }, high: { gesture: 'down', title: 'خم شو!', sub: 'انگشتت را پایین بکش یا ↓' }, full: { gesture: 'sides', title: 'جابه‌جا شو!', sub: 'انگشتت را چپ یا راست بکش' } };
    for (const s of this.slots) {
      if (!s.active || s.ghost || s.z > -32 || s.z < -48) continue;
      const k = s.kind; if (!msgs[k] || st.hintsShown[k]) continue;
      st.hintsShown[k] = true; this.coach(k, msgs[k], 2.6, 1.6); this.audio.play('click');
      this.platform.event('tutorial_step', { step: k });
      if (st.hintsShown.low && st.hintsShown.high && st.hintsShown.full) st.tutorial = false;
      this.store.save();
    }
  }

  /** A coach card: shown while the world slows down so it can actually be read (bible §5). */
  coach(key, m, ttl = 2.6, slow = 1.2) {
    if (Notify.coaching) return false;
    this.coachKind = key;
    Notify.coach({ gesture: m.gesture, title: m.title, sub: m.sub, ttl });
    this.slowT = Math.max(this.slowT, slow);
    return true;
  }
  /** first-time-only coach (persisted in settings.hintsShown) */
  coachOnce(key, m, ttl = 2.6, slow = 1.2) {
    const st = this.store.data.settings; st.hintsShown = st.hintsShown || {};
    if (st.hintsShown[key]) return false;
    st.hintsShown[key] = true; this.store.save(); return this.coach(key, m, ttl, slow);
  }
  coachDone(kind) { if (this.coachKind && (!kind || this.coachKind === kind)) { this.coachKind = ''; Notify.coachDone(); this.slowT = Math.min(this.slowT, 0.25); } }
  /** Telegraphed attack: the attacked lanes light up on the road, the open lane glows (text only via coach). */
  telegraph(dangerLanes, safeLane, ttl = 1.5, kind = 'default') { Notify.telegraph(dangerLanes, safeLane, ttl + (this.eventWarnBonus || 0), kind); this.rakhshReact('warn'); }
  deferUnlock(icon, text) { Notify.defer({ icon, text }); }


  // ------------------------------------------------------------------ khan / encounters
  advanceKhan() {
    const cleared = this.encounterDone; // the only way to reach a khan's boundary is through its trial
    this.zoneDist = Math.max(0, this.zoneDist - this.khanLen(this.khan)); this.encounterDone = false;
    const wasLast = this.khan === KHANS - 1;
    this.khan = wasLast ? 0 : this.khan + 1;
    if (wasLast) { this.lap++; this.bonus += 500; Notify.banner({ title: 'دور ' + faNum(this.lap + 1), sub: 'سفر ادامه دارد — پاداشِ دور: ' + faNum(500) + ' امتیاز', tone: 'teal', icon: 'star', ttl: 2.4 }); this.audio.play('khan'); }
    this.enterKhan();
    if (cleared) this.offerMidRunBlessing(); // roguelite pick between khans (PRD §18)
  }

  enterKhan() {
    const zi = this.khan, z = ZONES[zi];
    this.world.setZone(zi); this.world.resetGates?.(-24); // ride under a gate as the khan opens
    this.audio.setZone(zi); this.audio.setScene('run', { seed: this.runSeed }); // the khan's suite (zone first: remembered, then the scene swap or the zone crossfade); a new run = a new suite
    this.run.khan = Math.max(this.run.khan, this.mode === 'campaign' ? zi + 1 : KHANS);
    const unlocked = !this.store.data.codex[zi];
    if (unlocked) this.store.update((s) => { s.codex[zi] = true; s.records.khanBest = Math.max(s.records.khanBest, zi + 1); });
    {
      Notify.banner({ title: 'خان ' + ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم', 'هفتم'][zi], sub: z.name, tone: 'gold', icon: 'star', ttl: 2.2 });
      this.audio.play('khan');
      if (unlocked) this.deferUnlock('book', 'کارت تازه در شاهنامه‌نامه: ' + z.name);
      this.platform.event('khan_enter', { zone: zi, lap: this.lap, mode: this.mode });
    }
    this.audio.setAmbience?.(zi);
    this.setupKhanContent(zi);
    // thirst is the khan-2 mechanic for the whole khan (PRD §10); the trial at the end drains it faster
    this.thirstActive = zi === 1; this.thirst = 100; HUD.thirst(zi === 1 ? 100 : null);
    if (zi === 1) Notify.push({ kind: 'info', text: 'گرما بالا می‌رود — قطره‌های چشمه را بگیر', icon: 'sun' });
    if (this.effects.khanMagnet > 0) { this.magnet = Math.max(this.magnet, this.effects.khanMagnet); Notify.push({ kind: 'reward', text: 'تاختِ رخش! سکه‌ها را می‌رباید', icon: 'horse' }); this.rakhshReact('rear'); }
  }

  startEncounter() {
    const zone = Math.max(0, this.khan) % KHANS;
    this.boss = createEncounter(zone);
    this.closeChoice(); if (this.puzzlePrompt) { this.puzzlePrompt = null; this.hideWindowPrompt(); } this.envActive = null; HUD.haze(0); this.slideT = 0; this.eventWarnBonus = this.pathChoice === 'safe' ? PATH_EFFECTS.safe.warningSeconds : 0;
    this.onEvent({ type: 'trialEnd' });
    this.audio.setBossKind?.(zone);
    this.audio.setBoss(true);
    this.director = directorFor(zone);
    this.director.start(this, this.boss);
    const def = this.boss.def;
    Notify.banner({ title: def.name, sub: def.intro, tone: 'rose', icon: 'alert', ttl: 2.4 }); // the khan chip above already names the khan; the intro alone stays within the 42-char budget
    this.bossBarDelay = 2.2; // the strip appears once the trial title card has left
    this.audio.play(zone === 6 ? 'roar' : 'khan');
    this.rakhshReact('warn');
    const key = BESTIARY_BY_ZONE[zone];
    if (!this.store.data.bestiary[key]) { this.store.update((s) => { s.bestiary[key] = true; }); this.deferUnlock('book', 'موجود تازه در شاهنامه‌نامه: ' + UI.bestiaryName(key)); this.platform.event('collection_discover', { kind: 'bestiary', id: key }); }
    this.platform.event('boss_start', { zone, mode: this.mode, phases: def.phases.length });
    HUD.bossBar(null);
  }

  updateEncounter(dt) {
    const b = this.boss; if (!b) return;
    tickEncounter(b, dt);
    if (b.status === 'completed') { this.winEncounter(); return; }
    if (b.status === 'failed') { this.failEncounter(b.failReason); return; }
    b.next -= dt; // every director counts down on b.next; the countdown lives here so none can forget it
    this.director.update(this, b, dt);
    // a timed window that silently expired closes its prompt
    if (this.windowPrompt) { if (b.windows[this.windowPrompt] > 0) Notify.promptTime(b.windows[this.windowPrompt]); else this.hideWindowPrompt(true); }
    if (b.zone === 3) HUD.ability({ frac: 1 - Math.max(0, b.extra.revealCd || 0) / 4, ready: !(b.extra.revealCd > 0), name: 'نامِ یزدان' });
    if (this.bossBarDelay > 0) { this.bossBarDelay -= dt; HUD.bossBar(null); } else HUD.bossBar(b);
  }

  /** A trial is won: the director plays its scripted finisher (2.2 s, Rostam's final blow / Rakhsh's rear), then the rewards. */
  beginFinisher(b) {
    this.director.cleanup(this); this.hideWindowPrompt();
    this.boss = null; this.audio.setBoss(false); this.encounterDone = true; this.encounterFailed = false;
    this.finisher = { zone: b.zone, boss: b, t: 0, dur: 2.2 };
    HUD.bossBar(null); this.weakOnAll(false);
    this.graceT = Math.max(this.graceT, 2.8); this.audio.stinger?.('bossDown');
    this.platform.event('boss_finisher', { zone: b.zone, elapsed: Math.round(b.elapsed * 10) / 10, hits: b.stats.hits, mistakes: b.stats.mistakes });
  }
  updateFinisher(dt) {
    const f = this.finisher; f.t += dt; const k = Math.min(1, f.t / f.dur);
    if (this.director.finisher) this.director.finisher(this, f.boss, k, dt);
    if (f.t >= f.dur) { this.finisher = null; this.completeEncounter(f.boss); }
  }
  /** rewards of a won trial (after the finisher) */
  completeEncounter(b) {
    const zone = b.zone, def = b.def;
    this.zoneDist = Math.min(this.zoneDist, this.khanLen(zone) - 50); // a short victory ride to the khan boundary (a trial may hold the khan for a long time)
    this.run.bosses[zone]++;
    const gained = addBondXp(this.store.data.rakhsh, 10 + (b.stats.hits === 0 ? 5 : 0));
    this.store.update((s) => {
      s.stats['boss' + zone] = (s.stats['boss' + zone] || 0) + 1;
      s.records.bossesDefeated++;
      if (!s.treasure.includes(def.treasure)) { s.treasure.push(def.treasure); this.platform.event('collection_discover', { kind: 'treasure', id: def.treasure }); this.deferUnlock('star', 'یادگار تازه در گنجینه: ' + relicName(def.treasure)); }
      if (this.mode === 'campaign') applyCampaignResult(s, zone, true);
    });
    this.bonus += 250;
    this.rakhshReact('rear'); // the 'bossDown' stinger (beginFinisher) carries the victory
    this.platform.event('boss_defeat', { zone, elapsed: Math.round(b.elapsed * 10) / 10, hits: b.stats.hits, mistakes: b.stats.mistakes, grades: { ...this.gradeCounts } });
    if (gained > 0) { this.deferUnlock('horse', 'پیوند رستم و رخش: سطح ' + faNum(this.store.data.rakhsh.bond)); this.platform.event('bond_level_up', { bond: this.store.data.rakhsh.bond }); }
    this.resolveSideObjective?.(true);
    Notify.banner({ title: 'خان فتح شد — ' + faNum(250) + ' امتیاز', sub: def.win, tone: 'teal', icon: 'trophy', ttl: 2.8 }); // points in the title so the sub (the win line) stays within the 42-char budget
    this.checkMissionToasts();
    this.graceT = Math.max(this.graceT, 2.5);
  }
  /** the Div Sepid trial (last khan) keeps its own victory sequence */
  winEncounter() {
    const b = this.boss; if (!b) return;
    this.director.cleanup(this); this.hideWindowPrompt();
    const zone = b.zone;
    this.boss = null; this.audio.setBoss(false); this.encounterDone = true; this.encounterFailed = false;
    this.zoneDist = Math.min(this.zoneDist, this.khanLen(zone) - 50);
    this.run.bosses[zone]++;
    const gained = addBondXp(this.store.data.rakhsh, 10 + (b.stats.hits === 0 ? 5 : 0));
    this.store.update((s) => {
      s.stats['boss' + zone] = (s.stats['boss' + zone] || 0) + 1;
      s.records.bossesDefeated++;
      if (!s.treasure.includes(b.def.treasure)) { s.treasure.push(b.def.treasure); this.platform.event('collection_discover', { kind: 'treasure', id: b.def.treasure }); this.deferUnlock('star', 'یادگار تازه در گنجینه: ' + relicName(b.def.treasure) + (RELIC_PERKS[b.def.treasure] ? ' — ' + RELIC_PERKS[b.def.treasure].desc : '')); }
      if (this.mode === 'campaign') applyCampaignResult(s, zone, true);
    });
    this.bonus += 250;
    this.platform.event('boss_defeat', { zone, elapsed: Math.round(b.elapsed * 10) / 10, hits: b.stats.hits, mistakes: b.stats.mistakes, grades: { ...this.gradeCounts } });
    this.audio.stinger?.('bossDown');
    this.startVictory(this.mode === 'campaign');
  }
  onPhaseChange(enc) {
    const n = enc.phaseIndex + 1, total = enc.def.phases.length;
    this.audio.setBossPhase?.(enc.phaseIndex, total); // the engine escalates the music and plays the 'phase' sting
    Notify.banner({ title: (enc.def.phaseTitles && enc.def.phaseTitles[enc.phaseIndex]) || ('مرحلهٔ ' + faNum(n)), sub: enc.def.phases[enc.phaseIndex].label, tone: 'rose', icon: 'alert', ttl: 2.0 });
    this.bossBarDelay = Math.max(this.bossBarDelay, 1.7); // the phase card owns the top of the screen, like the trial title card
    this.shake = Math.max(this.shake, this.reducedMotion ? 0 : 0.16);
    this.platform.event('boss_phase', { zone: enc.zone, phase: n, total });
  }
  /** a soft in-trial note (army broken, shade found): a gold popup near the boss — never a text message during a trial */
  softNote(text) {
    const a = this.chainActor(); const p = this._tgt;
    if (a) a.group.getWorldPosition(p); else p.set(this.x, 2.4, -6);
    HUD.popup({ pos: p, camera: this.camera, vw: this.vw, vh: this.vh, text, tone: 'bonus', dy: 60 });
  }
  weakOnAll(on) { for (const k of ['lion', 'dragon', 'olad', 'arjang']) this.weakOn(k, on); }
  /** defeat: the boss turns into black smoke (research §6.2: no gore) — pooled normal-blend sprites */
  smokeAt(pos, size = 3) {
    const s = this.fx.smokes.find((x) => !x.active) || this.fx.smokes[0];
    s.active = true; s.t = 0; s.size = size; s.sprite.position.copy(pos); s.sprite.position.y += size * 0.3; s.sprite.visible = true; s.sprite.material.opacity = 0.85;
    this.world.burst(pos, 16, '#2a1a3a');
  }
  khanLen(zone) { return KHAN_LEN[Math.max(0, Math.min(6, zone | 0))]; }
  /** ride distance (from khan start) at which the khan's trial begins — QA scripts jump here */
  trialAt(zone) { return trialAt(Math.max(0, Math.min(6, zone ?? this.khan))); }

  // ------------------------------------------------------------------ khan content (events.js): side objective · events · fragments · puzzle · «راه»
  setupKhanContent(zone) {
    this._sideHidden = false;
    const seed = (this.runSeed ^ (zone * 2246822519) ^ (this.lap * 3266489917)) >>> 0;
    this.side = createSideState(pickSideObjective(zone, seed));
    this.env = planEvents(zone, seed, this.pathChoice === 'gold').map((e) => ({ ...e, started: false }));
    this.fragments = planFragments(zone, seed).map((f) => ({ ...f, spawned: false }));
    this.puzzle = createPuzzle(zone, seed); this.puzzleAt = RIDE_MARKS.puzzle * trialAt(zone); this.puzzleSpawned = false; this.spots = [];
    this.midMarked = false; this.eventWarnBonus = 0; this.khanCoinMul = 1; this.coinFrac = 0; this.pathChoice = null; this.envActive = null; this.hazeAmount = 0; this.slideT = 0;
    HUD.sideObjective({ icon: this.side.def.icon, name: this.side.def.name, progress: sideLabel(this.side, faNum), done: false });
    HUD.haze(0); this.closeChoice();
    this.openChoice();
    this.platform.event('khan_content', { zone, side: this.side.def.id, events: this.env.map((e) => e.kind), puzzle: this.puzzle.def.type });
  }
  /** the «راه» choice: two cards while the ride is still calm; time is slowed, the safe path is taken after 6 s */
  openChoice() {
    this.choiceT = 4; // slowed game seconds (~9 s real time) before the safe path is taken by default
    HUD.choice(PATH_CHOICE, (id) => this.pickPath(id));
  }
  pickPath(id) {
    if (this.choiceT <= 0) return;
    this.choiceT = 0; this.pathChoice = id === 'gold' ? 'gold' : 'safe';
    const eff = PATH_EFFECTS[this.pathChoice];
    if (eff.coinMultiplier) this.khanCoinMul = eff.coinMultiplier;
    if (eff.extraEvent && this.env.length < 2) { const extra = planEvents(this.khan, (this.runSeed ^ 0x5bd1) >>> 0, true); const e = extra[extra.length - 1]; if (e && !this.env.some((x) => x.started)) this.env.push({ ...e, started: false }); }
    if (eff.warningSeconds) this.eventWarnBonus = eff.warningSeconds;
    HUD.choice(null);
    Notify.banner({ title: this.pathChoice === 'gold' ? 'راهِ زر' : 'راهِ امن', sub: PATH_CHOICE.find((c) => c.id === this.pathChoice).desc, tone: this.pathChoice === 'gold' ? 'gold' : 'teal', icon: this.pathChoice === 'gold' ? 'coin' : 'shield', ttl: 2.0 });
    this.audio.play('equip'); this.platform.event('path_choice', { zone: this.khan, path: this.pathChoice });
  }
  closeChoice() { this.choiceT = 0; HUD.choice(null); }
  updateKhanContent(dtReal, dt) {
    const zone = Math.max(0, this.khan), ride = trialAt(zone);
    if (this.choiceT > 0) { this.choiceT -= dtReal; this.slowT = Math.max(this.slowT, 0.25); if (this.choiceT <= 0) { this.choiceT = 0.01; this.pickPath('safe'); } }
    if (this.puzzlePrompt) { this.puzzlePrompt.t -= dt; Notify.promptTime(Math.max(0, this.puzzlePrompt.dur - this.puzzlePrompt.t)); if (this.puzzlePrompt.t >= this.puzzlePrompt.dur) { this.puzzlePrompt = null; Notify.promptMiss(); this.audio.play('miss'); this.puzzleResult(puzzleProgress(this.puzzle, { type: 'tap', grade: 'miss' })); } }
    if (!this.midMarked && this.zoneDist >= RIDE_MARKS.mid * ride) { this.midMarked = true; this.onEvent({ type: 'mid' }); }
    // environmental events
    for (const e of this.env) if (!e.started && this.zoneDist >= e.at * ride) { e.started = true; this.envActive = createEvent(e.kind, this.runSeed); this.platform.event('env_event', { zone, kind: e.kind }); }
    if (this.envActive) {
      for (const c of tickEvent(this.envActive, dt, this.random)) {
        if (c.cmd === 'banner') { const d = this.envActive.def; Notify.banner({ title: d.name, sub: d.text, tone: 'rose', icon: 'alert', ttl: 2.0 }); this.audio.play('event'); this.audio.play(d.cue); }
        else if (c.cmd === 'telegraph') this.telegraph(c.lanes, c.safe, c.ttl, c.kind);
        else if (c.cmd === 'spawn') {
          // every event spawn takes a lane that is clear around its arrival (clearLane): an event never stacks a second
          // jump on top of regular traffic in the same lane
          if (c.kind === 'firewhirl') {
            // a fire column crosses lanes, so it needs a gap in *every* lane around its depth (it rolls with the traffic, so the
            // picture at arrival is the picture now); without one the event waits — it never closes a traffic row's open lane
            if (!this.roadClear(-100, 22)) { this.envActive.next = Math.min(this.envActive.next, 0.3); continue; }
            const s = this.spawnObstacle('firewhirl', c.lane, -100, { zone, vz: 0, vx: c.vx }); if (s) s.soft = true;
            continue;
          }
          const lane = this.clearLane(c.lane, c.kind === 'ember' ? -84 : -72);
          if (lane < 0) { this.envActive.next = Math.min(this.envActive.next, 0.3); continue; } // no clear lane yet: retry shortly
          if (c.kind === 'boulder') { const s = this.spawnObstacle('boulder', lane, -72, { zone, vz: c.vz, bossAttack: false }); if (s) s.event = 'rock'; }
          else if (c.kind === 'ember') { const s = this.spawnObstacle('ember', lane, -84, { zone }); if (s) s.event = 'ember'; }
          else if (c.kind === 'ghost') this.spawnObstacle('ghost', lane, -72, { zone, ghostKind: 'full' });
        }
        else if (c.cmd === 'gates') this.spawnGates(c.lane);
        else if (c.cmd === 'haze') { this.hazeAmount = c.amount; HUD.haze(c.amount, this.envActive.kind === 'spores' ? '#c77dff' : '#e0c080'); }
        else if (c.cmd === 'slide') { this.slideT = c.on ? 4 : 0; if (c.on) { this.audio.play('event'); this.rakhshReact('warn'); } }
        else if (c.cmd === 'bonus') this.eventWarnBonus = Math.max(this.eventWarnBonus, c.seconds);
        else if (c.cmd === 'end') { this.envActive = null; this.eventWarnBonus = this.pathChoice === 'safe' ? PATH_EFFECTS.safe.warningSeconds : 0; }
      }
    }
    // hidden fragments: spawn just ahead of the rider when their ride position approaches
    for (const f of this.fragments) if (!f.spawned && this.zoneDist >= f.at * ride - 120) { f.spawned = true; const p = this.spawnPowerup('fragment', f.lane, -120); if (p) { p.high = f.high; p.frag = f; if (this.pathChoice === 'safe' || this.effects.reveal || this.effects.fragmentHint) { p.group.children[0].scale.setScalar(2.6); } } }
    // the narrative puzzle: three spots / cups / taps spaced along the ride
    const pz = this.puzzle;
    if (pz && pz.state === 'idle') {
      if (!this.puzzleSpawned && this.zoneDist >= this.puzzleAt - 120) {
        this.puzzleSpawned = true; pz.state = 'active';
        if (pz.def.type === 'order') { pz.seq.forEach((lane, i) => { const p = this.spawnPowerup('spot', lane, -120 - i * 42); if (p) { p.spotIndex = i; p.spotKind = pz.def.spot; this.buildSpot(p, pz.def.spot, i === 0); this.spots.push(p); } }); }
        else if (pz.def.type === 'pick') { for (let l = 0; l < 3; l++) { const p = this.spawnPowerup('cup', l, -120); if (p) { p.real = l === pz.real; this.buildCup(p, p.real); } } }
        else if (pz.def.type === 'tap') { this.puzzleTapAt = [0, 42, 84]; this.puzzleTaps = 0; }
        Notify.push({ kind: 'info', text: 'معما: ' + pz.def.text, icon: pz.def.icon });
        this.platform.event('puzzle', { zone, puzzle: pz.def.name, state: 'start' });
      }
    } else if (pz && pz.state === 'active' && pz.def.type === 'tap' && this.puzzleTaps < 3 && !this.puzzlePrompt && this.zoneDist >= this.puzzleAt + this.puzzleTapAt[this.puzzleTaps] - 6) {
      this.puzzleTaps++; this.puzzlePrompt = { t: 0, dur: 1.0 + (this.effects.windowBonus || 0) };
      Notify.prompt('puzzle', this.puzzlePrompt.dur, pz.def.zone === 2 ? 'خروشِ رخش!' : 'نعره!'); this.audio.play('snort'); this.rakhshReact(pz.def.zone === 2 ? 'rear' : 'warn');
    }
    if (pz && pz.state === 'active' && pz.def.type === 'order') for (const sp of this.spots) if (sp.active) this.markSpot(sp, sp.spotIndex === pz.step);
  }
  /** a narrative spot (campfire / shade / banner gate / brazier): the next one in the order glows turquoise, the others stay dim */
  buildSpot(p, kind, lit) {
    const g = p.group; g.clear();
    const spr = sprite(lit ? '#7be0c8' : '#e9dcc0', 3, lit ? 0.7 : 0.25); spr.position.y = 1.2; g.add(spr); p.inner = spr;
    const base = mesh(geo('cyl', 0.9, 1.1, 0.14, 14), toon('#5a4a3a', { hard: true }), 0, 0.07, 0, 0, 0, 0, false); g.add(base);
    if (kind === 'ember' || kind === 'torch') { const fl = mesh(geo('cone', 0.4, 1.1, 7), toon(lit ? '#ff7a1a' : '#6a5a4a', { em: lit ? '#ff4a00' : '#000000', ei: lit ? 1.8 : 0, hard: true }), 0, 0.7, 0, 0, 0, 0, false); g.add(fl); p.inner = fl; }
    else if (kind === 'gate') { g.add(mesh(geo('box', 2.2, 0.18, 0.18), toon('#8a5a2a', { hard: true }), 0, 2.6, 0, 0, 0, 0, false)); g.add(mesh(geo('box', 0.18, 2.6, 0.18), toon('#8a5a2a', { hard: true }), -1.0, 1.3, 0, 0, 0, 0, false)); g.add(mesh(geo('box', 0.18, 2.6, 0.18), toon('#8a5a2a', { hard: true }), 1.0, 1.3, 0, 0, 0, 0, false)); const flag = mesh(geo('box', 0.9, 0.6, 0.04), toon(lit ? '#2bb3a3' : '#b8a98a', { hard: true, em: lit ? '#1f8a7e' : '#000', ei: 0.5 }), 0.4, 2.2, 0, 0, 0, 0, false); g.add(flag); p.inner = flag; }
    else { g.add(mesh(geo('sph', 1.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: lit ? '#7be0c8' : '#9aa89a', transparent: true, opacity: lit ? 0.3 : 0.14, depthWrite: false, side: THREE.DoubleSide }), 0, -0.1, 0, 0, 0, 0, false)); }
    g.visible = true; p.lit = lit;
  }
  markSpot(p, lit) {
    if (!p || p.lit === lit) return; p.lit = lit;
    p.group.traverse((o) => { if (o.isSprite) o.material.color.set(lit ? '#7be0c8' : '#e9dcc0'); });
    const dome = p.group.children.find((c) => c.geometry && c.geometry.type === 'SphereGeometry'); if (dome) { dome.material.color.set(lit ? '#7be0c8' : '#9aa89a'); dome.material.opacity = lit ? 0.3 : 0.14; }
  }
  /** three cups by the spring (khan 4): the real one is calm gold, the witch's cups pulse violet */
  buildCup(p, real) {
    const b = buildPowerup('cup'); const g = p.group; g.clear(); g.add(b.group); p.inner = b.inner; p.ring = b.ring;
    const spr = b.group.children[0]; spr.material = spr.material.clone(); spr.material.color.set(real ? '#ffd873' : '#c060ff'); spr.scale.set(real ? 1.7 : 2.8, real ? 1.7 : 2.8, 1); // the witch's cups pulse violet
    if (!real) b.inner.scale.setScalar(1.25);
    g.visible = true; p.violet = !real;
  }
  puzzleSpot(p) { const r = puzzleProgress(this.puzzle, { type: 'spot', index: p.spotIndex }); this.impactAt(this._tgt.set(p.x, 1.0, 0), false, r === 'failed' ? '#c77dff' : '#7be0c8'); this.puzzleResult(r); }
  pickCup(real) { const r = puzzleProgress(this.puzzle, { type: 'pick', real }); this.impactAt(this._tgt.set(this.x, 1.2, 0), false, real ? '#ffd873' : '#c060ff'); if (!real) { this.audio.play('magic'); this.stumbleT = 0.4; } this.puzzleResult(r); }
  puzzleTap() {
    const pp = this.puzzlePrompt; if (!pp) return; const grade = gradeTiming(pp.t, pp.dur); this.puzzlePrompt = null; this.hideWindowPrompt();
    this.gradeCounts[grade] = (this.gradeCounts[grade] || 0) + 1; this.rakhshReact('rear'); this.audio.play(grade === 'miss' ? 'miss' : 'khan');
    HUD.popup({ pos: this._tgt.set(this.x, 3, -1), camera: this.camera, vw: this.vw, vh: this.vh, text: gradeLabel(grade), tone: grade === 'perfect' ? 'perfect' : grade === 'late' ? 'late' : 'good' });
    this.puzzleResult(puzzleProgress(this.puzzle, { type: 'tap', grade }));
  }
  puzzleResult(r) {
    if (!r) return; const pz = this.puzzle;
    if (r === 'done') { pz.state = 'done'; this.bonus += 120; this.coinsRun += pz.def.reward; this.run.coins += pz.def.reward; this.run.puzzles++; this.audio.play('puzzleOk'); Notify.push({ kind: 'reward', text: pz.def.name + ' — ' + faNum(pz.def.reward) + ' سکه', icon: pz.def.icon }); this.deferUnlock('star', 'معما گشوده شد: ' + pz.def.name); this.platform.event('puzzle', { zone: this.khan, puzzle: pz.def.name, state: 'done' }); }
    else if (r === 'failed') { pz.state = 'failed'; this.audio.play('puzzleBad'); Notify.danger(pz.def.name + ' — از دست رفت', 'alert'); this.platform.event('puzzle', { zone: this.khan, puzzle: pz.def.name, state: 'failed' }); for (const sp of this.spots) if (sp.active) { sp.active = false; sp.group.visible = false; } }
    else this.audio.play('puzzleOk');
  }
  collectFragment(p) {
    const f = p.frag; if (!f) return;
    const zone = Math.max(0, this.khan), key = fragmentKey(zone, f.index), d = this.store.data;
    const isNew = !(d.fragments && d.fragments[key]);
    d.fragments = d.fragments || {}; if (isNew) d.fragments[key] = true;
    const s = this.store.data; s.stats.fragments = (s.stats.fragments || 0) + 1; this.store.save();
    this.run.fragments++; this.bonus += 60; this.coinsRun += isNew ? 40 : 15; this.run.coins += isNew ? 40 : 15;
    this.audio.play('collect'); this.audio.play('chestOpen');
    HUD.popup({ pos: this._tgt.set(this.x, 2.6, -2), camera: this.camera, vw: this.vw, vh: this.vh, text: 'یادگار ' + faNum(totalFragments(s)), tone: 'bonus' });
    this.onEvent({ type: 'fragment' });
    this.platform.event('fragment_collect', { zone, index: f.index, total: totalFragments(s) });
    if ([0, 1, 2].every((i) => s.fragments[fragmentKey(zone, i)])) this.deferUnlock('star', 'هر سه یادگارِ ' + ZONES[zone].name + ' یافته شد — نوشتهٔ تازه در گنجینه');
  }
  /** banner gates (khan 5): a gate row across the road; the marked gate carries coins */
  spawnGates(lane) {
    for (let l = 0; l < 3; l++) { const s = this.spawnObstacle('high', l, -96, { zone: 4, len: 1 }); if (s) { s.ignore = true; s.gate = true; } } // the gate row is a bonus, never a hazard
    this.spawnCoinLine(lane, -96, 'flat');
  }
  /** game events feed the side objective (events.js) */
  /** A lane for an environmental spawn: the preferred one unless another obstacle (traffic or an earlier event spawn) sits
   *  within `span` units of its arrival depth; then a lane without one. With every spawn rolling at road speed the picture at
   *  arrival is the picture now, so an event never demands two jumps in a row. */
  clearLane(preferred, z, span = 30) {
    // a soft slot (fire column) counts in every lane: it crosses lanes, so nothing may spawn beside it either
    const busy = (l) => this.slots.some((s) => s.active && !s.ghost && !s.ignore && (s.lane === l || s.soft) && s.z > z - span && s.z < z + span);
    if (!busy(preferred)) return preferred;
    const free = [0, 1, 2].filter((l) => !busy(l));
    return free.length ? free[Math.floor(this.random() * free.length)] : -1; // a full row nearby: the event waits (never stacks on traffic)
  }
  /** True when no obstacle sits within `span` units of depth `z` in any lane — the gap a lane-crossing event spawn needs. */
  roadClear(z, span = 22) {
    return !this.slots.some((s) => s.active && !s.ghost && !s.ignore && Math.abs(s.z - z) < span);
  }
  onEvent(ev) {
    if (!this.side) return;
    const before = this.side.done || this.side.failed;
    progressSide(this.side, ev);
    if (!before && (this.side.done || this.side.failed)) {
      if (this.side.done) { this.audio.play('collect'); HUD.popup({ pos: this._tgt.set(this.x, 2.6, -2), camera: this.camera, vw: this.vw, vh: this.vh, text: 'هدفِ جانبی انجام شد', tone: 'bonus' }); }
      else Notify.danger('هدفِ جانبی از دست رفت', 'alert');
      this.platform.event('side_objective', { zone: this.khan, id: this.side.def.id, state: this.side.done ? 'done' : 'failed' });
    }
  }
  /** the side objective pays out only when the khan's trial is won */
  resolveSideObjective(won) {
    const st = this.side; if (!st) return 0;
    let reward = 0;
    if (won && st.done && !st.resolved) { st.resolved = true; reward = st.def.reward; this.coinsRun += reward; this.run.coins += reward; this.run.sideObjectives++; this.deferUnlock('scroll', 'هدفِ جانبی کامل شد: ' + st.def.text + ' (' + faNum(reward) + ' سکه)'); this.platform.event('side_objective', { zone: this.khan, id: st.def.id, state: 'rewarded', reward }); }
    else if (won && !st.resolved) { st.resolved = true; this.platform.event('side_objective', { zone: this.khan, id: st.def.id, state: st.failed ? 'failed' : 'unresolved' }); }
    return reward;
  }

  failEncounter(reason) {
    const b = this.boss; if (!b) return;
    this.director.cleanup(this); this.hideWindowPrompt();
    this.encounterFailed = { zone: b.zone, reason };
    this.boss = null; this.audio.setBoss(false); this.encounterDone = true;
    this.deathCause = reason === 'thirst' ? 'thirst' : reason === 'timeout' ? 'timeout' : 'boss';
    this.platform.event('boss_fail', { zone: b.zone, reason, phase: b.phaseIndex, progress: b.progress });
    this.audio.stinger?.('defeat');
    this.die(true);
  }

  /** Restart the current khan's trial after a revive (the only way past a failed trial is to win it). */
  retryEncounterAfterRevive() {
    if (!this.encounterFailed) return;
    this.encounterFailed = false; this.encounterDone = false;
    this.zoneDist = trialAt(Math.max(0, this.khan)) - 2; this.nearFlagged = true;
  }

  toast(text) { return Notify.push({ kind: 'info', text }); }
  showWindowPrompt(kind) {
    this.windowPrompt = kind; const secs = this.boss?.windows[kind] || 1.15; this.winDur[kind] = secs;
    Notify.prompt(kind, secs, { counter: 'اکنون بزن!', finale: 'ضربهٔ نهایی!', aid: 'یاری رخش!', capture: 'کمند!' }[kind] || 'اکنون!');
  }
  /** `miss`: the window expired unused — the ring closes red, a short miss cue, and the reason is shown */
  hideWindowPrompt(miss = false) {
    if (!this.windowPrompt) return;
    const kind = this.windowPrompt; this.windowPrompt = null;
    if (miss) { Notify.promptMiss(); this.audio.play('miss'); this.gradeCounts.miss++; this.platform.event('timing_grade', { grade: 'miss', kind, zone: this.boss?.zone ?? this.khan }); Notify.danger(kind === 'aid' ? 'دیر شد! شیر به رخش جست' : kind === 'capture' ? 'دیر شد! اولاد از کمند گریخت' : kind === 'finale' ? 'دیر شد! گرز از دست رفت' : 'دیر شد! فرصتِ ضربه بسته شد', 'alert'); }
    else Notify.clearPrompt();
  }
  rakhshReact(kind) { this.reactKind = kind; this.reactT = kind === 'rear' ? 0.7 : 0.55; if (kind === 'warn') this.audio.play('snort'); }

  // ------------------------------------------------------------------ action chain (feel.js)
  /** pooled bolt / ring / flash meshes for the action chain; built once, reused every run */
  buildFx() {
    this.fx = { bolts: [], rings: [], flashes: [] };
    this.chainOffset = new THREE.Vector3(); this._hand = new THREE.Vector3(); this._tgt = new THREE.Vector3(); this._tmp = new THREE.Vector3();
    const coreMat = toon('#fff1b0', { em: '#ffb300', ei: 1.5, hard: true });
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group(); g.visible = false;
      const glow = sprite('#ffd873', 1.7, 0.85); g.add(glow);
      const core = new THREE.Mesh(geo('oct', 0.24), coreMat); core.castShadow = false; g.add(core);
      const trail = []; for (let k = 0; k < 5; k++) { const s = sprite('#ffb347', 0.95 - k * 0.13, 0.6 - k * 0.09); g.add(s); trail.push(s); }
      this.scene.add(g);
      this.fx.bolts.push({ group: g, glow, core, trail, active: false, t: 0, dur: FEEL.FLIGHT, from: new THREE.Vector3(), to: new THREE.Vector3(), target: null, offset: new THREE.Vector3(), prev: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] });
    }
    const ringGeo = geo('tor', 1, 0.05, 6, 36);
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; m.castShadow = false; this.scene.add(m); this.fx.rings.push({ mesh: m, active: false, t: 0, dur: 0.4, size: 3 }); }
    for (let i = 0; i < 5; i++) { const s = sprite('#fff8e7', 2, 0); s.visible = false; this.scene.add(s); this.fx.flashes.push({ sprite: s, active: false, t: 0, dur: 0.22, size: 4 }); }
    this.fx.smokes = [];
    for (let i = 0; i < 3; i++) { const m = new THREE.SpriteMaterial({ map: Tex.glow(), color: '#1a1330', transparent: true, opacity: 0, depthWrite: false }); const s = new THREE.Sprite(m); s.visible = false; this.scene.add(s); this.fx.smokes.push({ sprite: s, active: false, t: 0, dur: 0.9, size: 3 }); }
  }
  /**
   * Launch the action chain: Rostam winds up → a bolt (or Rakhsh) travels to the target → impact → progress.
   * kind: 'mace' | 'bolt' | 'lasso' | 'dagger' | 'light' | 'rear'. target: Object3D (tracked) or null (the hero itself);
   * onImpact() runs on the impact frame (progress, rewards). The grade shapes the score, the shake and the popup.
   */
  launchChain(kind, { grade = 'good', target = null, offset = null, color = '#ffe9a8', big = false, onImpact = null, meta = null, flight } = {}) {
    const c = startChain(this.feel, kind, { grade, big, meta, flight });
    this.chainTarget = target; this.chainOnImpact = onImpact; this.chainColor = color;
    this.chainOffset.copy(offset || _zero);
    this.audio.play(kind === 'lasso' ? 'whoosh' : kind === 'light' ? 'magic' : 'whoosh');
    this.platform.event('timing_grade', { grade, kind, zone: this.boss?.zone ?? this.khan });
    this.gradeCounts[grade] = (this.gradeCounts[grade] || 0) + 1;
    return c;
  }
  /** the tap's grade for a live window: how much of the window had elapsed when the player tapped */
  gradeFor(kind) {
    const b = this.boss; const w = this.winDur[kind] || 1.15; const left = b ? b.windows[kind] : 0;
    return gradeTiming(Math.max(0, w - left), w, 1 + (this.effects.perfectBonus || 0));
  }
  updateChain(dt) {
    const ev = tickChain(this.feel, dt);
    if (ev.launched) this.onChainLaunch(ev.chain);
    if (ev.impacted) this.onChainImpact(ev.chain);
  }
  handPos(out) { this.hero.group.updateMatrixWorld(true); this.hero.armR.hand.getWorldPosition(out); return out; }
  onChainLaunch(c) {
    if (c.kind === 'rear') { this.rakhshReact('rear'); return; }
    const hand = this.handPos(this._hand);
    if (c.kind === 'light') { this.spawnRing(hand, '#c77dff', 8, 0.6); this.spawnFlash(hand, '#e6d6ff', 5); return; }
    const b = this.fx.bolts.find((x) => !x.active) || this.fx.bolts[0];
    b.active = true; b.t = 0; b.dur = c.flight; b.target = this.chainTarget; b.offset.copy(this.chainOffset); b.kind = c.kind;
    b.from.copy(hand); for (const p of b.prev) p.copy(hand);
    b.group.visible = true; b.group.position.copy(hand);
    const col = c.kind === 'lasso' ? '#e0b05a' : c.kind === 'dagger' ? '#dfe8ff' : this.chainColor;
    b.glow.material.color.set(col); b.core.material = c.kind === 'lasso' ? this._ropeMat || (this._ropeMat = toon('#d9c9a0', { hard: true, em: '#8a6a30', ei: 0.4 })) : this._boltMat || (this._boltMat = toon('#fff1b0', { em: '#ffb300', ei: 1.5, hard: true }));
    for (const s of b.trail) s.material.color.set(col);
    this.targetPos(b.to); b.group.scale.setScalar(c.kind === 'lasso' ? 1.3 : 1);
  }
  targetPos(out) {
    const t = this.chainTarget;
    if (t && t.getWorldPosition) { t.getWorldPosition(out); out.add(this.chainOffset); } else out.set(this.x, 1.6, -4).add(this.chainOffset);
    return out;
  }
  onChainImpact(c) {
    const p = this.targetPos(this._tgt);
    this.impactAt(p, c.big, c.color || this.chainColor);
    const a = this.chainActor(); if (a) this.flinch(a, c.big);
    HUD.popup({ pos: p, camera: this.camera, vw: this.vw, vh: this.vh, text: '−' + faNum(1), tone: 'damage' });
    HUD.popup({ pos: p, camera: this.camera, vw: this.vw, vh: this.vh, text: gradeLabel(c.grade), tone: c.grade === 'perfect' ? 'perfect' : c.grade === 'late' ? 'late' : 'good', dy: 34 });
    if (c.grade !== 'miss') this.bonus += gradePoints(c.grade);
    if (c.grade === 'perfect') this.actions.perfects++;
    this.shake = Math.max(this.shake, this.reducedMotion ? 0 : shakeFor(c.grade, c.big));
    this.platform.haptic(c.big ? 28 : 18);
    this.audio.play(c.big ? 'hitBig' : 'hit'); if (c.grade === 'perfect') this.audio.play('weakpoint');
    const fn = this.chainOnImpact; this.chainOnImpact = null; if (fn) fn(c);
  }
  chainActor() { const z = this.boss?.zone ?? this.finisher?.zone; const k = ['lion', null, 'dragon', 'witch', 'olad', 'arjang', null][z]; return k ? this.actors[k] : (z === 6 ? this.div : null); }
  /** impact: shards + flash + expanding ring at a world position */
  impactAt(p, big, color = '#ffe9a8') {
    _v.copy(p); this.world.burst(_v, big ? 34 : 24, color);
    this.spawnFlash(p, color, big ? 6 : 4); this.spawnRing(p, color, big ? 4.5 : 3, big ? 0.5 : 0.38);
    if (!this.store.data.settings.lowFlash) Notify.flash();
  }
  spawnRing(p, color, size, dur) { const r = this.fx.rings.find((x) => !x.active) || this.fx.rings[0]; r.active = true; r.t = 0; r.dur = dur; r.size = size; r.mesh.position.copy(p); r.mesh.material.color.set(color); r.mesh.visible = true; }
  spawnFlash(p, color, size) { const f = this.fx.flashes.find((x) => !x.active) || this.fx.flashes[0]; f.active = true; f.t = 0; f.size = size; f.sprite.position.copy(p); f.sprite.material.color.set(color); f.sprite.visible = true; }
  /** enemy reaction: shake + knock-back on the model root (eased back), weak point flares */
  flinch(a, big = false) {
    a.hitT = big ? 0.55 : 0.4; a.hitMax = a.hitT;
    if (a.weak) { a.weakFlare = 1; }
  }
  updateFlinch(a, dt) {
    const node = a.root || a.group;
    if (a.hitT > 0) {
      a.hitT = Math.max(0, a.hitT - dt); const k = a.hitT / (a.hitMax || 0.4);
      node.rotation.z += Math.sin(a.hitT * 46) * 0.14 * k; node.position.z += 0.6 * k * k;
      if (a.weakFlare > 0) { a.weakFlare = Math.max(0, a.weakFlare - dt * 2.2); }
    } else if (a.weakFlare > 0) a.weakFlare = Math.max(0, a.weakFlare - dt * 2.2);
  }
  updateFx(dt) {
    for (const b of this.fx.bolts) {
      if (!b.active) continue;
      b.t += dt; const k = Math.min(1, b.t / b.dur);
      if (b.target) this.targetPos(b.to);
      _v.lerpVectors(b.from, b.to, k); _v.y += Math.sin(k * Math.PI) * 0.6; // a slight arc
      b.group.position.copy(_v);
      b.glow.material.opacity = 0.85 * (1 - k * 0.3);
      b.core.rotation.x += dt * 14; b.core.rotation.y += dt * 9;
      // trail: each sprite lags one step behind (positions shifted every frame; no allocations)
      for (let i = b.prev.length - 1; i > 0; i--) b.prev[i].copy(b.prev[i - 1]); b.prev[0].copy(_v);
      for (let i = 0; i < b.trail.length; i++) { const s = b.trail[i], q = b.prev[i]; s.position.set(q.x - _v.x, q.y - _v.y, q.z - _v.z); s.material.opacity = (0.55 - i * 0.09) * (1 - k * 0.5); }
      if (k >= 1) { b.active = false; b.group.visible = false; }
    }
    for (const r of this.fx.rings) { if (!r.active) continue; r.t += dt; const k = r.t / r.dur; if (k >= 1) { r.active = false; r.mesh.visible = false; continue; } const e = 1 - Math.pow(1 - k, 2); r.mesh.scale.setScalar(0.4 + e * r.size); r.mesh.material.opacity = 0.9 * (1 - k); }
    for (const f of this.fx.flashes) { if (!f.active) continue; f.t += dt; const k = f.t / f.dur; if (k >= 1) { f.active = false; f.sprite.visible = false; continue; } f.sprite.scale.setScalar(f.size * (0.5 + k * 0.8)); f.sprite.material.opacity = 0.95 * (1 - k); }
    for (const s of this.fx.smokes) { if (!s.active) continue; s.t += dt; const k = s.t / s.dur; if (k >= 1) { s.active = false; s.sprite.visible = false; continue; } const e = 1 - Math.pow(1 - k, 2); s.sprite.scale.setScalar(s.size * (0.6 + e * 1.6)); s.sprite.position.y += dt * 0.8; s.sprite.material.opacity = 0.85 * (1 - k); }
    // weak-point markers pulse while visible
    for (const k in this.actors) { const a = this.actors[k]; if (!a.weak || !a.weak.visible) continue; const s = a.weak.userData.size * (1 + Math.sin(this.t * 9) * 0.14) + (a.weakFlare || 0) * 1.2; a.weak.scale.set(s, s, 1); a.weak.material.opacity = 0.65 + Math.sin(this.t * 9) * 0.2 + (a.weakFlare || 0) * 0.3; }
  }
  /** weak-point marker on a boss rig bone (created on first use; shown by the directors while a window is live) */
  weak(kind, bone, x, y, z, color = '#ffd34d', size = 1.6) {
    const a = this.actors[kind] || this.actor(kind);
    if (!a.weak) { a.weak = sprite(color, size, 0.8); a.weak.userData.size = size; const n = bone && a.rig?.node ? (a.rig.has(bone) ? a.rig.node(bone) : a.group) : a.group; n.add(a.weak); }
    a.weak.position.set(x, y, z); a.weak.material.color.set(color); return a.weak;
  }
  weakOn(kind, on) { const a = this.actors[kind]; if (a && a.weak) a.weak.visible = !!on; }
  animateActor(kind, dt, st) {
    const a = this.actors[kind]; if (!a) return;
    if (kind === 'lion') animateLion(a, dt, st); else if (kind === 'dragon') animateDragon(a, dt, st);
    else if (kind === 'witch') animateWitch(a, dt, st); else if (kind === 'olad') animateOlad(a, dt, st); else if (kind === 'arjang') animateArjang(a, dt, st);
    this.updateFlinch(a, dt); // enemy reaction to a landed strike (feel.js): shake + knock-back on the model root
  }
  /** Witch trial: the "یادکرد نام یزدان" light marks the real obstacle of the current wave. */
  revealReal() {
    for (const s of this.slots) if (s.active && s.challengeEvent === 'real_obstacle') { s.marker = s.marker || this.buildMarker(s.group); s.marker.visible = true; s.revealT = 0.9; }
    Notify.flash();
  }
  buildMarker(parent) { const m = sprite('#ffe9a8', 2.2, 0.95); m.position.y = 4.2; parent.add(m); return m; }

  startVictory(completed) {
    this.victoryT = 0; this.state = 'victory'; this.completed = !!completed;
    this.audio.play('power');
    Notify.banner({ title: 'ضربهٔ نهایی', sub: 'رستم، دیو سپید را از پای درآورد', tone: 'teal', icon: 'star', ttl: 2.4 });
    this.platform.event('boss_finale', { zone: 6 });
  }
  updateVictory(dt) {
    this.victoryT += dt;
    this.speed += (0 - this.speed) * Math.min(1, dt * 2.5);
    this.dist += this.speed * dt;
    this.world.update(dt, this.speed, this.dist, this.t, this.camPos);
    this.moveStuff(dt);
    this.div.group.position.z += (0.9 - this.div.group.position.z) * Math.min(1, dt * 4);
    this.div.group.rotation.z = Math.min(1, this.victoryT / 1.2) * 1.35;
    this.div.group.position.y = -Math.min(1, this.victoryT / 1.2) * 0.8;
    this.hero.armR.up.rotation.x = -2.7; this.hero.mace.rotation.x = -0.5;
    if (this.victoryT > 2.4) {
      this.won = true; this.run.victories++; this.bonus += 1500;
      this.store.update((s) => { s.records.victories++; if (this.mode === 'campaign') applyCampaignResult(s, 6, true); });
      this.div.group.rotation.z = 0; this.div.group.position.y = 0; this.divMode = 'far'; this.divT = 0;
      for (const k in this.actors) this.actors[k].group.visible = false;
      this.audio.stinger?.(this.mode === 'campaign' ? 'campaignComplete' : 'bossDown');
      if (this.mode === 'campaign') {
        this.state = 'over';
        Notify.banner({ title: 'مازندران آزاد شد', sub: 'کی‌کاووس بینا شد — هفت‌خان فتح شد', tone: 'gold', icon: 'trophy', ttl: 3 });
        this.deathCause = 'won'; this.finalizeRun();
        return;
      }
      this.encounterDone = true; this.zoneDist = Math.min(this.zoneDist, this.khanLen(6) - 50);
      Notify.banner({ title: 'مازندران آزاد شد', sub: 'کی‌کاووس بینا شد — دور ' + faNum(this.lap + 2), tone: 'gold', icon: 'trophy', ttl: 3 });
      this.state = 'running'; this.graceT = 2.5; this.boss = null;
      this.checkMissionToasts();
    }
  }

  // ------------------------------------------------------------------ dying / over / revive
  updateDying(dt) {
    this.dieT += dt;
    this.speed += (0 - this.speed) * Math.min(1, dt * 4);
    this.dist += this.speed * dt;
    this.world.update(dt, this.speed, this.dist, this.t, this.camPos);
    this.moveStuff(dt);
    if (this.state === 'reviving') {
      const k = Math.min(1, this.dieT / 1.1);
      this.hero.group.rotation.z = -1.3 * (1 - k) * Math.sin(k * Math.PI * 3) * 0.6;
      this.hero.group.position.y = Math.max(0, this.y - (1 - k) * 0.3);
      if (this.dieT > 1.1) {
        this.state = 'running'; this.hero.group.rotation.set(0, 0, 0); this.graceT = 2.5; this.invT = 1.5; this.speed = Math.max(10, this.speed);
        this.retryEncounterAfterRevive();
      }
      return;
    }
    const k = Math.min(1, this.dieT / 0.6);
    this.hero.group.rotation.z = -1.3 * k; this.hero.group.rotation.x = 0.35 * k;
    this.hero.group.position.y = Math.max(0, this.y - k * 0.4);
    if (this.dieT > 1.4) this.gameOver();
  }
  /** `fromTrial`: the khan's trial was failed — a life (or revive) restarts the trial instead of skipping it. */
  die(fromTrial = false) {
    if (this.state !== 'running') return;
    if (fromTrial) this.deathCause = this.deathCause === 'obstacle' ? 'boss' : this.deathCause;
    this.audio.play('caught'); this.shake = 0.7; this.divMode = 'catch'; this.divT = 99;
    if (this.livesLeft > 0) {
      this.livesLeft--; this.state = 'reviving'; this.dieT = 0; this.audio.stinger?.('revive'); Notify.push({ kind: 'success', text: 'جانِ رستم! برخاستی', icon: 'heart' }); this.divMode = 'near'; this.divT = 2.5;
      return;
    }
    if (this.freeRevives > 0) {
      this.freeRevives--; this.state = 'reviving'; this.dieT = 0; this.audio.stinger?.('revive'); Notify.push({ kind: 'success', text: 'پرِ سیمرغ — رخش برخاست!', icon: 'horse' }); this.divMode = 'near'; this.divT = 2.5;
      this.platform.event('rakhsh_skill_use', { skill: 'phoenix' });
      return;
    }
    this.state = 'dying'; this.dieT = 0;
  }
  reviveRun(method) {
    if (this.state !== 'over' || this.usedRevive || this.run.finalized) return false;
    if (method === 'gems') {
      if (this.store.data.wallet.gems < 3) { Notify.push({ kind: 'info', text: 'گوهر کافی نیست', icon: 'gem' }); return false; }
      this.store.update((s) => { s.wallet.gems -= 3; });
    }
    this.usedRevive = true;
    this.state = 'running'; UI.showScreen('none');
    this.hero.group.rotation.set(0, 0, 0); this.hero.group.position.set(this.x, 0, 0);
    this.graceT = 3; this.invT = 1.5; this.speed = 10; this.divMode = 'far'; this.divT = 0;
    this.deathCause = 'obstacle';
    this.retryEncounterAfterRevive();
    this.audio.resume(); this.audio.stinger?.('revive');
    this.platform.event('revive', { method, dist: Math.floor(this.dist) });
    return true;
  }
  gameOver() {
    if (this.state === 'over') return;
    this.state = 'over';
    const canRevive = !this.usedRevive && (this.platform.hasRewarded() || this.store.data.wallet.gems >= 3);
    if (canRevive) {
      UI.over({ reviveOnly: true, canRevive: true, cause: this.deathCause, khan: Math.max(0, this.khan), simulatedAd: this.platform.rewardedMode === 'simulated' });
      return;
    }
    this.finalizeRun();
  }
  finalizeRun() {
    if (!claimRunFinalization(this.run)) return false;
    this.audio.setBoss(false);
    this.state = 'over';
    const sc = this.score(), d = this.store.data, newBest = sc > d.records.best, dist = Math.floor(this.dist);
    const maxed = Object.keys(UPGRADES).some((key) => d.upgrades[key] >= UPGRADES[key].max) ? 1 : 0;
    const metrics = { coins: this.coinsRun, jumps: this.run.jumps, ducks: this.run.ducks, dist, khan: this.run.khan, laps: this.lap, runs: 1, maxedUpgrade: maxed, powerups: this.run.powerups, smashed: this.run.smashed, feathers: this.run.feathers, victories: this.run.victories, bestScore: sc, coinsSingle: this.coinsRun, lapsSingle: this.lap, fragments: this.run.fragments, sideObjectives: this.run.sideObjectives, puzzles: this.run.puzzles, boss0: this.run.bosses[0], boss1: this.run.bosses[1], boss2: this.run.bosses[2], boss3: this.run.bosses[3], boss4: this.run.bosses[4], boss5: this.run.bosses[5], boss6: this.run.bosses[6] };
    this.store.update((s) => {
      recordRunCompletion(s);
      if (this.mode === 'campaign') s.campaign.runs = (s.campaign.runs || 0) + 1;
      if (newBest) s.records.best = sc;
      s.records.bestDist = Math.max(s.records.bestDist, dist);
      s.records.bestCombo = Math.max(s.records.bestCombo || 0, this.combo.best);
      s.records.totalCoins += this.coinsRun; s.records.totalDist += dist;
      s.wallet.coins += Math.round(this.coinsRun * this.coinMul);
      s.stats.coins = (s.stats.coins || 0) + this.coinsRun;
      s.stats.jumps += this.run.jumps; s.stats.ducks += this.run.ducks; s.stats.powerups += this.run.powerups; s.stats.smashed += this.run.smashed; s.stats.feathers += this.run.feathers;
      s.stats.counters = (s.stats.counters || 0) + this.actions.counters; s.stats.dodges = (s.stats.dodges || 0) + this.actions.dodges; s.stats.perfects = (s.stats.perfects || 0) + this.actions.perfects;
      s.stats.playSeconds += this.runT;
      s.stats.fragments = (s.stats.fragments || 0) + this.run.fragments; s.stats.sideObjectives = (s.stats.sideObjectives || 0) + this.run.sideObjectives; s.stats.puzzles = (s.stats.puzzles || 0) + this.run.puzzles;
    });
    const done = applyRunMetrics(d, metrics);
    const won = checkAchievements(d);
    this.store.save();
    const cause = this.won ? null : deathCause(this.deathCause);
    const summary = {
      reviveOnly: false, canRevive: false, cause: this.deathCause, causeTitle: cause?.title || '', tip: cause?.tip || '', khan: Math.max(0, this.khan),
      won: this.won, completed: this.completed, mode: this.mode, bestCombo: this.combo.best, comboPoints: this.combo.points,
      actions: { ...this.actions }, blessings: this.blessings.map((id) => getBlessing(id)?.name || id), next: suggestNext(d, this.run),
      cleared: this.run.bosses.map((n, i) => n > 0), seed: this.runSeed,
      sideObjectives: this.run.sideObjectives, fragments: this.run.fragments, puzzles: this.run.puzzles, grades: { ...this.gradeCounts },
    };
    this.summary = summary;
    if (this.won && this.completed) this.audio.setScene?.('end');
    UI.over({ score: sc, best: d.records.best, coins: this.coinsRun, dist, newBest, done, achievements: won, feed: Notify.drainFeed(), ...summary });
    this.platform.event('run_end', { runId: this.runId, score: sc, dist, khan: this.run.khan, won: this.won, mode: this.mode, cause: this.deathCause, bestCombo: this.combo.best });
    // cloud: publish score + save (offline-first: silently skipped when offline)
    this.platform.ready.then(() => this.platform.api.publishRun({ runId: this.runId, seed: this.runSeed, mode: this.mode, blessing: this.blessings.join(','), score: sc, dist, khan: this.run.khan, coins: this.coinsRun, duration: this.runT, won: this.won, lap: this.lap, inputs: { jumps: this.run.jumps, ducks: this.run.ducks, powerups: this.run.powerups, smashed: this.run.smashed }, save: this.store.snapshot() })).catch(() => {});
    return true;
  }
  checkMissionToasts() {
    const done = applyRunMetrics(this.store.data, { coins: 0, jumps: 0, ducks: 0, dist: 0, khan: this.run.khan, powerups: 0, smashed: 0, feathers: 0, victories: 0, bestScore: this.score(), coinsSingle: this.coinsRun, boss0: 0, boss1: 0, boss2: 0, boss3: 0, boss4: 0, boss5: 0, boss6: 0, laps: this.lap, maxedUpgrade: Object.keys(UPGRADES).some((key) => this.store.data.upgrades[key] >= UPGRADES[key].max) ? 1 : 0, runs: 0 });
    for (const it of done) { this.deferUnlock('scroll', 'مأموریت کامل شد: ' + it.def.text + ' (' + faNum(it.def.reward) + ' سکه)'); this.platform.event('mission_progress', { kind: it.kind, text: it.def.text }); }
  }

  // ------------------------------------------------------------------ world objects
  clearSlot(s) {
    if (s.group) {
      // ghost slots own cloned materials → dispose them so long runs do not leak GPU programs
      if (s.ownMaterials) s.group.traverse((o) => { if (o.isMesh && o.material && o.material.userData?.owned) o.material.dispose(); });
      s.group.clear();
    }
    s.active = false; if (s.group) s.group.visible = false;
    s.ownMaterials = false; s.ghost = false; s.timed = null; s.struck = false; s.soft = false; s.event = null; s.warned = false; s.dive = false; s.spear = false; s.duel = false; s.feint = null; s.shift = null; s.second = false; s.crossed = false; s.hitPlayer = false; s.marker = null; s.revealT = 0; s.legs = null; s.tick = null; s.vx = 0; s.gate = false; // vx too: a pool slot that carried a fire whirl must not hand its drift to the next obstacle
  }

  moveStuff(dt) {
    const hx = this.x, hy = this.y + 1.15;
    const running = this.state === 'running';
    for (const s of this.slots) {
      if (!s.active) continue;
      s.z += (this.speed + s.vz) * dt;
      s.group.position.z = s.z;
      if (s.vx) { s.x += s.vx * dt; s.group.position.x = s.x; s.lane = s.x < -1.15 ? 0 : s.x > 1.15 ? 2 : 1; }
      if (s.tick) s.tick(this.t, dt);
      // event spawns (rockslide boulders, ember rain) ring their lane once, ~1.4 s before contact — the boss telegraph's language
      if (s.event && !s.warned && running && s.z > -(this.speed + s.vz) * 1.4) { s.warned = true; this.telegraph([s.lane], null, 1.3, s.event); }
      if (s.legs) { s.legs[0].rotation.x = Math.sin(this.t * 14) * 0.7; s.legs[1].rotation.x = -Math.sin(this.t * 14) * 0.7; }
      if (s.ghost) { const k = clamp((s.z + 10) / 12, 0, 1); const flick = 0.55 + Math.sin(this.t * 16 + s.z) * 0.18; s.group.traverse((o) => { if (o.isMesh && o.material && o.material.opacity !== undefined && o.userData.ghost) o.material.opacity = flick * (1 - k); }); s.group.visible = k < 0.98; }
      if (s.revealT > 0) { s.revealT -= dt; if (s.marker) s.marker.material.opacity = Math.min(1, s.revealT * 2); if (s.revealT <= 0 && s.marker) s.marker.visible = false; }
      // timed strike targets (lion pounce / Div Sepid finale): open the window when close, expire when it passes
      if (s.timed && running && !s.struck) {
        const contact = s.len / 2 + HERO_HALF_D;
        if (!s.timedPrompted && s.z > s.timedTrigger) {
          s.timedPrompted = true;
          if (openWindow(this.boss, s.timed, 1.15 + this.effects.windowBonus + (s.timed === 'aid' ? (this.effects.aidBonus || 0) : 0))) { this.showWindowPrompt(s.timed); this.platform.event('boss_window', { kind: s.timed }); }
        }
        if (s.z > -contact && !(this.boss?.windows[s.timed] > 0)) { this.timedMiss(s); continue; }
        if (s.z > contact) { this.clearSlot(s); continue; }
      }
      // combo clearance is judged the instant the obstacle crosses the rider (not a second later)
      if (!s.crossed && s.z >= s.len / 2 + HERO_HALF_D) {
        s.crossed = true;
        if (running) this.onObstacleCrossed(s);
      }
      if (s.z > 18) {
        if (running && !s.hitPlayer) this.onObstaclePassed(s);
        this.clearSlot(s);
      }
    }
    // coins — height follows the *predicted* rider height at arrival time (fixes "sky coins after landing")
    let n = 0;
    const mk = this.magnet > 0 ? Math.min(1, dt * 9) : 0;
    for (let i = 0; i < this.coins.length; i++) {
      const c = this.coins[i];
      if (!c.active) continue;
      c.z += this.speed * dt;
      if (c.z > 12) { c.active = false; continue; }
      const arrival = Math.max(0, -c.z / Math.max(1, this.speed));
      const targetY = predictedHeroY(arrival, this.fly, DESCENT) + c.base;
      c.y += (targetY - c.y) * Math.min(1, dt * 6);
      if (mk && c.z > -18 && c.z < 8) { c.x += (hx - c.x) * mk; c.y += (hy - c.y) * mk; c.z += (0.3 - c.z) * mk * 0.6; }
      if (running && Math.abs(c.z) < 1.5 && Math.abs(c.x - hx) < 1.15 && Math.abs(c.y - hy) < 1.45) {
        c.active = false; this.run.coins++; this.coinFrac += this.khanCoinMul - 1; this.coinsRun++; while (this.coinFrac >= 1) { this.coinsRun++; this.coinFrac--; } this.audio.play(n % 2 ? 'coin2' : 'coin'); this.onEvent({ type: 'coin' }); continue;
      }
      _e.set(Math.PI / 2, 0, this.t * 3 + i * 0.2, 'YXZ'); _q.setFromEuler(_e);
      _v.set(c.x, c.y, c.z); _m.compose(_v, _q, _s);
      this.coinMesh.setMatrixAt(n++, _m);
    }
    this.coinMesh.count = n;
    this.coinMesh.instanceMatrix.needsUpdate = true;
    // water orbs (real) + mirages
    let wn = 0, mn = 0;
    _e.set(0, 0, 0); _q.setFromEuler(_e);
    for (const w of this.waters) {
      if (!w.active) continue;
      w.z += this.speed * dt;
      if (w.z > 12) { w.active = false; continue; }
      if (running && Math.abs(w.z) < 1.4 && Math.abs(w.x - hx) < 1.2) {
        w.active = false;
        if (w.mirage) { this.audio.play('magic'); this.thirst = Math.max(0, this.thirst - 8); this.onEvent({ type: 'mirage' }); this.speed *= 0.92; this.stumbleT = 0.35; Notify.danger('سراب بود! لرزان و کم‌رنگ یعنی دروغ', 'drop'); if (this.boss) this.boss.stats.mistakes++; this.platform.event('mirage_taken', { zone: 1 }); }
        else { this.thirst = Math.min(100, this.thirst + 30); this.audio.play('water'); this.bonus += 20; this.addComboAction('water'); if (this.boss?.zone === 1) { this.director?.onWater?.(this, this.boss, true); this.progressBoss('water_collected'); } this.onEvent({ type: 'water' }); }
        continue;
      }
      _v.set(w.x, 1.0 + Math.sin(this.t * 4 + wn) * 0.15, w.z); _s.set(1, 1, 1); _m.compose(_v, _q, _s);
      this.waterMesh.setMatrixAt(wn++, _m);
    }
    this.waterMesh.count = wn; this.waterMesh.instanceMatrix.needsUpdate = true;
    for (const w of this.waters) {
      if (!w.active || !w.mirage) continue;
      const wob = 0.8 + Math.sin(this.t * 9 + w.z) * 0.2; // mirages wobble and flicker — the tell (PRD §10)
      _v.set(w.x + Math.sin(this.t * 5) * 0.15, 1.0 + Math.sin(this.t * 6) * 0.2, w.z); _s.set(wob, wob, wob); _m.compose(_v, _q, _s);
      this.mirageMesh.setMatrixAt(mn++, _m);
    }
    this.mirageMesh.count = mn; this.mirageMesh.instanceMatrix.needsUpdate = true; _s.set(1, 1, 1);
    // power-ups
    for (const p of this.pus) {
      if (!p.active) continue;
      p.z += this.speed * dt; p.group.position.z = p.z;
      if (p.inner) { p.inner.rotation.y = this.t * 2.2; p.inner.position.y = 1.3 + Math.sin(this.t * 3) * 0.15; }
      if (p.violet && p.group.children[0] && p.group.children[0].material) p.group.children[0].material.opacity = 0.5 + Math.sin(this.t * 9) * 0.3;
      if (p.ring) p.ring.rotation.x = this.t * 1.3;
      if (p.z > 12) { p.active = false; p.group.visible = false; continue; }
      if (p.vx) { p.x += p.vx * dt; p.group.position.x = p.x; }
      if (p.home && p.z < -6) { p.x += (hx - p.x) * Math.min(1, dt * 1.6); p.group.position.x = p.x; } // the finale mace flies to Rostam
      if (running && Math.abs(p.z) < 1.6 && Math.abs(p.x - hx) < 1.3 && this.y < 3 && !(p.high && this.y < 1.0)) {
        p.active = false; p.group.visible = false; this.activate(p.type, p);
      }
    }
  }

  /** Judged at the crossing instant: was this a clean, skilful pass? */
  onObstacleCrossed(s) {
    if (s.ghost || s.timed) return;
    if (s.bossAttack && this.boss && this.director?.onPass) this.director.onPass(this, this.boss, s);
    if (s.hitPlayer) return;
    if (s.kind === 'low' && this.y > 0.8) this.addComboAction('jump');
    else if (s.kind === 'high' && this.duckAmt > 0.55) this.addComboAction('duck');
    else if (s.kind === 'full' && !s.bossAttack && this.lane !== s.lane) { this.addComboAction('dodge'); this.actions.dodges++; this.bonus += this.relicEff?.scorePerDodge || 0; this.onEvent({ type: 'dodge' }); }
    else if (s.kind !== 'full' && !s.bossAttack) this.onEvent({ type: 'dodge' });
  }
  onObstaclePassed(s) {
    if (s.timed || s.ghost) return;
    if (s.bossAttack && this.boss && this.director?.onPass && !s.crossed) this.director.onPass(this, this.boss, s);
  }
  /** A timed target reached the rider without a strike: a stumble (lion) or a reset (Div Sepid). */
  timedMiss(s) {
    this.hideWindowPrompt();
    const kind = s.timed, b = this.boss;
    this.clearSlot(s);
    if (b) { b.stats.hits++; b.stats.mistakes++; }
    if (b?.zone === 6) { this.finalePending = false; b.extra.target = null; b.extra.maceSpawned = false; b.extra.hinted = false; b.extra.finaleT = 1.4; }
    if (b?.zone === 0) b.extra.pounce = null;
    if (this.guardCharges > 0 || this.invT > 0) {
      if (this.invT <= 0) this.guardCharges--;
      Notify.danger(kind === 'aid' ? 'رخش جست را دفع کرد — دفعهٔ بعد یاری‌اش کن' : 'ضربه از دست رفت — گرز را دوباره بگیر');
      return;
    }
    this.stumbleT = 0.7; this.shake = this.reducedMotion ? 0 : 0.3; this.speed *= 0.78; this.audio.play('stumble'); Notify.hit(); this.onEvent({ type: 'stumble' });
    this.divT = 4; this.divMode = 'near';
    this.deathCause = CAUSE_BY_ZONE[this.khan] || 'obstacle';
  }
  /** Successful timed strike on a target slot (lion pounce / Div Sepid finale): the full action chain (feel.js). */
  timedStrike(slot, kind) {
    slot.struck = true; // the chain lands ~0.4 s later; the slot must not count as a miss meanwhile
    const grade = this.gradeFor(kind);
    if (kind === 'aid') this.launchChain('rear', { grade, big: true, target: slot.group, offset: _zero, color: '#ffb347', onImpact: (c) => { this.clearSlot(slot); this.progressBoss('timed_aid'); } });
    else if (kind === 'finale') this.launchChain('mace', { grade, big: true, target: slot.group, offset: _zero, color: '#7be0c8', onImpact: (c) => { this.clearSlot(slot); this.progressBoss('finale_strike'); } });
  }

  collisions() {
    const inv = this.invT > 0 || this.graceT > 0;
    const top = this.y + (HERO_TOP_STAND + (HERO_TOP_DUCK - HERO_TOP_STAND) * this.duckAmt);
    for (const s of this.slots) {
      if (!s.active || s.ignore || s.ghost || s.timed) continue;
      if (this.fly > 0 || this.descending) continue;
      if (Math.abs(s.z) >= s.len / 2 + HERO_HALF_D) continue;
      const dx = Math.abs(this.x - s.x);
      const margin = (HERO_HALF_W + s.halfW) - dx;
      if (margin <= 0) continue;
      let hit;
      if (s.kind === 'low' || s.kind === 'boulder') hit = this.y < s.height;
      else if (s.kind === 'high') hit = top > s.bottom;
      else hit = this.y < s.height; // full / wall / charger / fire
      if (!hit) continue;
      if (inv) { this.smash(s); continue; }
      if (this.guardCharges > 0) {
        this.guardCharges--; s.hitPlayer = true; this.smash(s); this.graceT = 1.35; this.stumbleT = 0.35; this.speed *= 0.86;
        Notify.push({ kind: 'success', text: 'پناه ایزدی یک برخورد را دفع کرد', icon: 'heart' }); this.audio.play('power'); this.platform.event('rakhsh_skill_use', { skill: 'guard' }); continue;
      }
      const changing = Math.abs(LANES[this.lane] - this.x) > 0.4;
      const lethal = s.kind === 'full' && !s.soft && !(changing && margin < 0.5);
      this.deathCause = s.bossAttack ? (CAUSE_BY_ZONE[this.khan] || 'obstacle') : lethal ? 'obstacle' : 'stumble';
      if (s.bossAttack && this.boss) this.boss.stats.hits++;
      if (lethal) { this.die(); return; }
      this.stumble(s, changing && margin < 0.5);
      if (this.state !== 'running') return;
    }
  }
  smash(s) {
    s.hitPlayer = true;
    _v.set(s.x, 1.2, s.z);
    this.world.burst(_v, 14, s.zone === 6 ? '#bfe6f7' : s.zone === 4 ? '#b9683f' : s.zone === 2 ? '#ff8a2a' : '#c8b090');
    this.audio.play('smash');
    this.bonus += 10; this.run.smashed++; this.shake = Math.max(this.shake, this.reducedMotion ? 0 : 0.18);
    this.clearSlot(s);
  }
  stumble(s, side) {
    s.hitPlayer = true;
    if (this.divT > 0.6 && this.divMode === 'near') { this.deathCause = 'stumble'; this.die(); return; }
    this.divT = 4; this.divMode = 'near';
    this.stumbleT = 0.7; this.shake = this.reducedMotion ? 0 : 0.3; this.speed *= 0.72;
    this.audio.play('stumble'); Notify.hit(); this.onEvent({ type: 'stumble' });
    this.store.data.stats.stumbles++;
    if (side) this.lane = this.prevLane;
    else if (s.kind === 'low' && this.grounded) { this.vy = 5.5; this.grounded = false; }
    s.ignore = true;
  }
  activate(type, p = {}) {
    const up = this.store.data.upgrades;
    if (type === 'fragment') return this.collectFragment(p);
    if (type === 'cup') return this.pickCup(!!p.real);
    if (type === 'spot') return this.puzzleSpot(p);
    if (type === 'torch') { // دیو سپید's cave: a lit torch lifts the darkness a step and pays a small bonus
      this.torchesLit = (this.torchesLit || 0) + 1; this.world.setMood('dark', Math.max(0.22, 0.7 - 0.16 * this.torchesLit)); this.bonus += 50;
      this.audio.play('collect'); this.softNote('مشعل روشن شد'); this.platform.event('torch', { n: this.torchesLit }); return;
    }
    if (type === 'shade') { // سایهٔ سرو (khan 2): Rakhsh cools under the cypress
      // the thirst director owns the cooling; a shade can outlive its trial (picked up after the fight, boss = null) — then it simply cools
      if (this.boss) this.director?.onShade?.(this, this.boss); else if (this.thirstActive) this.thirst = Math.max(0, this.thirst - 10);
      this.audio.play('water'); this.platform.event('shade', { zone: 1 }); return;
    }
    if (type === 'feather') { this.fly = Math.max(this.fly, 0) + upgradeValue(this.store.data, 'feather'); this.descending = false; this.duckT = 0; this.audio.play('flight'); this.coachDone(); this.run.feathers++; this.platform.event('powerup', { type }); this.spawnSkyTrail(); }
    else if (type === 'mace') { this.invT = upgradeValue(this.store.data, 'mace'); this.audio.play('power'); this.platform.event('powerup', { type }); }
    else { this.magnet = upgradeValue(this.store.data, 'magnet'); this.audio.play('power'); this.platform.event('powerup', { type }); }
    this.run.powerups++; this.bonus += 15;
  }
  /** rings of coins that arrive *during* the flight window (so they are collected in the air) */
  spawnSkyTrail() {
    const rings = 6, dur = this.fly;
    for (let r = 0; r < rings; r++) {
      const arrival = 0.7 + (r / rings) * (dur - 1.0);
      const z = -this.speed * arrival;
      const lane = (this.lane + (r % 3 === 1 ? 1 : r % 3 === 2 ? -1 : 0) + 3) % 3;
      for (let i = 0; i < 5; i++) this.addCoin(LANES[lane], 1.0, z + 2.2 - i * 1.1);
    }
  }

  // ------------------------------------------------------------------ spawning
  spawnRow() {
    const zone = Math.max(0, this.khan) % KHANS;
    const { layout, safe, extra, hard } = this.spawner.nextRow(this.dist, this.random, zone);
    layout.forEach((l, lane) => { if (l) this.spawnObstacle(l, lane, SPAWN_Z, { zone }); });
    this.spawner.coinLanes(layout, this.random).forEach((l) => this.spawnCoinLine(l, SPAWN_Z, layout[l]));
    if (hard && this.effects.safeLaneHint > 0) { Notify.telegraph([], safe, 1.2, 'default'); this.platform.event('rakhsh_skill_use', { skill: 'safe_lane_hint' }); }
    return extra;
  }
  spawnObstacle(kind, lane, z, o = {}) {
    const s = this.slots.find((s) => !s.active);
    if (!s) return null;
    const zone = o.zone ?? (Math.max(0, this.khan) % KHANS);
    let len = o.len || 2, vz = o.vz || 0, k = kind, ghost = false;
    if (kind === 'wall') { len = o.len || [12, 16, 20][Math.floor(this.random() * 3)]; k = 'full'; }
    if (kind === 'charger') k = 'full';
    if (kind === 'fire') { k = 'full'; len = 2.2; }
    if (kind === 'boulder') { k = 'boulder'; len = 1.4; }
    if (kind === 'lassoLow') k = 'low';
    if (kind === 'lassoHigh') k = 'high';
    if (kind === 'pounce') k = 'full';
    if (kind === 'finale') k = 'full';
    if (kind === 'dive') { k = 'full'; len = 2.4; }
    if (kind === 'spear') { k = 'full'; len = 2.6; }
    if (kind === 'ember') { k = 'low'; len = 1.6; }
    if (kind === 'firewhirl') { k = 'full'; len = 2.2; }
    if (kind === 'ghost') { ghost = true; k = o.ghostKind || 'full'; }
    const group = new THREE.Group(); let u, legs = null;
    if (kind === 'charger' && o.model === 'lion') { const L = buildLion(); group.add(L.group); u = { len: 1.8, halfW: 0.9, height: 3.2 }; legs = L.legs; }
    else if (kind === 'charger' && o.model === 'soldier') { const S = buildSoldier(); group.add(S.group); u = { len: 1.8, halfW: 0.9, height: 3.2, tick: (t, dt) => animateSoldier(S, dt, { run: true }) }; }
    else if (kind === 'charger' && o.model === 'arjang') { const A = buildArjang(); group.add(A.group); u = { len: 2, halfW: 1.3, height: 3.6, tick: (t, dt) => animateArjang(A, dt, { run: true }) }; }
    else if (kind === 'charger') { const b = buildObstacle('full', 5, 2); group.add(b.group); u = b.u; }
    else if (kind === 'pounce') { const L = buildLion(); L.group.rotation.x = 0.5; L.group.position.y = 0.9; group.add(L.group); u = { len: 2.6, halfW: 1.0, height: 3.2 }; legs = L.legs; } // the lion faces +Z: positive pitch = nose-down pounce
    else if (kind === 'finale') { u = this.buildFinale(group); }
    else if (kind === 'dive') u = this.buildDive(group);
    else if (kind === 'spear') u = this.buildSpear(group);
    else if (kind === 'ember') u = this.buildEmber(group);
    else if (kind === 'firewhirl') u = this.buildFirewhirl(group);
    else if (kind === 'fire') u = this.buildFire(group);
    else if (kind === 'boulder') u = this.buildBoulder(group);
    else if (kind === 'lassoLow' || kind === 'lassoHigh') { u = this.buildLasso(group, kind === 'lassoHigh'); lane = 1; }
    else if (kind === 'ghost') {
      const b = buildObstacle(k, zone, 2, 0); group.add(b.group); u = b.u;
      group.traverse((m) => { if (m.isMesh && !m.userData.noOutline) { m.material = m.material.clone(); m.material.userData.owned = true; m.material.transparent = true; m.material.opacity = 0.7; if (m.material.emissive !== undefined) { m.material.emissive = new THREE.Color('#c060ff'); m.material.emissiveIntensity = 0.7; } m.material.depthWrite = false; m.userData.ghost = true; m.castShadow = false; } else if (m.userData.noOutline) m.visible = false; }); // basic/sprite materials have no emissive uniform: guarded above (2.1 crashed on the veil ghost)
    }
    else { const b = buildObstacle(k, zone, len, Math.floor(this.random() * 2)); group.add(b.group); u = b.u; }
    this.clearSlot(s);
    s.group.add(group); s.group.visible = true; s.group.position.set(LANES[lane], 0, z);
    Object.assign(s, { active: true, kind: k, lane, x: LANES[lane], z, len: u.len, halfW: u.halfW, height: u.height || 0, bottom: u.bottom || 0, tick: u.tick || null, legs, vz, vx: o.vx || 0, gate: false, ignore: false, ghost, ownMaterials: ghost, timed: o.timed || null, timedTrigger: o.timed ? (o.timed === 'finale' ? -17 : -15) : 0, timedPrompted: false, crossed: false, zone, bossAttack: !!o.bossAttack, challengeEvent: o.challengeEvent || null, wave: o.wave || 0, hitPlayer: false, marker: null, revealT: 0, dive: kind === 'dive', spear: kind === 'spear', duel: !!o.duel, feint: null, shift: null, second: !!o.second });
    return s;
  }
  buildFinale(g) {
    // Div Sepid's guard: a huge millstone he swings — the target of the final strike
    const st = toon('#8d8f94', { hard: true }), glow = toon('#ffd34d', { em: '#ffb300', ei: 1.6 });
    const ms = mesh(geo('cyl', 1.1, 1.1, 0.6, 16), st, 0, 1.7, 0, Math.PI / 2, 0, 0); g.add(ms);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(mesh(geo('box', 0.2, 0.5, 0.2), glow, Math.cos(a) * 1.0, 1.7 + Math.sin(a) * 1.0, 0.32)); }
    const halo = sprite('#ffd34d', 4.5, 0.55); halo.position.y = 1.7; g.add(halo);
    return { len: 2.6, halfW: 1.2, height: 3.2, tick: (t) => { ms.rotation.y = t * 2.5; halo.material.opacity = 0.45 + Math.sin(t * 8) * 0.15; } };
  }
  buildFire(g) {
    const flame = toon('#ff7a1a', { em: '#ff4a00', ei: 2.2, hard: true }), core = toon('#ffe08a', { em: '#ffb300', ei: 2.5, hard: true });
    for (let i = 0; i < 7; i++) { const f = mesh(geo('cone', 0.45 + Math.random() * 0.25, 1.8 + Math.random() * 1.4, 6), i % 3 === 0 ? core : flame, (Math.random() - 0.5) * 1.4, 1.0, (Math.random() - 0.5) * 1.6, 0, 0, 0, false); f.userData.baseY = f.position.y; f.userData.ph = Math.random() * 6; g.add(f); }
    const gl = sprite('#ff8a2a', 1, 0.7); gl.scale.set(5, 5, 1); gl.position.y = 1.4; g.add(gl);
    const list = g.children;
    return { len: 2.2, halfW: 1.05, height: 3.2, tick: (t) => { list.forEach((f) => { if (f.userData.baseY) { f.scale.y = 0.85 + Math.sin(t * 18 + f.userData.ph) * 0.2; f.position.y = f.userData.baseY + Math.sin(t * 12 + f.userData.ph) * 0.15; } }); } };
  }
  /** the dragon's dive: a glowing streak falling onto the lane (narrower and faster than fire) */
  buildDive(g) {
    const flame = toon('#ff7a1a', { em: '#ff4a00', ei: 2.2, hard: true }), core = toon('#ffe08a', { em: '#ffb300', ei: 2.5, hard: true });
    const body = mesh(geo('cone', 0.9, 3.4, 8), flame, 0, 1.6, 0, Math.PI * 0.5, 0, 0, false); g.add(body);
    g.add(mesh(geo('cone', 0.45, 2.6, 8), core, 0, 1.6, 0.2, Math.PI * 0.5, 0, 0, false));
    const gl = sprite('#ff8a2a', 1, 0.45); gl.scale.set(2.6, 2.6, 1); gl.position.y = 1.5; g.add(gl); // a halo, not a screen-filling wedge
    return { len: 2.4, halfW: 0.95, height: 3.2, tick: (t) => { body.rotation.z = Math.sin(t * 20) * 0.08; gl.material.opacity = 0.38 + Math.sin(t * 18) * 0.1; } };
  }
  /** Arjang's thrown spear: a long shaft flying at the rider — change lanes (it cannot be jumped or ducked) */
  buildSpear(g) {
    const shaft = toon('#8a5a2a', { hard: true }), tip = toon('#dfe4ec', { hard: true, em: '#8aa0b0', ei: 0.2 });
    g.add(mesh(geo('cyl', 0.07, 0.07, 3.4, 6), shaft, 0, 1.9, 0, Math.PI / 2, 0, 0, false));
    g.add(mesh(geo('cone', 0.14, 0.5, 6), tip, 0, 1.9, 1.9, Math.PI / 2, 0, 0, false));
    const gl = sprite('#ff9a3c', 1, 0.45); gl.scale.set(2.2, 2.2, 1); gl.position.y = 1.9; g.add(gl);
    return { len: 2.6, halfW: 0.55, height: 3.2, tick: (t) => { gl.material.opacity = 0.35 + Math.sin(t * 14) * 0.12; } };
  }
  /** a falling ember spot (khan 6 event): a small fire patch on the lane — step out of it */
  buildEmber(g) {
    const f = mesh(geo('cone', 0.7, 1.4, 7), toon('#ff7a1a', { em: '#ff4a00', ei: 2.0, hard: true }), 0, 0.7, 0, 0, 0, 0, false); g.add(f);
    const gl = sprite('#ff8a2a', 1, 0.6); gl.scale.set(3, 3, 1); gl.position.y = 0.8; g.add(gl);
    return { len: 1.6, halfW: 0.9, height: 1.0, tick: (t) => { f.scale.y = 0.85 + Math.sin(t * 16) * 0.2; gl.material.opacity = 0.5 + Math.sin(t * 12) * 0.15; } };
  }
  /** a fire whirl crossing the road (khan 3 event): a tall spinning flame that drifts sideways (slot.vx) */
  buildFirewhirl(g) {
    const flame = toon('#ff7a1a', { em: '#ff4a00', ei: 2.2, hard: true }), core = toon('#ffe08a', { em: '#ffb300', ei: 2.5, hard: true });
    const body = mesh(geo('cone', 1.1, 4.2, 8), flame, 0, 2.1, 0, 0, 0, 0, false); g.add(body);
    g.add(mesh(geo('cone', 0.5, 3.2, 8), core, 0, 1.8, 0, 0, 0, 0, false));
    const gl = sprite('#ff8a2a', 1, 0.7); gl.scale.set(5, 6, 1); gl.position.y = 2; g.add(gl);
    return { len: 2.2, halfW: 1.0, height: 3.2, tick: (t) => { body.rotation.y = t * 7; gl.material.opacity = 0.6 + Math.sin(t * 15) * 0.15; } };
  }
  buildBoulder(g) {
    const ms = mesh(geo('cyl', 0.75, 0.75, 0.5, 14), toon('#8a8f98', { hard: true }), 0, 0.7, 0, Math.PI / 2, 0, 0);
    const rim = mesh(geo('tor', 0.72, 0.08, 8, 20), toon('#5a5f68', { hard: true }), 0, 0, 0.26); ms.add(rim); const rim2 = rim.clone(); rim2.position.z = -0.26; ms.add(rim2);
    g.add(ms);
    return { len: 1.4, halfW: 0.95, height: 1.3, tick: (t) => { ms.rotation.x = t * 7; } };
  }
  buildLasso(g, high) {
    const rope = toon('#d9c9a0', { hard: true });
    const y = high ? 2.15 + 0.45 : 0.55;
    for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; g.add(mesh(geo('sph', 0.07, 8, 6), rope, Math.cos(a) * 3.6, y + Math.sin(a) * (high ? 0.5 : 0.45), 0)); }
    g.add(mesh(geo('sph', 0.16, 8, 6), rope, 3.5, y + 0.3, 0.2));
    return { len: 0.9, halfW: 3.6, height: 0.95, bottom: 2.15, top: 3.1 }; // the ring's top is at y≈1.0: a jump started at a reasonable moment clears it
  }
  spawnCoinLine(lane, z, kind) {
    const x = LANES[lane];
    if (kind === 'low') { for (let i = 0; i < 7; i++) { const u = i / 6; this.addCoin(x, 1.0 + Math.sin(u * Math.PI) * 1.9, z + 3.5 - u * 7); } }
    else { for (let i = 0; i < 6; i++) this.addCoin(x, 1.0, z + 2.5 - i * 1.6); }
  }
  addCoin(x, base, z) { const c = this.coins.find((c) => !c.active); if (!c) return; c.active = true; c.x = x; c.base = base; c.y = this.y + base; c.z = z; }
  /** Water drop. Real water never lands where a blocking obstacle (or a jump/duck obstacle) passes the rider at the same moment — mirages may. */
  spawnWater(lane = Math.floor(this.random() * 3), z = -58, mirage = false) {
    const w = this.waters.find((w) => !w.active); if (!w) return;
    if (!mirage) {
      const busy = (l, pad) => this.slots.some((s) => s.active && !s.ghost && !s.timed && !s.hitPlayer && s.lane === l && Math.abs(s.z - z) < s.len / 2 + pad);
      if (busy(lane, 3)) { const alt = [0, 1, 2].filter((l) => !busy(l, 3)); if (alt.length) lane = alt[Math.floor(this.random() * alt.length)]; }
      if (busy(lane, 4)) { const alt = [0, 1, 2].filter((l) => !busy(l, 4)); if (alt.length) lane = alt[Math.floor(this.random() * alt.length)]; }
    }
    w.active = true; w.mirage = mirage; w.x = LANES[lane]; w.z = z;
  }
  spawnTorch(lane, z) { return this.spawnPowerup('torch', lane, z); }
  spawnShade(lane, z) { return this.spawnPowerup('shade', lane, z); }
  spawnPowerup(forceType, forceLane, forceZ) {
    const p = this.pus.find((p) => !p.active);
    if (!p) return null;
    const type = forceType || ['feather', 'mace', 'cup'][Math.floor(this.random() * 3)];
    const b = buildPowerup(type);
    p.group.clear(); p.group.add(b.group); p.inner = b.inner; p.ring = b.ring;
    p.type = type; p.active = true; p.z = forceZ ?? SPAWN_Z - 12; p.x = LANES[forceLane ?? Math.floor(this.random() * 3)]; p.home = false; p.high = false; p.violet = false; p.frag = null; p.spotIndex = -1; p.lit = false;
    p.group.position.set(p.x, 0, p.z); p.group.visible = true;
    p.finale = false;
    return p;
  }

  // ------------------------------------------------------------------ actors & camera
  animateActors(dt) {
    const running = this.state === 'running';
    // The home showcase (and the blessing sheet opened from it) shows Rostam alone: the chaser and every trial actor stay
    // hidden until a run starts — selectBlessing() brings the Div in with its run-start reveal (divMode 'near').
    const showcase = this.state === 'menu' || (this.state === 'blessingSelect' && !this.midRun);
    this.div.group.visible = !showcase;
    if (showcase) for (const k in this.actors) this.actors[k].group.visible = false;
    const inv = this.invT > 0, grace = this.graceT > 0;
    const lowFlash = this.store.data.settings.lowFlash;
    const aura = inv ? (lowFlash ? 0.18 : 0.32) : grace ? (Math.sin(this.t * 28) > 0 ? 0.28 : 0.04) : 0;
    const dying = this.state === 'dying' ? Math.min(1, this.dieT / 0.6) : 0;
    if (this.state !== 'over' && this.state !== 'victory') {
      animateHero(this.hero, this.t, dt, {
        speed: this.state === 'menu' ? 6 : this.speed, grounded: this.grounded, vy: this.vy, duck: this.duckAmt,
        lean: LANES[this.lane] - this.x, inv: inv || this.state === 'victory', stumble: this.stumbleT > 0 ? this.stumbleT : 0, aura, flying: this.fly > 0, dying,
        react: this.reactT > 0 ? this.reactKind : '', reactT: this.reactT,
        act: this.feel && this.feel.chain ? Object.assign(this._act, { kind: this.feel.chain.kind, w: windupK(this.feel.chain), s: strikeK(this.feel.chain) }) : null,
      });
      this.hero.group.position.set(this.x, this.y, 0);
    }
    const targetZ = this.divMode === 'near' ? 1.7 : this.divMode === 'catch' ? 0.9 : 16;
    this.divZ += (targetZ - this.divZ) * Math.min(1, dt * (this.divMode === 'catch' ? 9 : 3.5));
    this.div.group.position.z = this.divZ;
    const sideX = this.lane === 0 ? 3.7 : -3.7;
    this.divSide += ((this.divMode === 'catch' ? 0 : sideX) - this.divSide) * Math.min(1, dt * 4);
    this.div.group.position.x += (this.x + this.divSide - this.div.group.position.x) * Math.min(1, dt * 6);
    animateDiv(this.div, dt, { cadence: this.divMode === 'far' ? 10 : 8 + this.speed * 0.25, raise: this.divMode === 'catch' ? 1.4 : 0, lunge: this.divMode === 'catch' ? 0.35 : 0 });
    // Simorgh flies beside the hero during flight (never blocking the view ahead)
    const showBird = this.fly > 0 || this.descending;
    this.simorgh.group.visible = showBird;
    if (showBird) { animateSimorgh(this.simorgh, this.t); const sx = this.lane === 0 ? 3.4 : -3.4; this.simorgh.group.position.x += ((this.x * 0.5 + sx) - this.simorgh.group.position.x) * Math.min(1, dt * 3); this.simorgh.group.position.y = this.y - 0.9 + Math.sin(this.t * 2) * 0.2; this.simorgh.group.position.z = -2.5; this.simorgh.group.rotation.y = sx > 0 ? -0.25 : 0.25; }
    if (this.sheep.group.visible) animateSheep(this.sheep, this.t);
  }

  updateCamera(dt) {
    let px, py, pz, lx, ly, lz, fov;
    if (this._camOverride) { [px, py, pz, lx, ly, lz, fov] = this._camOverride; this.camPos.set(px, py, pz); this.camLook.set(lx, ly, lz); this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook); this.camera.fov = fov; this.camera.updateProjectionMatrix(); return; }
    const portrait = this.camera.aspect < 1;
    if (this.state === 'menu') {
      // hero showcase: a slow drift on the front-right three-quarter, hero framed slightly above the centre
      const a = Math.PI - 0.55 + Math.sin(this.t * 0.17) * 0.18, r = portrait ? 9.6 : 9.4; // front-right three-quarter, sized for the home layout's showcase band
      px = Math.sin(a) * r; py = 1.7 + Math.sin(this.t * 0.11) * 0.12; pz = Math.cos(a) * r;
      lx = 0; ly = 1.5; lz = 0; fov = portrait ? 36 : 34;
    } else if (this.state === 'dying' || this.state === 'over' || this.state === 'reviving') {
      px = this.x * 0.5 + 2.9; py = 2.5; pz = 5.4; lx = this.x; ly = 1.3; lz = 0.6; fov = portrait ? 56 : 60;
    } else if (this.state === 'victory') {
      const a = -0.8 + this.victoryT * 0.45; px = this.x + Math.sin(a) * 4.8; py = 2.2; pz = Math.cos(a) * 4.8; lx = this.x; ly = 1.7; lz = 0; fov = portrait ? 54 : 58;
    } else {
      // chase cam: low and close so the hero fills the lower third and the road vanishes high
      const off = portrait ? 0.7 : 0.95;
      px = this.x * 0.42 + off; py = 3.35 + this.y * 0.35 - this.camDip * 0.5; pz = (portrait ? 6.6 : 7.0) + Math.max(0, this.speed - 14) * 0.03;
      lx = this.x * 0.5 + off * 0.3; ly = 1.55 + this.y * 0.8; lz = -13;
      fov = (portrait ? 66 : 60) + (this.store.data.settings.dynFov && !this.reducedMotion ? Math.max(0, this.speed - 15) * 0.3 : 0);
    }
    if (this.camDip > 0) this.camDip = Math.max(0, this.camDip - dt * 0.9);
    // home layout: the showcase sits between the top bar and the campaign strip (portrait) / left of the dock (landscape)
    if (this.state === 'menu' && !this._camOverride) {
      const w = this.vw, h = this.vh, ox = portrait ? 0 : Math.round(w * 0.05), oy = Math.round(h * (portrait ? 0.12 : 0.05));
      const v = this._viewOff;
      if (!v || v[0] !== w || v[1] !== h || v[2] !== ox || v[3] !== oy) { this.camera.setViewOffset(w, h, ox, oy, w, h); this._viewOff = [w, h, ox, oy]; }
    } else if (this._viewOff) { this.camera.clearViewOffset(); this._viewOff = null; }
    const kk = Math.min(1, dt * (this.state === 'menu' ? 2.5 : 5));
    _v.set(px, py, pz); this.camPos.lerp(_v, kk);
    _v.set(lx, ly, lz); this.camLook.lerp(_v, kk);
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const s = (this.store.data.settings.shake && !this.reducedMotion) ? this.shake * this.shake * 0.35 : 0;
    this.camera.position.set(this.camPos.x + (Math.random() - 0.5) * s, this.camPos.y + (Math.random() - 0.5) * s, this.camPos.z);
    this.camera.lookAt(this.camLook);
    // steering: a hint of roll toward the lane being taken
    this.camRoll += (((this.state === 'running' && !this.reducedMotion) ? (this.x - LANES[this.lane]) * 0.045 : 0) - this.camRoll) * Math.min(1, dt * 6);
    if (Math.abs(this.camRoll) > 1e-4) this.camera.rotateZ(this.camRoll);
    this.fov += (fov - this.fov) * Math.min(1, dt * 3);
    if (Math.abs(this.camera.fov - this.fov) > 0.05) { this.camera.fov = this.fov; this.camera.updateProjectionMatrix(); }
  }

  // ------------------------------------------------------------------ skins
  applySkin() { if (this.hero) setHeroSkin(this.hero, this.store.data.skins.active || 'classic'); }
}

/** combineInto: merge a blessing's effect into an existing bag (same rules as combineEffects). */
function combineInto(eff, blessing) {
  if (!blessing?.effect) return eff;
  for (const k of Object.keys(blessing.effect)) {
    const v = blessing.effect[k];
    if (k === 'coinMultiplier') eff.coinMultiplier *= v;
    else if (k === 'guardCharges' || k === 'freeRevive' || k === 'safeLaneHint') eff[k] = Math.max(eff[k], v);
    else eff[k] += v;
  }
  return eff;
}
