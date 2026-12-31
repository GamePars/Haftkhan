"""Haft Khan world props — exemplar recipe (the Persian column) and the module pattern every recipe file follows:
    lib.begin(name); parts...; ob, st = lib.finish(lib.PROPS, name=name); lib.report(st)
The real recipe sets live in obstacles.py, deco.py and pickups.py.
Run:  blender --background --factory-startup --python-exit-code 1 --python examples.py -- [name-filter]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import hexc, mix, shade, warm, em, P, M, T, bevel, jitter


def de_column():
    """ستون — Persian column: plinth, torus base, fluted shaft with entasis, bracket capital, turquoise band. h ≈ 6.4 m."""
    stone, sdark, slight = hexc('#cdb992'), hexc('#8f7c5a'), hexc('#e8d9b8')
    teal = hexc('#2bb3a3')
    def stone_paint(c):
        base = lib.top_light(lib.p_noise(c, shade(c, 0.8), scale=2.5, seed=4), 0.2)
        return lib.ao(base, 0, 6.0, 0.35)
    b = bevel(lib.cube(), 0.06, 2); T(b, M(pos=(0, 0, 0.22), scale=(1.7, 1.7, 0.44)))
    P.paint(P.add(b, name="plinth", sharp=50), stone_paint(sdark))
    base = lib.lathe([(0.62, 0.44), (0.78, 0.5), (0.84, 0.62), (0.76, 0.74), (0.6, 0.78)], 18)
    P.paint(P.add(base, name="base", sharp=60), stone_paint(stone))
    shaft = lib.lathe([(0.58, 0.78), (0.6, 1.3), (0.56, 2.6), (0.5, 3.9), (0.44, 5.1)], 24)
    for v in shaft.verts:
        a = math.atan2(v.co.y, v.co.x); k = 1.0 - 0.055 * (0.5 + 0.5 * math.cos(a * 12)); v.co.x *= k; v.co.y *= k
    sp = lib.p_noise(stone, shade(stone, 0.86), scale=3.0, seed=7)
    def shaftcol(co, n):
        c = sp(co, n)
        fl = (0.5 + 0.5 * math.cos(math.atan2(co.y, co.x) * 12)) ** 2
        return shade(c, 1.0 - 0.22 * fl)
    P.paint(P.add(shaft, name="shaft", sharp=70), lib.ao(shaftcol, 0.8, 5.1, 0.3))
    ring = lib.lathe([(0.47, 5.1), (0.62, 5.2), (0.6, 5.3), (0.5, 5.36)], 18)
    P.paint(P.add(ring, name="neckring", sharp=60), stone_paint(slight))
    for tier, (w, h, z) in enumerate(((1.25, 0.36, 5.54), (1.62, 0.36, 5.9))):
        br = bevel(lib.cube(), 0.05, 2); T(br, M(pos=(0, 0, z), scale=(w, w, h)))
        P.paint(P.add(br, name="bracket", sharp=50), stone_paint(stone if tier == 0 else slight))
    band = bevel(lib.cube(), 0.02, 1); T(band, M(pos=(0, 0, 6.12), scale=(1.9, 1.9, 0.1)))
    P.paint(P.add(band, name="tileband", sharp=50), lib.p_noise(teal, shade(teal, 0.75), scale=9, seed=2))
    ab = bevel(lib.cube(), 0.05, 2); T(ab, M(pos=(0, 0, 6.3), scale=(2.0, 2.0, 0.26)))
    P.paint(P.add(ab, name="abacus", sharp=50), stone_paint(slight))


MODELS = {"de_column": de_column}
if __name__ == "__main__":
    flt = (sys.argv[len(sys.argv) - sys.argv[::-1].index("--")] if "--" in sys.argv else "")  # the separator is the LAST '--'
    for name, fn in MODELS.items():
        if flt and flt not in name: continue
        lib.begin(name); fn(); ob, st = lib.finish(lib.PROPS, name=name); lib.report(st)
