#!/usr/bin/env python3
"""Verify that every scrolling surface (road, girih borders, ground) moves TOWARD the camera,
consistent with obstacles/coins — the fix for the 'ground moves backwards / dizziness' bug.
Freezes the render loop, steps a fixed 30 ms of game time and measures optical flow (Farneback).
Exit code 0 = all regions move toward the camera."""
import asyncio, os, sys, cv2, numpy as np
from playwright.async_api import async_playwright

URL = os.environ.get("HK_URL", "http://localhost:5173/")
OUT = "/tmp/render/flow"
JS = """(() => { game.startRun(); if (game.state === 'blessingSelect') game.selectBlessing(game.blessingOffer[0]); game.loop = (now) => { requestAnimationFrame((n) => game.loop(n)); game.renderer.render(game.scene, game.camera); };
 hk.step(3); document.getElementById('hud').classList.add('hidden'); game.hero.group.visible=false; game.div.group.visible=false; game.coinMesh.visible=false;
 game.world.propMesh.visible=false; game.world.points.visible=false; game.world.curb.visible=false; for (const d of game.world.decos) d.g.visible=false;
 for (const g of game.world.gates) g.visible=false; for (const s of game.slots) s.group.visible=false; game.world.sun.castShadow=false;
 hk.cam(1.35,5.3,8.6, 0.34,0.9,-14, 60); hk.step(0.5); return 'ok'; })()"""
REGIONS = [('road near', 120, 640, 270, 780), ('road mid', 150, 480, 240, 560), ('L border', 40, 600, 100, 760), ('R border', 290, 600, 350, 760),
           ('L ground', 5, 450, 50, 560), ('R ground', 340, 450, 385, 560), ('L ground near', 0, 600, 60, 780), ('R ground near', 330, 600, 390, 780)]

async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox"])
        page = await b.new_page(viewport={"width": 390, "height": 844})
        await page.goto(URL, wait_until="load"); await page.wait_for_timeout(3500)
        await page.evaluate("document.getElementById('btn-daily-close').click()")
        await page.evaluate(JS)
        for i in range(2):
            await page.screenshot(path=f"{OUT}/v_{i}.png")
            if i == 0: await page.evaluate("hk.step(0.03)")
        await b.close()
    a = cv2.imread(f"{OUT}/v_0.png"); c = cv2.imread(f"{OUT}/v_1.png")
    flow = cv2.calcOpticalFlowFarneback(cv2.cvtColor(a, cv2.COLOR_BGR2GRAY), cv2.cvtColor(c, cv2.COLOR_BGR2GRAY), None, 0.5, 3, 15, 3, 5, 1.2, 0)
    ok = True
    for name, x0, y0, x1, y1 in REGIONS:
        f = flow[y0:y1, x0:x1]; dy = f[..., 1].mean(); mag = np.linalg.norm(f, axis=2).mean()
        good = dy > 0.15; ok &= good
        print(f"  {name:14s} dy={dy:+.2f} |flow|={mag:.2f} {'TOWARD camera ✓' if good else 'AWAY ✗'}")
    print("RESULT:", "PASS — all surfaces scroll toward the camera" if ok else "FAIL")
    sys.exit(0 if ok else 1)

asyncio.run(main())
