#!/usr/bin/env python3
"""Capture a standard set of gameplay screenshots in one browser session.
Usage: python3 scripts/shots.py --out work/shots/v2 [--w 390 --h 844] [--url http://localhost:5173/]
Produces: menu.png, run.png, duck.png, fly.png, jump.png, zone0..zone6.png, over.png (+ console errors)
"""
import argparse, asyncio, os, sys
from playwright.async_api import async_playwright

ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-webgl", "--disable-dev-shm-usage", "--no-sandbox", "--autoplay-policy=no-user-gesture-required"]

async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="work/shots/v2")
    ap.add_argument("--url", default="http://localhost:5173/")
    ap.add_argument("--w", type=int, default=390); ap.add_argument("--h", type=int, default=844)
    ap.add_argument("--only", default="")  # comma list of names to limit
    a = ap.parse_args()
    only = set(a.only.split(",")) if a.only else None
    os.makedirs(a.out, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=ARGS)
        page = await browser.new_page(viewport={"width": a.w, "height": a.h}, device_scale_factor=1, has_touch=True, is_mobile=(a.w < a.h))
        logs = []
        page.on("console", lambda m: logs.append(f"[{m.type}] {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
        await page.goto(a.url, wait_until="load")
        await page.wait_for_timeout(4500)
        await page.evaluate("document.getElementById('btn-daily-close').click()")
        started = False
        async def shot(name, js, settle):
            nonlocal started
            if name != 'menu' and not started:
                await page.evaluate("game.startRun(); game.selectBlessing(game.blessingOffer[0]); game.livesLeft = 99; hk.step(2.5)"); started = True
            if only and name not in only: return
            await page.evaluate(js)
            await page.evaluate(f"hk.step({settle/1000:.2f})")
            await page.wait_for_timeout(150)
            await page.screenshot(path=f"{a.out}/{name}.png")
            print("shot", name)
        await shot("menu", "1", 600)
        await shot("run", "game.startRun('endless', 0); game.selectBlessing(game.blessingOffer[0])", 3200)
        await shot("duck", "game.duckT = 3", 500)
        await shot("jump", "game.duckT=0; game.grounded=false; game.y=1.8; game.vy=3", 300)
        await shot("fly", "game.y=0; game.vy=0; game.grounded=true; game.activate('feather')", 2200)
        await shot("mace", "game.fly=0; game.descending=false; game.y=0; game.graceT=99; game.activate('mace')", 800)
        await shot("zone0", "game.invT=0; game.graceT=99; game.encounterDone=true; game.zoneDist=40", 900)
        for z in range(1, 7):
            await shot(f"zone{z}", f"game.graceT=99; game.khan={z}; game.encounterDone=true; game.zoneDist=70; game.world.setZone({z}, true)", 1500)
        # boss encounters (grace keeps the hero alive while we look)
        for z in [0, 2, 3, 4, 5, 6]:
            await shot(f"boss{z}", f"game.graceT=0; game.invT=0; game.divT=0; game.startKhan={z}; game.khan=-1; game.encounterDone=false; game.zoneDist=400-150+1; game.spawnDist=1e6", 2600)
        await shot("over", "game.graceT=0; game.invT=0; game.die()", 2600)
        print("\n".join(logs[-40:]) or "no console errors")
        await browser.close()

asyncio.run(main())
