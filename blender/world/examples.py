"""Haft Khan world props — exemplar recipes (style reference for every other model).
Run via build_all.py, or:  blender --background --factory-startup --python-exit-code 1 --python examples.py -- [name-filter]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import hexc, mix, shade, warm, em, P, M, T, bevel, jitter


def ob_log():
    """خان ۱ low obstacle: fallen log across the lane, top ≈ 0.95 m, mossy, broken end with rings."""
    bark, dark, light = hexc('#6e4726'), hexc('#3a2010'), hexc('#9a7248')
    moss, moss2 = hexc('#4e8a34'), hexc('#78a844')
    prof = [(0.30, -1.12), (0.36, -1.0), (0.43, -0.55), (0.45, 0.1), (0.42, 0.65), (0.36, 1.02), (0.24, 1.12)]
    tr = lib.lathe(prof, n=14)
    jitter(tr, 0.025, 2.4, seed=3, along=0.3)
    T(tr, M(pos=(0, 0, 0.44), rot=(0, math.pi / 2, 0.08)))
    barkp = lib.p_bark(bark, dark, light, scale=5.5, seed=2, along=0.18)
    def f(co, n):
        c = lib.ao(barkp, 0, 0.9, 0.35)(co, n)
        k = max(0.0, (n.z - 0.25) * 1.5) * (0.55 + 0.45 * math.sin(co.x * 2.3 + co.y * 2.0 + co.z * 3.1))
        return mix(c, mix(moss, moss2, 0.5 + 0.5 * math.sin(co.z * 9 + co.x * 4)), k)
    P.paint(P.add(tr, name="trunk", sharp=70), f)
    # broken end cap with rings (slightly darker disc), on the -X side facing the rider
    cap = lib.cone(0.30, 0.30, 0.03, 14)
    T(cap, M(pos=(-1.12, 0, 0.44), rot=(0, math.pi / 2, 0.08)))
    P.paint(P.add(cap, name="cap"), lib.p_rings(shade(light, 1.1), dark, axis='x', spacing=0.07))
    # branch stubs
    for x, y, z, r, l, rz in [(0.45, 0.05, 0.80, 0.10, 0.34, 1.1), (-0.55, -0.08, 0.82, 0.085, 0.26, -0.7), (0.0, -0.05, 0.86, 0.07, 0.2, 0.2)]:
        s = bevel(lib.cone(r * 0.8, r * 0.95, l, 7), 0.015, 1)
        T(s, M(pos=(x, y, z), rot=(0.35, 0, rz)))
        P.paint(P.add(s, name="stub"), lib.p_bark(bark, dark, scale=7))
    # root spurs at the +X end
    for a, ln in ((-0.9, 0.55), (0.3, 0.42), (1.7, 0.5)):
        r = lib.cone(0.035, 0.13, ln, 6)
        T(r, M(pos=(1.02, 0.0, 0.36), rot=(0.75, 0, -0.75 - 0.2 * a)))
        P.paint(P.add(r, name="root", sharp=70), lib.ao(lib.p_bark(shade(bark, 0.85), dark, scale=7), 0, 0.5, 0.4))
    # two mushrooms on top (tiny accents)
    for x, y in ((-0.2, -0.22), (0.25, -0.3)):
        st = lib.cyl(0.035, 0.09, 6); T(st, M(pos=(x, y, 0.9)))
        P.paint(P.add(st), lib.p_uniform(hexc('#efe4cc')))
        cp = lib.lathe([(0.0, 0.06), (0.07, 0.045), (0.11, 0.0)], 10)
        T(cp, M(pos=(x, y, 0.97)))
        P.paint(P.add(cp, sharp=70), lib.p_uniform(hexc('#d9583b')))


def de_cypress():
    """سرو — the Persian garden tree: dark flame, feathery lobes, short trunk. h ≈ 9.5 m."""
    leaf, leaf2, tip = hexc('#1d4330'), hexc('#2d6a44'), hexc('#5f9c5a')
    trunk, tdark = hexc('#4a3322'), hexc('#2a1a10')
    t = lib.cone(0.17, 0.10, 1.6, 8)
    jitter(t, 0.02, 3, seed=2)
    T(t, M(pos=(0.03, 0, 0.8), rot=(0.03, 0.02, 0)))
    P.paint(P.add(t, name="trunk"), lib.ao(lib.p_bark(trunk, tdark, hexc('#7a5a3a'), scale=7, seed=1), 0, 1.4, 0.4))
    # flame-shaped lathe
    prof = [(0.02, 0.75), (0.52, 1.45), (0.88, 2.35), (1.08, 3.4), (1.13, 4.5), (1.02, 5.6), (0.86, 6.6), (0.64, 7.5), (0.42, 8.3), (0.22, 9.0), (0.07, 9.5), (0.0, 9.8)]
    fol = lib.lathe(prof, n=18)
    for v in fol.verts:
        r = math.hypot(v.co.x, v.co.y)
        if r > 1e-4:
            a = math.atan2(v.co.y, v.co.x)
            k = 1.0 + 0.11 * math.sin(a * 6 + v.co.z * 0.8) + 0.06 * math.sin(a * 10 - v.co.z * 1.5) * (r / 1.13)
            v.co.x *= k; v.co.y *= k
    jitter(fol, 0.05, 1.6, seed=5)
    noise = lib.p_noise(leaf, leaf2, scale=1.6, seed=3, octaves=2, contrast=1.4)
    def f(co, n):
        c = noise(co, n)
        a = math.atan2(co.y, co.x)
        lobe = math.sin(a * 6 + co.z * 0.8) * 0.5 + 0.5          # feathery ridges
        c = mix(c, leaf2, lobe * 0.35)
        c = mix(c, tip, max(0.0, (co.z - 3.5) / 6.5) ** 1.3 * 0.85)
        c = mix(c, tip, max(0.0, n.z) * 0.25)
        return lib.darken(c, n, 0.35)
    P.paint(P.add(fol, name="foliage", sharp=80), f)
    # side tufts poking out of the flame
    for a, z, r, s in ((0.4, 2.0, 1.0, 0.5), (2.6, 2.9, 1.05, 0.45), (4.4, 1.7, 0.95, 0.55), (1.4, 4.0, 1.0, 0.4), (5.3, 3.3, 1.0, 0.38)):
        b = lib.blob(r, 2, 0.14, 1.8, seed=int(a * 10))
        T(b, M(pos=(math.cos(a) * r, math.sin(a) * r, z), scale=(s * 0.8, s * 0.8, s * 1.5)))
        P.paint(P.add(b, name="tuft", sharp=80), lambda co, n, c0=f: c0(co, n))


def de_column():
    """ستون — Persian column: plinth, torus base, fluted shaft with entasis, bracket capital. h ≈ 6 m."""
    stone, sdark, slight = hexc('#cdb992'), hexc('#8f7c5a'), hexc('#e8d9b8')
    teal, gold = hexc('#2bb3a3'), hexc('#e8b84a')
    def paint_s(c, n, z):
        base = lib.p_noise(c, shade(c, 0.85), scale=2.5, seed=4)(c, n)
        return lib.ao(lambda c_, n_: base, 0, 6, 0.3)(c, n)
    def stone_paint(c=stone):
        base = lib.top_light(lib.p_noise(c, shade(c, 0.8), scale=2.5, seed=4), 0.2)
        return lib.ao(base, 0, 6.0, 0.35)
    # plinth + torus base
    b = bevel(lib.cube(), 0.06, 2); T(b, M(pos=(0, 0, 0.22), scale=(1.7, 1.7, 0.44)))
    P.paint(P.add(b, name="plinth"), stone_paint(sdark))
    base = lib.lathe([(0.62, 0.44), (0.78, 0.5), (0.84, 0.62), (0.76, 0.74), (0.6, 0.78)], 18)
    P.paint(P.add(base, name="base", sharp=60), stone_paint())
    # shaft: 24 segments, fluted by angle
    shaft = lib.lathe([(0.58, 0.78), (0.6, 1.3), (0.56, 2.6), (0.5, 3.9), (0.44, 5.1)], 24)
    for v in shaft.verts:
        a = math.atan2(v.co.y, v.co.x)
        k = 1.0 - 0.055 * (0.5 + 0.5 * math.cos(a * 12))
        v.co.x *= k; v.co.y *= k
    sp = lib.p_noise(stone, shade(stone, 0.86), scale=3.0, seed=7)
    def shaftcol(co, n):
        c = sp(co, n)
        a = math.atan2(co.y, co.x)
        fl = (0.5 + 0.5 * math.cos(a * 12)) ** 2
        return shade(c, 1.0 - 0.22 * fl)
    shaftp = lib.ao(shaftcol, 0.8, 5.1, 0.3)
    P.paint(P.add(shaft, name="shaft", sharp=70), shaftp)
    # capital: neck ring, two-tier brackets, abacus; turquoise band
    ring = lib.lathe([(0.47, 5.1), (0.62, 5.2), (0.6, 5.3), (0.5, 5.36)], 18)
    P.paint(P.add(ring, name="neckring", sharp=60), stone_paint(slight))
    for tier, (w, h, z) in enumerate(((1.25, 0.36, 5.54), (1.62, 0.36, 5.9))):
        br = bevel(lib.cube(), 0.05, 2); T(br, M(pos=(0, 0, z), scale=(w, w, h)))
        P.paint(P.add(br, name="bracket"), stone_paint(stone if tier == 0 else slight))
    band = bevel(lib.cube(), 0.02, 1); T(band, M(pos=(0, 0, 6.12), scale=(1.9, 1.9, 0.1)))
    P.paint(P.add(band, name="tileband"), lib.p_noise(teal, shade(teal, 0.75), scale=9, seed=2))
    ab = bevel(lib.cube(), 0.05, 2); T(ab, M(pos=(0, 0, 6.3), scale=(2.0, 2.0, 0.26)))
    P.paint(P.add(ab, name="abacus"), stone_paint(slight))


MODELS = {"ob_log": ob_log, "de_cypress": de_cypress, "de_column": de_column}
if __name__ == "__main__":
    flt = (sys.argv[sys.argv.index("--") + 1:] or [""])[0] if "--" in sys.argv else ""
    for name, fn in MODELS.items():
        if flt and flt not in name: continue
        lib.begin(name); fn(); ob, st = lib.finish(lib.PROPS, name=name); lib.report(st)
