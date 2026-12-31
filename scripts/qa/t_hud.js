// HUD behaviour (in-run): digits, heat bar, action prompt. Run via hk_harness.py.
(() => {
  const R = { errors: [], checks: [] }; const check = (name, ok, extra) => { R.checks.push({ name, ok: !!ok, extra }); if (!ok) R.errors.push('CHECK FAILED: ' + name); };
  const origErr = console.error; console.error = (...a) => { R.errors.push('console.error: ' + a.map(String).join(' ').slice(0, 300)); };
  try {
    const G = game; document.getElementById('btn-daily-close')?.click();
    G.startRun('endless', 0); G.selectBlessing(G.blessingOffer[0]);
    const s = G.store.data.settings;
    s.digits = 'en'; UI.applyAccessibility();
    HUD.hud({ score: 1234, coins: 5, dist: 99, khanNum: 'x', khanName: 'y', khanFrac: 0.5 });
    check('settings: Latin digits render in the HUD', document.getElementById('score').textContent === '1,234' || document.getElementById('score').textContent === '1234', document.getElementById('score').textContent);
    s.digits = 'fa'; UI.applyAccessibility();
    HUD.hud({ score: 1234, coins: 5, dist: 99, khanNum: 'x', khanName: 'y', khanFrac: 0.5 });
    check('settings: Persian digits render in the HUD', document.getElementById('score').textContent.includes('۱'), document.getElementById('score').textContent);
    HUD.thirst(20); check('hud: thirst bar shows and flags danger', !document.getElementById('thirst-bar').classList.contains('hidden') && document.getElementById('thirst-bar').classList.contains('danger'));
    HUD.thirst(null); check('hud: thirst bar hides', document.getElementById('thirst-bar').classList.contains('hidden'));
    HUD.windowPrompt('counter'); check('hud: window prompt visible', !document.getElementById('window-prompt').classList.contains('hidden'));
    HUD.windowPrompt(null); check('hud: window prompt hides', document.getElementById('window-prompt').classList.contains('hidden'));
    G.toMenu();
  } catch (e) { R.errors.push('EXCEPTION: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e))); }
  R.pass = R.checks.filter((c) => c.ok).length; R.fail = R.checks.length - R.pass;
  return JSON.stringify(R);
})()
