#!/usr/bin/env python3
"""Integration test: game client ↔ backend. Sets the API base, plays a run, checks that the
score/save reached the server and the leaderboard shows the player. Requires the backend on :8787
and the game dev server on :5173 (or HK_URL / HK_API env overrides)."""
import asyncio, json, os, sys, urllib.request
from playwright.async_api import async_playwright

GAME = os.environ.get("HK_URL", "http://localhost:5173/")
API = os.environ.get("HK_API", "http://localhost:8787")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox"])
        page = await b.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(GAME, wait_until="load")
        await page.evaluate(f"localStorage.setItem('hk_api_base', '{API}')")
        await page.reload(wait_until="load"); await page.wait_for_timeout(3500)
        await page.evaluate("document.getElementById('btn-daily-close').click()")
        # wait for the guest session
        await page.wait_for_function("() => game.platform.api.loggedIn", timeout=10000)
        user = await page.evaluate("game.platform.api.user")
        print("guest user:", user)
        await page.evaluate("game.startRun(); game.graceT=99; hk.step(12); game.graceT=0; game.die(); hk.step(2)")
        await page.wait_for_timeout(800)
        state = await page.evaluate("game.state")
        assert state == "over", state
        # let the async publish finish
        token = await page.evaluate("game.platform.api.token")
        # wait until the save reached the server (PUT /v1/me/save) or 8 s pass
        saved = None
        for _ in range(16):
            await asyncio.sleep(0.5)
            try:
                req = urllib.request.Request(API + "/v1/me/save", headers={"authorization": "Bearer " + token})
                saved = json.load(urllib.request.urlopen(req))
                if saved.get("save"): break
            except Exception: pass
        print("cloud save revision:", saved and saved.get("revision"), "records:", saved and bool((saved.get("save") or {}).get("records")))
        lb = json.load(urllib.request.urlopen(API + "/v1/leaderboard?scope=weekly"))
        mine = [r for r in lb["rows"] if r["user_id"] == user["id"]]
        save = json.load(urllib.request.urlopen(API + "/v1/me/save")) if False else None
        print("leaderboard rows:", lb["rows"][:3]); print("my row:", mine)
        ok = bool(mine) and mine[0]["score"] > 0 and bool(saved and saved.get("save"))
        await b.close()
    print("RESULT:", "PASS — score + cloud save published to server" if ok else "FAIL"); sys.exit(0 if ok else 1)

asyncio.run(main())
