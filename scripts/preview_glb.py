#!/usr/bin/env python3
"""Preview Blender-exported .glb models inside the game engine (headless Chromium + SwiftShader), using the
game's own loader, stylized materials and rig — i.e. exactly what the player will see.

Usage:
  python3 scripts/preview_glb.py --glb game/src/assets/models/hero.glb [--glb ...] [--views front,back,side,game,top]
                               [--pose '{"neck":[0,0,30]}'] [--out /tmp/prev] [--port 5199] [--start-server]
The Vite dev server must be running in game/ (or pass --start-server to launch one for this run).
Produces <out>/<model>-<view>.png and a contact sheet <out>/sheet-<model>.png.
"""
import argparse, asyncio, json, os, shutil, socket, subprocess, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GAME = ROOT / "game"
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
        "--enable-webgl", "--disable-dev-shm-usage", "--no-sandbox"]
VIEWS = {"front": 180, "back": 0, "left": 90, "right": -90, "game": -32, "game2": 28, "top": 0}


def free_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p


async def shoot(port, glb, out, views, pose, extra):
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=ARGS)
        page = await browser.new_page(viewport={"width": 420, "height": 420}, device_scale_factor=1)
        logs = []
        page.on("console", lambda m: logs.append(f"[{m.type}] {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
        name = Path(glb).stem
        results = {}
        for view in views:
            name_ = Path(glb).stem
            url = (f"http://127.0.0.1:{port}/tools/preview/index.html?glb=/src/{Path(glb).resolve().relative_to((GAME / 'src').resolve()).as_posix()}"
                   f"&yaw={VIEWS.get(view, 35)}&pitch={'70' if view == 'top' else '12'}" + (f"&pose={json.dumps(pose, ensure_ascii=False)}" if pose else "") + extra)
            await page.goto(url, wait_until="load")
            for _ in range(200):
                if await page.evaluate("window.__done === true"): break
                await page.wait_for_timeout(50)
            info = await page.evaluate("window.__info")
            path = f"{out}/{name}-{view}.png"
            await page.screenshot(path=path)
            results[view] = {"png": path, "info": info}
        await browser.close()
    return results, logs


def sheet(out, name, views):
    from PIL import Image
    ims = [Image.open(f"{out}/{name}-{v}.png").convert("RGB") for v in views]
    w, h = ims[0].size; cols = min(4, len(ims)); rows = (len(ims) + cols - 1) // cols
    S = Image.new("RGB", (w * cols, h * rows), (20, 20, 30))
    for i, im in enumerate(ims): S.paste(im, ((i % cols) * w, (i // cols) * h))
    S.save(f"{out}/sheet-{name}.png")
    return f"{out}/sheet-{name}.png"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--glb", action="append", required=True)
    ap.add_argument("--views", default="front,back,game")
    ap.add_argument("--pose", default="")
    ap.add_argument("--out", default="/tmp/hk-preview")
    ap.add_argument("--port", type=int, default=0, help="existing Vite dev server port")
    ap.add_argument("--start-server", action="store_true")
    ap.add_argument("--extra", default="", help="extra URL params, e.g. '&outline=0&grid=0'")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    port, proc = a.port, None
    if not port:
        port = free_port()
        proc = subprocess.Popen(["npx", "vite", "--port", str(port), "--strictPort", "--host", "127.0.0.1"], cwd=GAME,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(100):
            try:
                socket.create_connection(("127.0.0.1", port), 0.2).close(); break
            except OSError:
                time.sleep(0.1)
    try:
        pose = json.loads(a.pose) if a.pose else None
        views = [v for v in a.views.split(",") if v]
        report = {}
        for glb in a.glb:
            res, logs = asyncio.run(shoot(port, glb, a.out, views, pose, a.extra))
            name = Path(glb).stem
            info = next(iter(res.values()))["info"]
            report[name] = {"tris": info.get("tris"), "size": info.get("size"), "materials": info.get("materials"), "bones": info.get("bones"),
                            "error": info.get("error"), "logs": logs[:10], "sheet": sheet(a.out, name, views)}
    finally:
        if proc: proc.terminate()
    print(json.dumps(report, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
