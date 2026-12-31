"""Pick-ups (Blender bpy recipes): Simorgh feather, گرز گاوسر mace head, جام جم goblet. Float at y ≈ 1.3 in the game
(the game spins them). Sizes ≈ 0.9–1.2 m so they read at 30 m. Run:
  blender --background --factory-startup --python-exit-code 1 --python pickups.py -- [filter]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import hexc, mix, shade, em, P, M, T, bevel, jitter


def pu_feather():
    """Simorgh feather: cream shaft, orange→gold vane with teal tips (Simorgh palette), softly glowing"""
    shaft = hexc('#fff1b5'); o1, o2, teal = hexc('#ff9d2a'), hexc('#ffd34d'), hexc('#2bb3a3')
    core = lib.tube([(0, 0, -0.5), (0, 0, 0.45)], [0.028, 0.012], n=6)
    P.paint(P.add(core, name="shaft"), lib.p_gradient(shade(shaft, 0.8), shaft, -0.5, 0.45))
    path, widths = [], []
    for k in range(9):
        t = k / 8
        path.append((0.06 * math.sin(t * 2.2), 0.0, -0.2 + t * 0.95))
        widths.append(0.62 * math.sin(min(1.0, t * 1.15) * math.pi) ** 0.7 * (0.78 if k % 2 else 1.0) + 0.06)   # serrated
    vane = lib.strip(path, widths, 0.03, (0, 1, 0))
    def vp(co, n):
        c = mix(o1, o2, (co.z + 0.2) / 0.95)
        c = mix(c, teal, max(0.0, (co.z - 0.6) / 0.15) * 1.2)
        c = lib.darken(c, n, 0.25)
        return em(c, 0.1)   # barely glowing: the vane keeps its orange→gold colour; only the quill tip glows
    P.paint(P.add(vane, name="vane", sharp=80), vp)
    # quill tip glow
    tip = lib.cone(0.012, 0.0, 0.1, 5); T(tip, M(pos=(0, 0, 0.5)))
    P.paint(P.add(tip, name="tip"), lib.p_uniform(em(hexc('#fff6cc'), 1.4)))


def pu_mace():
    """گرز گاوسر: dark wood handle, steel flanged head with a gold band — the invincibility pick-up"""
    wood = lib.ao(lib.p_bark(hexc('#4a3220'), hexc('#1e1006'), hexc('#7a5a3a'), scale=9, seed=2), 0, 1.0, 0.2)
    steel = lib.top_light(lib.p_noise(hexc('#c9ced6'), hexc('#6f7680'), scale=8, seed=3), 0.4)
    gold = lib.top_light(lib.p_noise(hexc('#e8b84a'), hexc('#b98a1e'), scale=8, seed=4), 0.35)
    h = lib.cyl(0.045, 1.0, 8); T(h, M(pos=(0, 0, -0.25)))
    P.paint(P.add(h, name="handle"), wood)
    pommel = lib.sphere(0.07, 8, 6); T(pommel, M(pos=(0, 0, -0.76)))
    P.paint(P.add(pommel, name="pommel"), gold)
    head = lib.sphere(0.22, 10, 7); T(head, M(pos=(0, 0, 0.4), scale=(1, 1, 1.15)))
    P.paint(P.add(head, name="head"), steel)
    for i in range(6):  # flanges
        a = i * math.tau / 6
        f = bevel(lib.cube(), 0.012, 1); T(f, M(pos=(0.22 * math.cos(a), 0.22 * math.sin(a), 0.4), rot=(0, 0, a), scale=(0.12, 0.04, 0.42)))
        P.paint(P.add(f, name="flange", sharp=45), steel)
    band = lib.torus(0.12, 0.03, 12, 6); T(band, M(pos=(0, 0, 0.18)))
    P.paint(P.add(band, name="band"), gold)
    top = lib.lathe([(0.0, 0.0), (0.08, 0.02), (0.1, 0.08), (0.05, 0.14), (0.0, 0.18)], 8); T(top, M(pos=(0, 0, 0.63)))
    P.paint(P.add(top, name="top"), lib.p_uniform(em(hexc('#ffd873'), 0.6)))


def pu_goblet():
    """جام جم: golden goblet (Jām-e Jam) with turquoise inlay band and a glowing rim"""
    gold = lib.top_light(lib.p_noise(hexc('#e8b84a'), hexc('#c9941e'), scale=6, seed=5), 0.35)
    teal = hexc('#2bb3a3')
    base = lib.lathe([(0.34, 0.0), (0.34, 0.06), (0.12, 0.1), (0.07, 0.14), (0.07, 0.5), (0.16, 0.56), (0.3, 0.62), (0.38, 0.72), (0.4, 0.9), (0.42, 0.96)], 14, close_bottom=True, close_top=False)
    def gp(co, n):
        c = gold(co, n)
        if 0.56 < co.z < 0.64: c = mix(c, teal, 0.85)      # inlay band
        return lib.darken(c, n, 0.3)
    P.paint(P.add(base, name="cup", sharp=60), gp)
    rim = lib.torus(0.42, 0.022, 16, 6); T(rim, M(pos=(0, 0, 0.97)))
    P.paint(P.add(rim, name="rim"), lib.p_uniform(em(hexc('#ffd873'), 0.8)))
    wine = lib.cone(0.4, 0.4, 0.02, 16); T(wine, M(pos=(0, 0, 0.93)))
    P.paint(P.add(wine, name="wine"), lib.p_uniform(em(hexc('#7be0ff'), 0.6)))
    for i in range(8):  # gems around the band
        a = i * math.tau / 8
        g = lib.ico(0.03, 0); T(g, M(pos=(math.cos(a) * 0.325, math.sin(a) * 0.325, 0.6)))
        P.paint(P.add(g, name="gem", sharp=20), lib.p_uniform(em(hexc('#ffe9a8'), 0.9)), per_face=True)


MODELS = {'pu_feather': pu_feather, 'pu_mace': pu_mace, 'pu_goblet': pu_goblet}
if __name__ == "__main__":
    flt = (sys.argv[len(sys.argv) - sys.argv[::-1].index("--")] if "--" in sys.argv else "")  # the separator is the LAST '--'
    for name, fn in MODELS.items():
        if flt and flt not in name: continue
        try:
            lib.begin(name); fn(); ob, st = lib.finish(lib.PROPS, name=name); lib.report(st)
        except Exception:
            import traceback; traceback.print_exc(); print("FAILED", name)
