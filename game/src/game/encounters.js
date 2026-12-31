/**
 * Per-khan encounter directors. Each director drives the *gameplay* of one boss fight on top of the pure
 * state machine in boss-rules.js: telegraphs, spawns, timed windows and the khan's signature mechanic.
 * They only talk to the Game through a small surface: spawnObstacle / spawnWater / toast / banner / audio /
 * world mood / actor visibility — so the rules stay testable without them.
 */
import { LANES } from './spawner.js';
import { currentPhase, openWindow, consumeWindow, recordMistake } from './boss-rules.js';

const LANE_NAME = ['چپ', 'میانه', 'راست'];
const rnd = (g, n) => Math.floor(g.random() * n);
const phaseOf = (enc) => currentPhase(enc)?.id || '';

export const DIRECTORS = {
  // ---------------------------------------------------------------- خان اول — شیرِ بیشه
  lion: {
    start(g, enc) {
      const a = g.actor('lion'); a.group.visible = true; a.group.position.set(7.2, 0, -16); a.group.rotation.set(0, -Math.PI / 2, 0);
      enc.next = 1.4; enc.extra.pounce = null;
    },
    update(g, enc, dt) {
      const a = g.actor('lion'), ph = phaseOf(enc), warn = g.effects.warningSeconds;
      if (ph === 'ambush') {
        const st = { run: enc.charging, crouch: enc.next < (0.7 + warn) && !enc.charging };
        g.animateActor('lion', dt, st);
        if (!enc.warned && enc.next <= 0.9 + warn) {
          enc.warned = true; enc.attackLane = rnd(g, 3);
          g.telegraph([enc.attackLane], null, 1.6 + warn, 'lion');
          g.coachOnce('trial_lion', { gesture: 'sides', title: 'رخش هشدار می‌دهد', sub: 'مسیرِ نشانه‌دار را خالی بگذار' }, 2.6, 1.4);
          g.platform.event('boss_warning', { zone: 0, lane: enc.attackLane });
        }
        if (enc.next <= 0 && !enc.charging) {
          enc.charging = true; enc.chargeT = 1.4; g.audio.play('roar');
          const lane = enc.attackLane ?? rnd(g, 3);
          g.spawnObstacle('charger', lane, -36, { model: 'lion', vz: 11, zone: 0, bossAttack: true, challengeEvent: 'clean_evasion', wave: enc.extra.wave = (enc.extra.wave || 0) + 1 });
          a.group.visible = false; enc.attacks = (enc.attacks || 0) + 1;
        }
        if (enc.charging) { enc.chargeT -= dt; if (enc.chargeT <= 0) { enc.charging = false; enc.warned = false; enc.attackLane = undefined; enc.next = 1.5 + g.random() * 0.8; a.group.visible = true; } }
      } else if (ph === 'aid') {
        g.animateActor('lion', dt, { run: false, crouch: true });
        const p = enc.extra.pounce;
        if (p && !p.active) { enc.extra.pounce = null; enc.next = 1.4; } // pounce removed without a successful aid → try again
        if (!enc.extra.pounce && enc.next <= 0) {
          enc.extra.pounce = g.spawnObstacle('pounce', g.lane, -34, { zone: 0, bossAttack: true, timed: 'aid', vz: 2 });
          a.group.visible = false; g.audio.play('roar');
          g.coachOnce('trial_aid', { gesture: 'tap', title: 'شیر به رخش می‌جهد', sub: 'چون «یاری رخش!» روشن شد، لمس کن' }, 2.8, 1.4);
        }
        enc.next -= 0; // pounce timing is handled by the timed-slot logic in game.js
      }
    },
    onPass(g, enc, slot) {
      if (slot.kind === 'full' && slot.challengeEvent === 'clean_evasion' && phaseOf(enc) === 'ambush') g.progressBoss('clean_evasion', slot);
    },
    cleanup(g) { g.actor('lion').group.visible = true; },
  },

  // ---------------------------------------------------------------- خان دوم — تشنگی
  thirst: {
    start(g, enc) { g.thirst = 100; g.thirstActive = true; enc.next = 0.8; enc.extra.sheepT = 0; g.sheep.group.visible = false; },
    update(g, enc, dt) {
      if (enc.next <= 0) {
        enc.next = 0.95 + g.random() * 0.45;
        const real = g.random() < 0.68, lane = rnd(g, 3);
        g.spawnWater(lane, -62, !real);
        if (real) { // the guide sheep (میش راهنما) runs ahead toward the real spring drop
          g.sheep.group.visible = true; g.sheep.group.position.set(LANES[lane], 0, -44); enc.extra.sheepT = 1.6; enc.extra.sheepLane = lane;
        }
      }
      if (enc.extra.sheepT > 0) {
        enc.extra.sheepT -= dt;
        const k = Math.max(0, enc.extra.sheepT / 1.6);
        g.sheep.group.position.z = -44 + (1 - k) * 22; g.sheep.group.position.x = LANES[enc.extra.sheepLane];
        if (enc.extra.sheepT <= 0) g.sheep.group.visible = false;
      }
    },
    onPass() {},
    cleanup(g) { g.thirstActive = false; g.sheep.group.visible = false; },
  },

  // ---------------------------------------------------------------- خان سوم — اژدها
  dragon: {
    start(g, enc) { g.world.setMood('dark', 0.62); const a = g.actor('dragon'); a.group.visible = true; a.group.position.set(0, 5.2, -24); a.group.rotation.set(0, 0, 0); enc.next = 1.6; },
    update(g, enc, dt) {
      const a = g.actor('dragon'), ph = phaseOf(enc), fast = ph !== 'ambush';
      const charge = enc.charging ? Math.min(1, 1 - enc.next / (fast ? 1.0 : 1.5)) : 0;
      g.animateActor('dragon', dt, { open: enc.charging, charge });
      a.group.position.x += (LANES[enc.lane ?? 1] - a.group.position.x) * Math.min(1, dt * 2);
      if (!enc.charging) {
        if (enc.next <= 0) {
          enc.charging = true; enc.next = fast ? 1.0 : 1.5; enc.lane = rnd(g, 3); enc.warned = false;
        }
      } else {
        if (!enc.warned && enc.next <= (fast ? 1.0 : 1.4)) { enc.warned = true; g.telegraph([enc.lane], null, 1.5, 'fire'); g.audio.play('magic'); if (ph === 'counter') g.coachOnce('trial_counter', { gesture: 'tap', title: 'پس از گذرِ پاک', sub: 'چون «اکنون بزن!» روشن شد، فوراً لمس کن' }, 2.8, 1.4); else g.coachOnce('trial_fire', { gesture: 'sides', title: 'اژدها آتش می‌دمد', sub: 'از مسیرِ سرخ‌شده بیرون برو' }, 2.6, 1.4); }
        if (enc.next <= 0) {
          enc.charging = false; enc.next = (ph === 'counter' ? 2.6 : 2.0) + g.random() * 0.6;
          g.spawnObstacle('fire', enc.lane, -30, { zone: 2, bossAttack: true, challengeEvent: 'clean_evasion', wave: enc.extra.wave = (enc.extra.wave || 0) + 1 });
          g.audio.play('fire'); enc.attacks = (enc.attacks || 0) + 1;
        }
      }
    },
    onPass(g, enc, slot) {
      if (slot.challengeEvent !== 'clean_evasion') return;
      if (phaseOf(enc) === 'counter') {
        if (openWindow(enc, 'counter', 1.15 + g.effects.windowBonus)) { g.showWindowPrompt('counter'); g.platform.event('boss_counter_window', { zone: 2 }); }
      } else g.progressBoss('clean_evasion', slot);
    },
    onTap(g, enc) {
      if (phaseOf(enc) !== 'counter') return false;
      if (!consumeWindow(enc, 'counter')) return false;
      g.hideWindowPrompt(); g.audio.play('win'); g.platform.haptic(18); g.rakhshReact('strike');
      g.progressBoss('clean_counter'); g.actor('dragon').hitT = 0.35;
      return true;
    },
    cleanup(g) { g.world.setMood('normal'); g.actor('dragon').group.visible = false; },
  },

  // ---------------------------------------------------------------- خان چهارم — زنِ جادو
  witch: {
    start(g, enc) { const a = g.actor('witch'); a.group.visible = true; a.group.position.set(6.2, 0, -13); a.group.rotation.set(0, -Math.PI / 2, 0); enc.next = 1.3; enc.extra.revealCd = 0; enc.extra.waveOpen = false; g.coachOnce('trial_witch', { gesture: 'tap', title: 'توهم از واقعی', sub: 'لمس کن تا نامِ یزدان توهم را آشکار کند' }, 2.8, 1.4); },
    update(g, enc, dt) {
      const a = g.actor('witch'), ph = phaseOf(enc);
      g.animateActor('witch', dt, { cast: enc.charging, revealed: ph === 'revealed' });
      enc.extra.revealCd = Math.max(0, (enc.extra.revealCd || 0) - dt);
      if (enc.charging) { enc.chargeT -= dt; if (enc.chargeT <= 0) enc.charging = false; }
      if (enc.next > 0 || ph !== phaseOf(enc)) return;
      if (enc.next <= 0 && !enc.charging) {
        enc.charging = true; enc.chargeT = 0.6; enc.next = (ph === 'revealed' ? 1.5 : 2.0) + g.random() * 0.6;
        // one real obstacle and two illusions: an illusion is always adjacent, so the player never has to cross the real one
        const realLane = rnd(g, 3); const kinds = ['low', 'high', 'full']; const kind = kinds[rnd(g, 3)];
        const wave = enc.extra.wave = (enc.extra.wave || 0) + 1;
        g.spawnObstacle(kind, realLane, -44, { zone: 3, bossAttack: true, challengeEvent: 'real_obstacle', wave });
        for (let l = 0; l < 3; l++) if (l !== realLane) g.spawnObstacle('ghost', l, -44, { zone: 3, ghostKind: kind, bossAttack: true, wave });
        g.audio.play('magic'); enc.attacks = (enc.attacks || 0) + 1;
      }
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
      enc.extra.revealCd = 4; g.revealReal(); g.audio.play('reveal'); g.platform.event('rakhsh_skill_use', { skill: 'reveal' });
      g.coachOnce('trial_reveal', { gesture: 'tap', title: 'نامِ یزدان', sub: 'توهم می‌گریزد — واقعی روشن می‌شود' }, 2.6, 1.4); return true;
    },
    cleanup(g) { g.actor('witch').group.visible = false; },
  },

  // ---------------------------------------------------------------- خان پنجم — اولاد
  olad: {
    start(g, enc) { const a = g.actor('olad'); a.group.visible = true; a.group.position.set(7.2, 0, -14); a.group.rotation.set(0, -Math.PI / 2, 0); enc.next = 1.4; },
    update(g, enc, dt) {
      const a = g.actor('olad'), ph = phaseOf(enc);
      g.animateActor('olad', dt, { swing: enc.charging });
      if (enc.charging) { enc.chargeT -= dt; if (enc.chargeT <= 0) enc.charging = false; }
      if (ph === 'lasso') {
        if (enc.next <= 0 && !enc.charging) {
          enc.next = 2.1 + g.random() * 0.6; enc.charging = true; enc.chargeT = 0.9;
          g.spawnObstacle(g.random() < 0.5 ? 'lassoLow' : 'lassoHigh', 1, -44, { zone: 4, bossAttack: true, challengeEvent: 'lasso_evaded', wave: enc.extra.wave = (enc.extra.wave || 0) + 1 });
          g.audio.play('whoosh'); enc.attacks = (enc.attacks || 0) + 1;
        }
      } else if (ph === 'capture') {
        a.group.position.z += (-9 - a.group.position.z) * Math.min(1, dt * 2); // Olad rides close enough to be caught
        if (!(enc.windows.capture > 0)) {
          if (enc.next <= 0) { enc.next = 2.6; openWindow(enc, 'capture', 1.1 + g.effects.windowBonus); g.showWindowPrompt('capture'); g.coachOnce('trial_capture', { gesture: 'tap', title: 'کمندِ رستم', sub: 'چون «کمند!» روشن شد، لمس کن' }, 2.6, 1.4); }
        }
      }
    },
    onPass(g, enc, slot) { if (slot.challengeEvent === 'lasso_evaded' && phaseOf(enc) === 'lasso') g.progressBoss('lasso_evaded', slot); },
    onTap(g, enc) {
      if (phaseOf(enc) !== 'capture' || !consumeWindow(enc, 'capture')) return false;
      g.hideWindowPrompt(); g.audio.play('whoosh'); g.platform.haptic(18); g.ropeT = 0.6; g.progressBoss('lasso_capture'); return true;
    },
    cleanup(g) { g.actor('olad').group.visible = false; },
  },

  // ---------------------------------------------------------------- خان ششم — ارژنگ دیو
  arjang: {
    start(g, enc) { const a = g.actor('arjang'); a.group.visible = true; a.group.position.set(7.2, 0, -16); a.group.rotation.set(0, -Math.PI / 2, 0); enc.next = 1.5; },
    update(g, enc, dt) {
      const a = g.actor('arjang'), ph = phaseOf(enc);
      g.animateActor('arjang', dt, { run: enc.charging });
      if (enc.charging) { enc.chargeT -= dt; if (enc.chargeT <= 0) { enc.charging = false; enc.next = ph === 'duel' ? 2.6 : 1.4; a.group.visible = true; } }
      if (enc.next > 0 || enc.charging) return;
      const wave = enc.extra.wave = (enc.extra.wave || 0) + 1;
      if (ph === 'army') {
        const open = rnd(g, 3); const lanes = [0, 1, 2].filter((l) => l !== open);
        g.telegraph(lanes, open, 2.2, 'army'); g.audio.play('roar');
        g.coachOnce('trial_army', { gesture: 'sides', title: 'سپاه می‌تازد', sub: 'به مسیرِ فیروزه‌ای برو' }, 2.6, 1.4);
        for (const l of lanes) g.spawnObstacle('charger', l, -38, { model: 'soldier', vz: 12, zone: 5, bossAttack: true, challengeEvent: 'clean_charge', wave });
        enc.charging = true; enc.chargeT = 1.2; a.group.visible = false;
      } else if (ph === 'duel') {
        const lane = rnd(g, 3);
        g.telegraph([lane], null, 1.6, 'army'); g.audio.play('roar');
        g.coachOnce('trial_duel', { gesture: 'sides', title: 'یورشِ ارژنگ', sub: 'از مسیرش بیرون برو؛ پس از گذرِ او بزن' }, 2.6, 1.4);
        g.spawnObstacle('charger', lane, -36, { model: 'arjang', vz: 13, zone: 5, bossAttack: true, challengeEvent: 'clean_charge', wave });
        enc.charging = true; enc.chargeT = 1.2; a.group.visible = false;
      }
      enc.attacks = (enc.attacks || 0) + 1;
    },
    onPass(g, enc, slot) {
      if (slot.challengeEvent !== 'clean_charge' || enc.extra.countedWave === slot.wave) return;
      enc.extra.countedWave = slot.wave;
      if (phaseOf(enc) === 'duel') { if (openWindow(enc, 'counter', 1.2 + g.effects.windowBonus)) g.showWindowPrompt('counter'); }
      else g.progressBoss('clean_charge', slot);
    },
    onTap(g, enc) {
      if (phaseOf(enc) !== 'duel' || !consumeWindow(enc, 'counter')) return false;
      g.hideWindowPrompt(); g.audio.play('smash'); g.platform.haptic(20); g.rakhshReact('strike'); g.progressBoss('fatigue_strike'); return true;
    },
    cleanup(g) { g.actor('arjang').group.visible = true; },
  },

  // ---------------------------------------------------------------- خان هفتم — دیو سپید
  div: {
    start(g, enc) { g.world.setMood('dark', 0.7); g.divMode = 'near'; g.divT = 99; enc.next = 1.2; enc.extra.finaleT = 0; },
    update(g, enc, dt) {
      const ph = phaseOf(enc);
      if (ph === 'cave') {
        if (enc.next <= 0) {
          enc.next = 1.5 + g.random() * 0.5; const lane = rnd(g, 3);
          g.telegraph([lane], null, 1.5, 'boulder'); g.audio.play('whoosh');
          g.coachOnce('trial_cave', { gesture: 'sides', title: 'سنگ از سقف!', sub: 'از مسیرِ نشانه‌دار بیرون برو' }, 2.6, 1.4);
          g.spawnObstacle('boulder', lane, -40, { zone: 6, vz: 6, bossAttack: true, challengeEvent: 'clean_evasion', wave: enc.extra.wave = (enc.extra.wave || 0) + 1 });
          enc.attacks = (enc.attacks || 0) + 1;
        }
      } else if (ph === 'guard') {
        if (enc.next <= 0) {
          enc.next = 2.2 + g.random() * 0.5; const open = rnd(g, 3); const lanes = [0, 1, 2].filter((l) => l !== open);
          g.telegraph(lanes, open, 3.2, 'wall'); g.audio.play('roar');
          for (const l of lanes) g.spawnObstacle('wall', l, -84, { zone: 6, len: 7, bossAttack: true, challengeEvent: 'clean_evasion', wave: enc.extra.wave = (enc.extra.wave || 0) + 1 }); // ~3 s of warning: enough to cross two lanes
          enc.attacks = (enc.attacks || 0) + 1;
        }
      } else if (ph === 'finale') {
        // the mace keeps coming back until it is taken; the strike target appears only while the mace is held
        const maceOnRoad = g.pus.some((p) => p.active && p.type === 'mace');
        if (!enc.extra.target && !g.finalePending) {
          if (g.invT > 0) { g.finalePending = true; enc.extra.target = g.spawnObstacle('finale', g.lane, -28, { zone: 6, bossAttack: true, timed: 'finale', vz: -g.speed * 0.5 }); g.divMode = 'near'; }
          else if (!maceOnRoad) { enc.extra.finaleT -= dt; if (enc.extra.finaleT <= 0) { enc.extra.finaleT = 1.6; g.spawnPowerup('mace', g.lane, -34); if (!enc.extra.hinted) { enc.extra.hinted = true; g.coachOnce('trial_mace', { gesture: 'sides', title: 'گرز گاوسر!', sub: 'آن را بگیر و ضربهٔ نهایی را بزن' }, 2.8, 1.4); } } }
        }
      }
    },
    onPass(g, enc, slot) {
      if (slot.challengeEvent === 'clean_evasion' && enc.extra.countedWave !== slot.wave && (phaseOf(enc) === 'cave' || phaseOf(enc) === 'guard')) {
        if (slot.kind === 'boulder' || slot.len >= 6) { enc.extra.countedWave = slot.wave; g.progressBoss('clean_evasion', slot); } // boulders (cave) and the guard walls (phase 2)
      }
    },
    onTap(g, enc) {
      if (phaseOf(enc) !== 'finale') return false;
      const target = g.slots.find((s) => s.active && s.timed === 'finale' && s.z > -18 && s.z <= 1.5);
      if (!target) return false;
      if (!consumeWindow(enc, 'finale')) return false;
      g.hideWindowPrompt(); enc.extra.target = null; g.finalePending = false;
      g.timedStrike(target, 'finale');
      return true;
    },
    cleanup(g) { g.world.setMood('normal'); g.finalePending = false; },
  },
};

export function directorFor(zone) { return DIRECTORS[['lion', 'thirst', 'dragon', 'witch', 'olad', 'arjang', 'div'][zone]]; }

/** Record a stumble during an encounter (used for the result screen; never auto-fails). */
export const noteHit = (enc, kind = 'hits') => recordMistake(enc, kind);
export { LANE_NAME };
