#!/usr/bin/env python3
"""Soak test: drive the game headlessly for N game-minutes with random inputs (grace keeps the hero alive),
crossing all 7 khans + boss encounters several times, and report console errors / exceptions / state sanity.
Usage: python3 scripts/soak_test.py [--url http://localhost:5173/] [--minutes 4]"""
import argparse, asyncio, json, sys
from playwright.async_api import async_playwright

BOT = """
(async (minutes) => {
  const log = { errors: [], maxKhan: 0, bosses: 0, states: {}, frames: 0 };
  const origErr = console.error; console.error = (...a) => { log.errors.push(a.map(String).join(' ').slice(0, 300)); origErr(...a); };
  window.addEventListener('error', (e) => log.errors.push('window: ' + e.message));
  game.startRun(); game.selectBlessing(game.blessingOffer[0]); game.livesLeft = 99; game.freeRevives = 99;
  const end = game.t + minutes * 60;
  let i = 0, lastBoss = null;
  while (game.t < end) {
    i++;
    if (game.state === 'blessingSelect') game.selectBlessing(game.blessingOffer[0]);
    if (game.state === 'over') game.startRun('endless', 0);
    game.graceT = 1e9;
    if (i % 37 === 0) game.jump();
    if (i % 53 === 0) game.duck();
    if (i % 29 === 0) [game.left, game.right][Math.floor(Math.random() * 2)]();
    if (i % 1500 === 0) game.activate(['feather', 'mace', 'cup'][Math.floor(Math.random() * 3)]);
    game.t += 1 / 60; game.update(1 / 60);
    log.frames++;
    log.states[game.state] = (log.states[game.state] || 0) + 1;
    const k = Math.floor(game.dist / 320); if (k > log.maxKhan) log.maxKhan = k;
    if (game.boss && game.boss !== lastBoss) { lastBoss = game.boss; log.bosses++; }
  }
  game.renderer.render(game.scene, game.camera);
  log.dist = Math.floor(game.dist); log.score = game.score(); log.coins = game.coinsRun; log.lap = game.lap; log.activeSlots = game.slots.filter(s => s.active).length; log.activeCoins = game.coins.filter(c => c.active).length;
  log.wallet = game.store.data.wallet; log.missionsDone = game.store.data.missions.daily.map(m => m.p);
  return JSON.stringify(log);
})
"""

async def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--url", default="http://localhost:5173/"); ap.add_argument("--minutes", type=float, default=4)
    a = ap.parse_args()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox"])
        page = await b.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        await page.goto(a.url, wait_until="load"); await page.wait_for_timeout(3500)
        await page.evaluate("document.getElementById('btn-daily-close').click()")
        res = await page.evaluate(BOT, a.minutes)
        log = json.loads(res)
        await page.screenshot(path="/tmp/render/soak_end.png")
        await b.close()
    print(json.dumps({k: v for k, v in log.items() if k != 'errors'}, ensure_ascii=False, indent=1))
    print("in-game errors:", log["errors"][:5]); print("page errors:", errs[:5])
    bad = bool(log["errors"] or errs)
    print("RESULT:", "FAIL" if bad else "PASS — no exceptions during soak")
    sys.exit(1 if bad else 0)

asyncio.run(main())
