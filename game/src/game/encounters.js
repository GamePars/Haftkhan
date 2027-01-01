/**
 * Per-khan encounter directors (2.3 redesign — docs/design/GAMEPLAY_2.3.md §2). Each director drives the *gameplay* of
 * one boss fight on top of the pure state machine in boss-rules.js: telegraphs, spawns, timed windows, the khan's
 * signature mechanic, the action chain (feel.js) and the scripted finisher.
 * They only talk to the Game through a small surface: spawnObstacle / spawnWater / telegraph / coachOnce / actor /
 * animateActor / weak / launchChain / progressBoss / showWindowPrompt / revealReal / smokeAt / audio / world — so the
 * rules stay testable without them (test/run-systems.test.js drives them with a mock).
 */
import { LANES } from './spawner.js';
import { currentPhase, openWindow, consumeWindow, ackPhaseChange, recordMistake } from './boss-rules.js';

const LANE_NAME = ['چپ', 'میانه', 'راست'];

const rnd = (g, n) => Math.floor(g.random() * n);
const phaseOf = (enc) => currentPhase(enc)?.id || '';
const wave = (enc) => (enc.extra.wave = (enc.extra.wave || 0) + 1);

/** Shared per-frame bookkeeping: a phase change resets the attack cycle and fires the phase feedback once. */
function tickPhase(g, enc) {
  if (!ackPhaseChange(enc)) return false;
  enc.charging = false; enc.warned = false; enc.chargeT = 0; enc.next = enc.def.phases[enc.phaseIndex].id === 'finale' ? 3.0 : 1.6; // the last wave clears the road first enc.extra.pounce = null; enc.attackLane = undefined;
  g.weakOn('dragon', false); g.weakOn('olad', false); g.weakOn('arjang', false); g.weakOn('lion', false);
  if (g.windowPrompt) g.hideWindowPrompt();
  g.onPhaseChange(enc);
  return true;
}

export const DIRECTORS = {
  // ---------------------------------------------------------------- خان اول — شیرِ بیشه (Rakhsh kills the lion)
  lion: {
    start(g, enc) {
      const a = g.actor('lion'); a.group.visible = true; a.group.position.set(7.2, 0, -16); a.group.rotation.set(0, -Math.PI / 2, 0);
      g.weak('lion', 'body', 0, 1.15, 0.4, '#ffd34d', 1.8);
      enc.next = 1.4; enc.extra.pounce = null; enc.extra.feinted = 0;
    },
    update(g, enc, dt) {
      tickPhase(g, enc);
      const a = g.actor('lion'), ph = phaseOf(enc), warn = g.effects.warningSeconds;
      if (ph === 'ambush' || ph === 'stalk') {
        const stalk = ph === 'stalk';
        g.animateActor('lion', dt, { run: enc.charging, crouch: enc.next < (0.7 + warn) && !enc.charging });
        if (!enc.warned && enc.next <= 0.9 + warn) {
          enc.warned = true; enc.attackLane = rnd(g, 3);
          g.telegraph([enc.attackLane], null, (stalk ? 1.9 : 1.6) + warn, 'lion');
          g.coachOnce('trial_lion', { gesture: 'sides', title: 'رخش هشدار می‌دهد', sub: 'مسیرِ نشانه‌دار را خالی بگذار', }, 2.6, 1.4);
          if (stalk) g.coachOnce('trial_stalk', { gesture: 'sides', title: 'شیر فریب می‌دهد', sub: 'نشانه جابه‌جا می‌شود — به نشانهٔ تازه برو' }, 2.6, 1.4);
          g.platform.event('boss_warning', { zone: 0, lane: enc.attackLane, feint: stalk && !enc.extra.feinted });
        }
        if (enc.next <= 0 && !enc.charging) {
          enc.charging = true; enc.chargeT = 1.4; g.audio.play('roar');
          const lane = enc.attackLane ?? rnd(g, 3);
          const s = g.spawnObstacle('charger', lane, -36, { model: 'lion', vz: stalk ? 12.5 : 11, zone: 0, bossAttack: true, challengeEvent: 'clean_evasion', wave: wave(enc) });
          // the stalk phase: the first charge is a feint — the lion re-aims once mid-charge and Rakhsh re-marks the lane
          if (stalk && !enc.extra.feinted) { enc.extra.feinted = 1; s.feint = { at: -27, to: lane === 2 ? 1 : lane + 1, done: false }; }
          a.group.visible = false; enc.attacks = (enc.attacks || 0) + 1;
        }
        if (enc.charging) { enc.chargeT -= dt; if (enc.chargeT <= 0) { enc.charging = false; enc.warned = false; enc.attackLane = undefined; enc.next = (stalk ? 1.3 : 1.5) + g.random() * 0.8; a.group.visible = true; } }
      for (const s of g.slots) if (s.active && s.feint && !s.feint.done && s.z > s.feint.at) { s.feint.done = true; s.lane = s.feint.to; s.x = LANES[s.feint.to]; s.group.position.x = s.x; g.telegraph([s.feint.to], null, 1.0 + warn, 'lion'); g.rakhshReact('warn'); g.platform.event('boss_warning', { zone: 0, lane: s.feint.to, feint: true }); }
      } else if (ph === 'aid') {
        g.animateActor('lion', dt, { run: false, crouch: true });
        const p = enc.extra.pounce;
        if (p && !p.active && !p.struck) { enc.extra.pounce = null; enc.next = 1.4; } // pounce removed without a successful aid → try again
        if (!enc.extra.pounce && enc.next <= 0) {
          enc.extra.pounce = g.spawnObstacle('pounce', g.lane, -34, { zone: 0, bossAttack: true, timed: 'aid', vz: 2 });
          a.group.visible = false; g.audio.play('roar'); g.weakOn('lion', true); // the lion's flank glows: the target of Rakhsh's strike
          g.coachOnce('trial_aid', { gesture: 'tap', title: 'شیر به رخش می‌جهد', sub: 'چون «یاری رخش!» روشن شد، لمس کن' }, 2.8, 1.4);
        }
        if (enc.windows.aid > 0) g.weakOn('lion', true);
      }
    },
    onPass(g, enc, slot) {
      if (slot.kind === 'full' && slot.challengeEvent === 'clean_evasion' && (phaseOf(enc) === 'ambush' || phaseOf(enc) === 'stalk') && !slot.hitPlayer) g.progressBoss('clean_evasion', slot);
    },
    cleanup(g) { g.actor('lion').group.visible = false; g.weakOn('lion', false); },
    /** Rakhsh's hooves have landed: the lion reels back and turns to black smoke */
    finisher(g, b, k, dt) {
      const a = g.actor('lion'); a.group.visible = k < 0.55; a.group.rotation.set(0, -Math.PI / 2, 0);
      if (k < 0.55) { a.group.position.set(2.6 - k * 2, 0, -8 - k * 3); g.animateActor('lion', dt, { run: false, crouch: false }); }
      if (k > 0.5 && !g._lionSmoke) { g._lionSmoke = true; g.smokeAt(a.group.position, 3); g._tmp.copy(a.group.position); g._tmp.y += 1; g.impactAt(g._tmp, false, '#ffb347'); }
      if (k >= 1) g._lionSmoke = false;
    },
  },

  // ---------------------------------------------------------------- خان دوم — تشنگی (the sheep leads to the spring)
  thirst: {
    start(g, enc) { g.thirst = 100; g.thirstActive = true; enc.next = 0.8; enc.extra.sheepT = 0; enc.extra.forks = 0; enc.extra.mode = 'drops'; enc.extra.drops = 0; enc.extra.shadeT = 0; g.sheep.group.visible = false; },
    update(g, enc, dt) {
      const ex = enc.extra;
      // the guide sheep runs ahead toward the real drop / down the right fork (میش راهنما)
      if (ex.sheepT > 0) {
        ex.sheepT -= dt;
        const k = Math.max(0, ex.sheepT / ex.sheepDur);
        g.sheep.group.position.z = ex.sheepFrom + (1 - k) * ex.sheepLen; g.sheep.group.position.x = LANES[ex.sheepLane];
        if (ex.sheepT <= 0) g.sheep.group.visible = false;
      }
      // a shade spot (سایهٔ سرو) cools Rakhsh while he rides under it
      if (ex.shadeT > 0) { ex.shadeT -= dt; g.thirst = Math.min(100, g.thirst + dt * 6); }
      // a missed fork is offered again instead of leaving the rider to time out: once both of its drops have passed, the sheep returns
      if (ex.mode === 'wait' && !g.waters.some((w) => w.active && w.z < 2)) { ex.mode = 'fork'; enc.next = 1.0; g.softNote('میش دوباره راهِ چشمه را نشان می‌دهد'); }
      if (enc.next > 0) return;
      if (ex.mode === 'drops') { // plain drops between the forks: real vs mirage, the sheep points at the real one
        enc.next = 0.95 + g.random() * 0.45;
        const real = g.random() < 0.6, lane = rnd(g, 3);
        g.spawnWater(lane, -62, !real);
        if (real) { g.sheep.group.visible = true; g.sheep.group.position.set(LANES[lane], 0, -44); ex.sheepT = ex.sheepDur = 1.6; ex.sheepLane = lane; ex.sheepFrom = -44; ex.sheepLen = 22; }
        ex.drops = (ex.drops || 0) + 1;
        if (ex.drops >= 2) { ex.mode = 'fork'; enc.next = 1.6; }
      } else if (ex.mode === 'fork') {
        // a fork: two lanes, the sheep takes the right one; the wrong lane holds a mirage, the right one the real drop
        const lane = rnd(g, 3), other = lane === 1 ? (g.random() < 0.5 ? 0 : 2) : 1;
        ex.forkLane = lane; ex.forkOther = other; ex.mode = 'wait'; enc.next = 99;
        g.telegraph([other], lane, 3.6, 'mirage');
        g.sheep.group.visible = true; g.sheep.group.position.set(LANES[lane], 0, -62); ex.sheepT = ex.sheepDur = 3.2; ex.sheepLane = lane; ex.sheepFrom = -62; ex.sheepLen = 30;
        g.spawnWater(lane, -36, false); g.spawnWater(other, -36, true);
        g.audio.play('event'); g.coachOnce('trial_fork', { gesture: 'sides', title: 'دوراهیِ کویر', sub: 'میش راه چشمه را می‌داند — مسیرِ فیروزه‌ای' }, 2.8, 1.4);
        ex.forks++; g.platform.event('boss_fork', { zone: 1, lane, forks: ex.forks });
        // a shade cypress after every fork
        g.spawnShade(rnd(g, 3), -12);
      }
    },
    /** a real drop taken during a fork closes the fork */
    /** a real drop taken during a fork closes the fork */
    onWater(g, enc, real) {
      if (real && enc.extra.mode === 'wait') { enc.extra.mode = 'drops'; enc.extra.drops = 0; enc.next = 1.4; g.sheep.group.visible = false; enc.extra.sheepT = 0; }
    },
    onShade(g, enc) { enc.extra.shadeT = 3; g.audio.play('shield'); g.platform.event('shade', { zone: 1 }); g.softNote('سایهٔ سرو — رخش خنک شد'); },
    onPass() {},
    cleanup(g) { g.thirstActive = false; g.sheep.group.visible = false; },
    finisher(g, b, k) { if (k > 0.3 && !g._springBurst) { g._springBurst = true; g._tmp.set(g.x, 1.2, -5); g.impactAt(g._tmp, true, '#7be0ff'); g.audio.play('water'); g.thirst = 100; } if (k >= 1) g._springBurst = false; },
  },

  // ---------------------------------------------------------------- خان سوم — اژدها (fire, dive, counter on the shoulder)
  dragon: {
    start(g, enc) {
      g.world.setMood('dark', 0.62); const a = g.actor('dragon'); a.group.visible = true; a.group.position.set(0, 5.2, -24); a.group.rotation.set(0, 0, 0);
      g.weak('dragon', 'neck_1', 1.15, 0.1, 0.2, '#ffb347', 2.8); enc.next = 1.6; enc.extra.dives = 0;
    },
    update(g, enc, dt) {
      tickPhase(g, enc);
      const a = g.actor('dragon'), ph = phaseOf(enc), fast = ph !== 'ambush', enraged = ph === 'counter';
      const charge = enc.charging ? Math.min(1, 1 - enc.next / (fast ? 1.0 : 1.5)) : 0;
      const diving = fast && enc.charging && charge > 0.35;
      g.animateActor('dragon', dt, { open: enc.charging && !diving, charge, dive: diving });
      // the dragon rears up high, then dives toward the attacked lane
      const ty = diving ? 1.4 : 5.2 + Math.sin(g.t * 0.8) * 0.2;
      a.group.position.y += (ty - a.group.position.y) * Math.min(1, dt * (diving ? 5 : 2.2));
      a.group.position.x += (LANES[enc.lane ?? 1] - a.group.position.x) * Math.min(1, dt * (diving ? 6 : 2));
      a.group.position.z += ((diving ? -13 : -24) - a.group.position.z) * Math.min(1, dt * (diving ? 5 : 1.5));
      if (!enc.charging) {
        if (enc.next <= 0) { enc.charging = true; enc.next = fast ? 1.0 : 1.5; enc.lane = rnd(g, 3); enc.warned = false; enc.extra.kind = enraged ? ((enc.attacks || 0) % 2 === 0 ? 'dive' : 'fire') : fast ? 'dive' : 'fire'; } // enraged: dive and fire alternate
      } else {
        if (!enc.warned && enc.next <= (fast ? 1.0 : 1.4)) {
          enc.warned = true; g.telegraph([enc.lane], null, enraged ? 1.25 : 1.5, 'fire'); g.audio.play('magic');
          if (enraged) g.coachOnce('trial_counter', { gesture: 'tap', title: 'اژدها خشمگین شد', sub: 'پس از گذرِ پاک، «اکنون بزن!» را لمس کن' }, 2.8, 1.4);
          else if (ph === 'fire') g.coachOnce('trial_dive', { gesture: 'sides', title: 'اژدها شیرجه می‌زند', sub: 'از مسیرِ سرخ‌شده بیرون برو' }, 2.6, 1.4);
          else g.coachOnce('trial_fire', { gesture: 'sides', title: 'اژدها آتش می‌دمد', sub: 'از مسیرِ سرخ‌شده بیرون برو' }, 2.6, 1.4);
        }
        if (enc.next <= 0) {
          enc.charging = false; enc.next = (enraged ? 2.3 : 2.0) + g.random() * 0.6;
          const kind = enc.extra.kind;
          if (kind === 'dive') { enc.extra.dives++; g.spawnObstacle('dive', enc.lane, -30, { zone: 2, bossAttack: true, challengeEvent: 'clean_evasion', wave: wave(enc), vz: 6 }); g.audio.play('fire'); }
          else { g.spawnObstacle('fire', enc.lane, -30, { zone: 2, bossAttack: true, challengeEvent: 'clean_evasion', wave: wave(enc) }); g.audio.play('fire'); }
          enc.attacks = (enc.attacks || 0) + 1;
        }
      }
      if (enraged) g.weakOn('dragon', enc.windows.counter > 0); // the shoulder spot glows exactly while the window lives
    },
    onPass(g, enc, slot) {
      if (slot.challengeEvent !== 'clean_evasion') return;
      if (slot.hitPlayer) return; // only a clean pass opens the counter
      if (phaseOf(enc) === 'counter') {
        if (slot.dive && openWindow(enc, 'counter', 1.15 + g.effects.windowBonus - 0.15)) { g.showWindowPrompt('counter'); g.weakOn('dragon', true); g.audio.play('weakpoint'); g.platform.event('boss_counter_window', { zone: 2 }); }
      } else g.progressBoss('clean_evasion', slot);
    },
    onTap(g, enc) {
      if (phaseOf(enc) !== 'counter') return false;
      if (!consumeWindow(enc, 'counter')) return false;
      const grade = g.gradeFor('counter');
      g.hideWindowPrompt(); g.weakOn('dragon', false); g.platform.haptic(18);
      const a = g.actor('dragon');
      // the full action chain: Rostam winds up → the mace bolt flies to the shoulder → impact → the dragon flinches
      g.launchChain('mace', { grade, target: a.weak, color: '#ffb347', onImpact: () => { g.progressBoss('clean_counter'); } });
      return true;
    },
    cleanup(g) { g.world.setMood('normal'); g.actor('dragon').group.visible = false; g.weakOn('dragon', false); },
    /** Rakhsh rears and tears the shoulder (sh7#40–41): the dragon reels, then dissolves into black smoke */
    finisher(g, b, k, dt) {
      const a = g.actor('dragon'); a.group.visible = k < 0.7;
      g.animateActor('dragon', dt, { open: false, charge: 0, dive: false, hurt: k < 0.6 });
      a.group.position.y += ((k < 0.5 ? 1.2 : 2.2 + k * 3) - a.group.position.y) * Math.min(1, dt * 4);
      a.group.position.z += (-9 - a.group.position.z) * Math.min(1, dt * 4);
      if (k > 0.1 && k < 0.5 && g.t % 0.1 < dt * 1.5) { g._tmp.set(a.group.position.x + 1, a.group.position.y + 1.2, a.group.position.z); g.impactAt(g._tmp, false, '#ffb347'); }
      if (k > 0.62 && !g._dragonSmoke) { g._dragonSmoke = true; g.smokeAt(a.group.position, 5); }
      if (k >= 1) g._dragonSmoke = false;
    },
  },

  // ---------------------------------------------------------------- خان چهارم — زنِ جادو (illusions vs the real)
  witch: {
    start(g, enc) { const a = g.actor('witch'); a.group.visible = true; a.group.position.set(6.2, 0, -13); a.group.rotation.set(0, -Math.PI / 2, 0); enc.next = 1.3; enc.extra.revealCd = 0; enc.extra.waveOpen = false; g.coachOnce('trial_witch', { gesture: 'tap', title: 'توهم از واقعی', sub: 'لمس کن تا نامِ یزدان توهم را آشکار کند' }, 2.8, 1.4); },
    update(g, enc, dt) {
      tickPhase(g, enc);
      const a = g.actor('witch'), ph = phaseOf(enc);
      g.animateActor('witch', dt, { cast: enc.charging, revealed: ph !== 'veil' });
      if (a.group.position.z > -14.5 && ph !== 'veil') a.group.position.z -= dt * 0.6; // she closes in once unmasked
      enc.extra.revealCd = Math.max(0, (enc.extra.revealCd || 0) - dt);
      if (enc.charging) { enc.chargeT -= dt; if (enc.chargeT <= 0) enc.charging = false; }
      // moving veils (phase 3): the real obstacle shifts lane once at 30 m
      for (const s of g.slots) if (s.active && s.shift && !s.shift.done && s.z > s.shift.at) { s.shift.done = true; const to = s.shift.to; s.lane = to; s.x = LANES[to]; s.group.position.x = s.x; if (s.marker) s.marker.visible = false; g.audio.play('magic'); g.telegraph([to], null, 1.0, 'veil'); }
      if (enc.next > 0 || enc.charging) return;
      enc.charging = true; enc.chargeT = 0.6; enc.next = (ph === 'veils' ? 1.6 : ph === 'revealed' ? 1.8 : 2.0) + g.random() * 0.6;
      // one real obstacle and illusions: an illusion is always adjacent, so the player never has to cross the real one
      const realLane = rnd(g, 3); const kinds = ['low', 'high', 'full']; const kind = kinds[rnd(g, 3)];
      const w = wave(enc);
      const real = g.spawnObstacle(kind, realLane, -44, { zone: 3, bossAttack: true, challengeEvent: 'real_obstacle', wave: w });
      if (ph === 'veils') real.shift = { at: -30, to: realLane === 2 ? 1 : realLane + 1, done: false };
      const ghostLanes = ph === 'veil' ? [0, 1, 2].filter((l) => l !== realLane) : ph === 'revealed' ? [0, 1, 2].filter((l) => l !== realLane).concat([realLane]) : [0, 1, 2];
      for (const l of ghostLanes) { const gh = g.spawnObstacle('ghost', l, -44, { zone: 3, ghostKind: ph === 'veils' ? kinds[(kinds.indexOf(kind) + 1) % 3] : kind, bossAttack: true, wave: w }); if (ph === 'veils' && l !== realLane) gh.shift = { at: -30, to: l === 2 ? 1 : l + 1, done: false }; }
      g.audio.play('magic'); enc.attacks = (enc.attacks || 0) + 1;
      if (ph === 'revealed') g.coachOnce('trial_double', { gesture: 'tap', title: 'توهمِ دوگانه', sub: 'هر سه مسیر پُر است؛ نامِ یزدان کمک می‌کند' }, 2.6, 1.4);
      if (ph === 'veils') g.coachOnce('trial_veils', { gesture: 'sides', title: 'پرده‌های روان', sub: 'مانعِ واقعی جابه‌جا می‌شود — دنبالش برو' }, 2.6, 1.4);
    },
    onPass(g, enc, slot) {
      // the wave counts when the rider went through an illusion (stayed out of the real lane) — the real slot is the wave's anchor
      if (!slot.bossAttack || slot.ghost || slot.challengeEvent !== 'real_obstacle') return;
      if (enc.extra.countedWave === slot.wave) return;
      enc.extra.countedWave = slot.wave;
      if (!slot.hitPlayer && phaseOf(enc)) g.progressBoss('true_illusion', slot);
    },
    onTap(g, enc) {
      if ((enc.extra.revealCd || 0) > 0) return false; // the HUD ability ring shows the cooldown
      enc.extra.revealCd = phaseOf(enc) === 'veils' ? 3 : 4;
      // the chain: Rostam throws both arms up, a light ring expands, the illusions shatter
      g.launchChain('light', { grade: 'perfect', color: '#c77dff', onImpact: () => { g.revealReal(); } });
      g.audio.play('reveal'); g.platform.event('rakhsh_skill_use', { skill: 'reveal' });
      g.coachOnce('trial_reveal', { gesture: 'tap', title: 'نامِ یزدان', sub: 'توهم می‌گریزد — واقعی روشن می‌شود' }, 2.6, 1.4); return true;
    },
    cleanup(g) { g.actor('witch').group.visible = false; },
    /** Rostam's dagger (sh8#29): the hag flinches and turns to black smoke */
    finisher(g, b, k, dt) {
      const a = g.actor('witch'); a.group.visible = k < 0.6; a.group.position.z = -9;
      g.animateActor('witch', dt, { cast: false, revealed: true });
      if (k > 0.25 && k < 0.4 && !g._witchHit) { g._witchHit = true; g.launchChain('dagger', { grade: 'perfect', target: a.root, offset: { x: 0, y: 1.6, z: 0 }, color: '#dfe8ff', onImpact: () => { g.flinch(a, true); } }); }
      if (k > 0.55 && !g._witchSmoke) { g._witchSmoke = true; g.smokeAt(a.group.position, 3.5); }
      if (k >= 1) { g._witchHit = false; g._witchSmoke = false; }
    },
  },

  // ---------------------------------------------------------------- خان پنجم — اولاد (lassos and the two-stage capture)
  olad: {
    start(g, enc) { const a = g.actor('olad'); a.group.visible = true; a.group.position.set(7.2, 0, -14); a.group.rotation.set(0, -Math.PI / 2, 0); g.weak('olad', 'body', 0, 0.6, 0.6, '#ffd34d', 1.7); enc.next = 1.4; },
    update(g, enc, dt) {
      tickPhase(g, enc);
      const a = g.actor('olad'), ph = phaseOf(enc);
      g.animateActor('olad', dt, { swing: enc.charging, struggle: enc.extra.struggle > 0 });
      if (enc.charging) { enc.chargeT -= dt; if (enc.chargeT <= 0) enc.charging = false; }
      if (enc.extra.struggle > 0) { enc.extra.struggle -= dt; a.group.position.x += (5.6 - a.group.position.x) * Math.min(1, dt * 3); if (enc.extra.struggle <= 0 && !enc.extra.struggleDone) { enc.extra.struggleDone = true; enc.next = 0.1; } }
      if (ph === 'lasso') {
        if (enc.next <= 0 && !enc.charging) {
          enc.next = 2.1 + g.random() * 0.6; enc.charging = true; enc.chargeT = 0.9;
          g.spawnObstacle(g.random() < 0.5 ? 'lassoLow' : 'lassoHigh', 1, -44, { zone: 4, bossAttack: true, challengeEvent: 'lasso_evaded', wave: wave(enc) });
          g.audio.play('whoosh'); g.telegraph([1], null, 1.5, 'lasso'); enc.attacks = (enc.attacks || 0) + 1; // the middle lane rings in Olad's colour: jump or duck
        }
      } else if (ph === 'lasso2') {
        if (enc.next <= 0 && !enc.charging) {
          enc.next = 2.4 + g.random() * 0.5; enc.charging = true; enc.chargeT = 1.1;
          const first = g.random() < 0.5 ? 'lassoLow' : 'lassoHigh', second = first === 'lassoLow' ? 'lassoHigh' : 'lassoLow'; const w = wave(enc);
          g.spawnObstacle(first, 1, -44, { zone: 4, bossAttack: true, challengeEvent: 'lasso_evaded', wave: w });
          g.spawnObstacle(second, 1, -44 - Math.max(9, g.speed * 0.85), { zone: 4, bossAttack: true, challengeEvent: 'lasso_evaded', wave: w, second: true });
          g.audio.play('whoosh'); g.telegraph([1], null, 1.5, 'lasso'); enc.attacks = (enc.attacks || 0) + 1;
          g.coachOnce('trial_lasso2', { gesture: 'down', title: 'کمندِ دوتایی', sub: 'بپر، سپس بی‌درنگ خم شو' }, 2.6, 1.4);
        }
      } else if (ph === 'capture') {
        a.group.position.z += (-9 - a.group.position.z) * Math.min(1, dt * 2); // Olad rides close enough to be caught
        if (!(enc.windows.capture > 0) && !(enc.extra.struggle > 0)) {
          if (enc.next <= 0) { enc.next = 2.6; openWindow(enc, 'capture', 1.1 + g.effects.windowBonus + (g.relicEff?.captureBonus || 0)); g.showWindowPrompt('capture'); g.weakOn('olad', true); g.coachOnce('trial_capture', { gesture: 'tap', title: 'کمندِ رستم', sub: enc.progress === 0 ? 'چون «کمند!» روشن شد، لمس کن' : 'اولاد می‌کوشد بگریزد — کمند را محکم کن!', }, 2.6, 1.4); }
        }
        if (!(enc.windows.capture > 0)) g.weakOn('olad', false);
      }
    },
    onPass(g, enc, slot) { if (slot.challengeEvent === 'lasso_evaded' && (phaseOf(enc) === 'lasso' || phaseOf(enc) === 'lasso2')) g.progressBoss('lasso_evaded', slot); },
    onTap(g, enc) {
      if (phaseOf(enc) !== 'capture' || !consumeWindow(enc, 'capture')) return false;
      const grade = g.gradeFor('capture');
      g.hideWindowPrompt(); g.weakOn('olad', false); g.platform.haptic(18);
      const a = g.actor('olad');
      // the chain: Rostam whirls and throws the lasso; it flies to Olad's chest, he flinches and is wrapped
      g.launchChain('lasso', { grade, target: a.weak, color: '#e0b05a', onImpact: () => { g.ropeT = 0.9; g.progressBoss('lasso_capture'); if (enc.status === 'active') { enc.extra.struggle = 1.3; enc.extra.struggleDone = false; } } });
      return true;
    },
    cleanup(g) { g.actor('olad').group.visible = false; g.weakOn('olad', false); g.ropeT = 0; },
    /** Olad gives up (he is bound, not harmed — sh9#93) and points the way: a soft gold ring, no smoke */
    finisher(g, b, k, dt) {
      const a = g.actor('olad'); a.group.visible = true; a.group.position.z += (-8 - a.group.position.z) * Math.min(1, dt * 3);
      g.animateActor('olad', dt, { swing: false, struggle: false, bound: k > 0.3 });
      if (k > 0.35 && !g._oladRing) { g._oladRing = true; g.spawnRing({ x: a.group.position.x, y: 1.4, z: a.group.position.z }, '#ffd873', 3, 0.6); g.audio.play('capture'); }
      if (k >= 1) g._oladRing = false;
    },
  },

  // ---------------------------------------------------------------- خان ششم — ارژنگ دیو (army, duel, spears)
  arjang: {
    start(g, enc) { const a = g.actor('arjang'); a.group.visible = true; a.group.position.set(7.2, 0, -16); a.group.rotation.set(0, -Math.PI / 2, 0); g.weak('arjang', 'body', 0, 0.9, 0.7, '#ff9a3c', 1.9); enc.next = 1.5; enc.extra.morale = 3; },
    update(g, enc, dt) {
      tickPhase(g, enc);
      const a = g.actor('arjang'), ph = phaseOf(enc);
      g.animateActor('arjang', dt, { run: enc.charging, tired: ph === 'spears' });
      if (ph === 'duel') g.weakOn('arjang', enc.windows.counter > 0);
      if (enc.charging) { enc.chargeT -= dt; if (enc.chargeT <= 0) { enc.charging = false; enc.next = ph === 'duel' ? 2.6 : 1.4; a.group.visible = ph !== 'army'; } }
      if (enc.next > 0 || enc.charging) return;
      const w = wave(enc);
      if (ph === 'army') {
        const open = rnd(g, 3); const lanes = [0, 1, 2].filter((l) => l !== open);
        g.telegraph(lanes, open, 2.2, 'army'); g.audio.play('roar');
        g.coachOnce('trial_army', { gesture: 'sides', title: 'سپاه می‌تازد', sub: 'مسیرِ فیروزه‌ای برو — شکافِ سپاه همانجاست' }, 2.6, 1.4);
        // morale: each clean gap thins the army (fewer, slower chargers)
        const per = enc.extra.morale; const vz = 9 + per;
        for (const l of lanes) for (let i = 0; i < per; i++) g.spawnObstacle('charger', l, -38 - i * 7, { model: 'soldier', vz, zone: 5, bossAttack: true, challengeEvent: 'clean_charge', wave: w });
        enc.charging = true; enc.chargeT = 1.2; a.group.visible = false;
      } else if (ph === 'duel') {
        const lane = rnd(g, 3);
        g.telegraph([lane], null, 1.6, 'army'); g.audio.play('roar');
        g.coachOnce('trial_duel', { gesture: 'sides', title: 'یورشِ ارژنگ', sub: 'از مسیرش بیرون برو؛ پس از گذرِ او بزن' }, 2.6, 1.4);
        g.spawnObstacle('charger', lane, -36, { model: 'arjang', vz: 13, zone: 5, bossAttack: true, challengeEvent: 'clean_charge', wave: w, duel: true });
        enc.charging = true; enc.chargeT = 1.2; a.group.visible = false;
      } else if (ph === 'spears') {
        const open = rnd(g, 3); const lanes = [0, 1, 2].filter((l) => l !== open);
        g.telegraph(lanes, open, 1.9, 'spear'); g.audio.play('whoosh');
        g.coachOnce('trial_spears', { gesture: 'sides', title: 'بارانِ نیزه', sub: 'نیزه‌ها زود می‌رسند — به مسیرِ باز برو' }, 2.6, 1.4);
        for (const l of lanes) g.spawnObstacle('spear', l, -60, { zone: 5, bossAttack: true, challengeEvent: 'clean_evasion', wave: w, vz: 14 });
        enc.attacks = (enc.attacks || 0) + 1; enc.next = 2.4; return;
      }
      enc.attacks = (enc.attacks || 0) + 1;
    },
    onPass(g, enc, slot) {
      if (slot.challengeEvent === 'clean_evasion' && slot.spear && phaseOf(enc) === 'spears') { if (enc.extra.countedWave === slot.wave) return; enc.extra.countedWave = slot.wave; if (!slot.hitPlayer) g.progressBoss('clean_evasion', slot); return; }
      if (slot.challengeEvent !== 'clean_charge' || enc.extra.countedWave === slot.wave) return;
      enc.extra.countedWave = slot.wave;
      if (slot.hitPlayer) return; // a clean gap only: being hit by the charge is a stumble, never progress
      if (phaseOf(enc) === 'duel') { if (openWindow(enc, 'counter', 1.2 + g.effects.windowBonus)) { g.showWindowPrompt('counter'); g.weakOn('arjang', true); g.audio.play('weakpoint'); } }
      else if (phaseOf(enc) === 'army') { enc.extra.morale = Math.max(1, (enc.extra.morale || 3) - 1); g.progressBoss('clean_charge', slot); g.softNote('سپاه شکست — دیوان می‌گریزند'); }
    },
    onTap(g, enc) {
      if (phaseOf(enc) !== 'duel' || !consumeWindow(enc, 'counter')) return false;
      const grade = g.gradeFor('counter');
      g.hideWindowPrompt(); g.weakOn('arjang', false); g.platform.haptic(20);
      const a = g.actor('arjang');
      g.launchChain('mace', { grade, target: a.weak, color: '#ff9a3c', onImpact: () => { g.progressBoss('fatigue_strike'); } });
      return true;
    },
    cleanup(g) { g.actor('arjang').group.visible = false; g.weakOn('arjang', false); },
    /** the exhausted general falls and turns to black smoke; his soldiers scatter */
    finisher(g, b, k, dt) {
      const a = g.actor('arjang'); a.group.visible = k < 0.65; a.group.position.set(2.4 - k * 1.5, 0, -9 - k * 2);
      g.animateActor('arjang', dt, { run: false, tired: true });
      if (k > 0.2 && k < 0.45 && !g._arjangHit) { g._arjangHit = true; g.launchChain('mace', { grade: 'perfect', big: true, target: a.weak, color: '#ff9a3c', onImpact: () => { g.flinch(a, true); } }); }
      if (k > 0.6 && !g._arjangSmoke) { g._arjangSmoke = true; g.smokeAt(a.group.position, 4); }
      if (k >= 1) { g._arjangHit = false; g._arjangSmoke = false; }
    },
  },

  // ---------------------------------------------------------------- خان هفتم — دیو سپید (the dark cave)
  div: {
    start(g, enc) { g.world.setMood('dark', 0.7); g.divMode = 'near'; g.divT = 99; enc.next = 1.2; enc.extra.finaleT = 0; enc.extra.torches = 0; enc.extra.pending = []; },
    update(g, enc, dt) {
      tickPhase(g, enc);
      const ph = phaseOf(enc);
      if (enc._clearedPhase !== ph) { enc._clearedPhase = ph; for (const s of g.slots) if (s.active && s.kind === 'boulder') g.clearSlot(s); } // a new phase starts on a clear road
      if (ph === 'cave') {
        if (enc.next <= 0) {
          enc.next = 1.5 + g.random() * 0.5; const lane = rnd(g, 3);
          g.telegraph([lane], null, 1.5, 'boulder'); g.audio.play('whoosh');
          g.coachOnce('trial_cave', { gesture: 'sides', title: 'سنگ از سقف!', sub: 'از مسیرِ نشانه‌دار بیرون برو' }, 2.6, 1.4);
          g.spawnObstacle('boulder', lane, -40, { zone: 6, vz: 6, bossAttack: true, challengeEvent: 'clean_evasion', wave: wave(enc) });
          // a torch to light (one per boulder wave, never in the attacked lane)
          if (!g.pus.some((p) => p.active && p.type === 'torch')) g.spawnTorch((lane + 1 + rnd(g, 2)) % 3, -52);
          enc.attacks = (enc.attacks || 0) + 1;
        }
      } else if (ph === 'guard') {
        if (enc.next <= 0) {
          enc.next = 2.2 + g.random() * 0.5; const open = rnd(g, 3); const lanes = [0, 1, 2].filter((l) => l !== open);
          g.telegraph(lanes, open, 3.2, 'wall'); g.audio.play('roar');
          for (const l of lanes) g.spawnObstacle('wall', l, -84, { zone: 6, len: 7, bossAttack: true, challengeEvent: 'clean_evasion', wave: wave(enc) }); // ~3 s of warning: enough to cross two lanes
          enc.attacks = (enc.attacks || 0) + 1;
        }
      } else if (ph === 'finale') {
        // the mace keeps coming back until it is taken; the strike target appears only while the mace is held
        const maceOnRoad = g.pus.some((p) => p.active && p.type === 'mace');
        if (!enc.extra.target && !g.finalePending) {
          if (g.invT > 0) { g.finalePending = true; enc.extra.target = g.spawnObstacle('finale', g.lane, -28, { zone: 6, bossAttack: true, timed: 'finale', vz: -g.speed * 0.5 }); g.divMode = 'near'; }
          else if (!maceOnRoad) { enc.extra.finaleT -= dt; if (enc.extra.finaleT <= 0) { enc.extra.finaleT = 1.6; const mp = g.spawnPowerup('mace', g.lane, -34); if (mp) mp.home = true; if (!enc.extra.hinted) { enc.extra.hinted = true; g.coachOnce('trial_mace', { gesture: 'sides', title: 'گرز گاوسر!', sub: 'آن را بگیر و ضربهٔ نهایی را بزن' }, 2.8, 1.4); } } }
        }
      }
    },
    onPass(g, enc, slot) {
      if (slot.challengeEvent === 'clean_evasion' && enc.extra.countedWave !== slot.wave && (phaseOf(enc) === 'cave' || phaseOf(enc) === 'guard')) {
        if ((slot.kind === 'boulder' || slot.len >= 6) && !slot.hitPlayer) { enc.extra.countedWave = slot.wave; g.progressBoss('clean_evasion', slot); } // boulders (cave) and the guard walls (phase 2)
      }
    },
    onTap(g, enc) {
      if (phaseOf(enc) !== 'finale') return false;
      const target = g.slots.find((s) => s.active && s.timed === 'finale' && s.z > -18 && s.z <= 1.5 && !s.struck);
      if (!target) return false;
      if (!consumeWindow(enc, 'finale')) return false;
      g.hideWindowPrompt(); enc.extra.target = null; g.finalePending = false;
      g.timedStrike(target, 'finale'); // the full chain (mace bolt → the millstone guard → shatters); progress on impact
      return true;
    },
    cleanup(g) { g.world.setMood('normal'); g.finalePending = false; },
  },
};

export function directorFor(zone) { return DIRECTORS[['lion', 'thirst', 'dragon', 'witch', 'olad', 'arjang', 'div'][zone]]; }

/** Record a stumble during an encounter (used for the result screen; never auto-fails). */
export const noteHit = (enc, kind = 'hits') => recordMistake(enc, kind);
export { LANE_NAME };
