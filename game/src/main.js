import { Game } from './game/game.js';
import { setTailSweep } from './entities/hero.js';
import { UI } from './ui/ui.js';
import { HUD } from './ui/hud.js';
import { Notify } from './ui/notify.js';

// boot
const boot = () => {
  try {
    const game = new Game();
    game.onFirstFrame = () => UI.bootDone(); // the splash leaves once the world is really on screen
    window.game = game; window.UI = UI; window.HUD = HUD; window.Notify = Notify;
    // helpers for automated visual tests / debugging (not part of gameplay)
    window.hk = {
      start: (mode = 'campaign', khan = 0) => game.startRun(mode, khan),
      pick: () => game.selectBlessing(game.blessingOffer[0]),
      fly: () => game.activate('feather'),
      mace: () => game.activate('mace'),
      duck: () => game.duck(),
      jump: () => game.jump(),
      left: () => game.left(),
      right: () => game.right(),
      tap: () => game.tap(),
      goto: (zoneDist) => { game.zoneDist = zoneDist; },
      khan: (i) => { game.khan = i; game.zoneDist = 0; game.world.setZone(i, true); game.audio.setZone(i); },
      boss: (zone) => { game.khan = zone; game.encounterDone = false; game.zoneDist = 3200 + 400 - 150 - 1; },
      cam: (...a) => { game._camOverride = a; },
      camOff: () => { game._camOverride = null; },
      tail: (v) => setTailSweep(v),
      // deterministic fast-forward (software WebGL in tests runs at a few fps, so real-time waits are unreliable)
      step: (sec) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { game.t += 1 / 60; game.update(1 / 60); } game.renderer.render(game.scene, game.camera); },
    };
  } catch (e) {
    console.error('boot failed', e);
    const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;background:#0f1536;color:#fff3d6;font:16px Vazirmatn,sans-serif;text-align:center;padding:24px';
    d.textContent = 'اجرای بازی ممکن نشد: ' + e.message; document.body.appendChild(d);
  }
};
if (document.readyState === 'complete') boot(); else addEventListener('load', boot);
