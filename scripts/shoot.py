#!/usr/bin/env python3
"""Headless screenshot harness for the game.

Usage:
  python3 scripts/shoot.py --url URL --out OUT.png [--w 390] [--h 844] [--wait 2500]
      [--js "JS to run before the shot"] [--settle 1200] [--series N --interval 400]

The page is rendered with Playwright Chromium using SwiftShader (software WebGL).
`--js` runs after load (and after `--wait`), then we wait `--settle` ms and shoot.
`--series` captures N frames at `--interval` ms into OUT_dir/frame_XX.png (useful
for motion checks).
"""
import argparse, asyncio, os, sys, json
from playwright.async_api import async_playwright

ARGS = [
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist", "--enable-webgl", "--disable-dev-shm-usage",
    "--no-sandbox", "--autoplay-policy=no-user-gesture-required",
]

async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--w", type=int, default=390)
    ap.add_argument("--h", type=int, default=844)
    ap.add_argument("--wait", type=int, default=2500)
    ap.add_argument("--settle", type=int, default=1200)
    ap.add_argument("--js", default="")
    ap.add_argument("--js-file", default="")
    ap.add_argument("--series", type=int, default=0)
    ap.add_argument("--interval", type=int, default=400)
    ap.add_argument("--console", action="store_true")
    ap.add_argument("--full", action="store_true")
    a = ap.parse_args()
    js = a.js
    if a.js_file:
        js = open(a.js_file, encoding="utf-8").read()
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=ARGS)
        page = await browser.new_page(viewport={"width": a.w, "height": a.h}, device_scale_factor=1,
                                      has_touch=True, is_mobile=(a.w < a.h))
        logs = []
        if a.console:
            page.on("console", lambda m: logs.append(f"[{m.type}] {m.text}"))
            page.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
        await page.goto(a.url, wait_until="load")
        await page.wait_for_timeout(a.wait)
        if js:
            try:
                r = await page.evaluate(js)
                if r is not None:
                    logs.append(f"[js-result] {json.dumps(r, ensure_ascii=False)[:2000]}")
            except Exception as e:
                logs.append(f"[js-error] {e}")
            await page.wait_for_timeout(a.settle)
        os.makedirs(os.path.dirname(os.path.abspath(a.out)) or ".", exist_ok=True)
        if a.series:
            base, ext = os.path.splitext(a.out)
            for i in range(a.series):
                await page.screenshot(path=f"{base}_{i:02d}{ext}")
                if a.js_file: await page.evaluate(f"hk.step({a.interval/1000:.3f})")
                else: await page.wait_for_timeout(a.interval)
        else:
            await page.screenshot(path=a.out, full_page=a.full)
        if logs:
            print("\n".join(logs))
        # quick WebGL sanity probe
        info = await page.evaluate("""() => { const c=document.createElement('canvas'); const g=c.getContext('webgl2')||c.getContext('webgl'); if(!g) return 'no-webgl'; const e=g.getExtension('WEBGL_debug_renderer_info'); return e? g.getParameter(e.UNMASKED_RENDERER_WEBGL): 'webgl-ok'; }""")
        print("RENDERER:", info)
        await browser.close()

asyncio.run(main())
