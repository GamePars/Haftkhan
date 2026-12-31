#!/usr/bin/env python3
"""Build every world model from Blender: obstacles.py, deco.py, examples.py (exemplars), pickups.py — then regenerate
the game registry (game/src/gfx/models.props.js) and print a budget table.
Usage:
  blender --background --factory-startup --python-exit-code 1 --python blender/world/build_all.py -- [filter ...]
  (run inside Blender; each recipe module is imported and its MODELS built; a filter selects models by substring)"""
import os, sys, importlib, json, struct

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import lib

flt = [a for a in (sys.argv[len(sys.argv) - sys.argv[::-1].index("--"):] if "--" in sys.argv else []) if not a.endswith(".glb")]
report = {}
for mod in ("obstacles", "deco", "examples", "pickups"):
    m = importlib.import_module(mod)
    for name, fn in m.MODELS.items():
        if flt and not any(f in name for f in flt): continue
        try:
            lib.begin(name); fn()
            ob, st = lib.finish(lib.PROPS, name=name, rig=m.RIGS.get(name) if hasattr(m, "RIGS") else None)
            lib.report(st)
            report[name] = {"tris": st["tris"], "verts": st["verts"], "bytes": st["bytes"], "bones": st.get("bones", [])}
        except Exception:
            import traceback; traceback.print_exc(); print("FAILED", name)
print("BUILD_ALL", json.dumps({"models": len(report), "tris": sum(v["tris"] for v in report.values()), "bytes": sum(v["bytes"] for v in report.values())}))
import registry  # regenerate game/src/gfx/models.props.js (new models must be registered before the next build)
