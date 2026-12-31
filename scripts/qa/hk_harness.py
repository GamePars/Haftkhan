#!/usr/bin/env python3
"""Generic headless harness for Haft Khan (software WebGL via SwiftShader).

Usage:
  python3 hk_harness.py --url URL --js-file path/to/script.js [--shot out.png] [--w 390 --h 844] [--wait 3500]

The JS file must define an async IIFE returning a JSON-serialisable value (or a JSON string).
All console errors / page errors are reported under "errors".
"""
import argparse, asyncio, json, os, sys
from playwright.async_api import async_playwright

ARGS = [
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist", "--enable-webgl", "--disable-dev-shm-usage",
    "--no-sandbox", "--autoplay-policy=no-user-gesture-required",
]


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--js-file", required=True)
    ap.add_argument("--shot", default="")
    ap.add_argument("--w", type=int, default=390)
    ap.add_argument("--h", type=int, default=844)
    ap.add_argument("--wait", type=int, default=3500)
    ap.add_argument("--settle", type=int, default=400)
    ap.add_argument("--shots-dir", default="")
    ap.add_argument("--init", default="", help="JS evaluated once before the test (e.g. window.__only='traffic')")
    a = ap.parse_args()
    js = open(a.js_file, encoding="utf-8").read()
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=ARGS)
        page = await browser.new_page(viewport={"width": a.w, "height": a.h}, device_scale_factor=1,
                                      has_touch=True, is_mobile=(a.w < a.h))
        logs = []
        if a.shots_dir:
            os.makedirs(a.shots_dir, exist_ok=True)
            async def snap(name):
                await page.screenshot(path=os.path.join(a.shots_dir, name + ".png"))
                return True
            await page.expose_function("__snap", snap)
        page.on("console", lambda m: logs.append(f"[{m.type}] {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
        await page.goto(a.url, wait_until="load")
        await page.wait_for_timeout(a.wait)
        result = None
        err = None
        if a.init:
            await page.evaluate(a.init)
        try:
            result = await page.evaluate(js)
        except Exception as e:  # noqa: BLE001
            err = str(e)
        await page.wait_for_timeout(a.settle)
        if a.shot:
            os.makedirs(os.path.dirname(os.path.abspath(a.shot)) or ".", exist_ok=True)
            await page.screenshot(path=a.shot)
        info = await page.evaluate("""() => { const c=document.createElement('canvas'); const g=c.getContext('webgl2')||c.getContext('webgl'); if(!g) return 'no-webgl'; const e=g.getExtension('WEBGL_debug_renderer_info'); return e? g.getParameter(e.UNMASKED_RENDERER_WEBGL): 'webgl-ok'; }""")
        await browser.close()
    out = {"result": result, "js_error": err, "errors": logs[:60], "renderer": info}
    if isinstance(result, str):
        try:
            out["result"] = json.loads(result)
        except Exception:  # noqa: BLE001
            pass
    print(json.dumps(out, ensure_ascii=False, indent=1))


asyncio.run(main())
