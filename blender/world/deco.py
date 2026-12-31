"""Set-dressing props (Blender bpy recipes): trees, rocks, ruins, camp objects, the road gate, near-road plants.
Every model: one mesh, one VC material, single glTF primitive (instanced in the game). Blender +Z up, ground z=0,
the player looks at the −Y side. Trees start at z=0 (the game's wind sway is weighted by (z/height)^2).
Run:  blender --background --factory-startup --python-exit-code 1 --python deco.py -- [filter]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import hexc, mix, shade, warm, em, P, M, T, bevel, jitter
import bmesh

# material painters shared with obstacles.py (kept local to avoid import side effects)
def stone(base, dark=None, scale=2.2, seed=1, aoA=0.3, aoH=3.2, top=0.2, strata=0.0, period=0.35):
    dark = dark or shade(base, 0.8)
    nz = lib.p_noise(base, dark, scale=scale, seed=seed, octaves=2)
    st = lib.p_strata(base, dark, period, seed)
    def f(co, n):
        c = nz(co, n)
        if strata: c = mix(c, st(co, n), strata)
        return c
    return lib.ao(lib.top_light(f, top), 0, aoH, aoA)


def sandstone(base='#d2b07a', seed=1, aoA=0.25, aoH=3.2, strata=0.5):
    b = hexc(base)
    return stone(b, shade(b, 0.72), scale=1.8, seed=seed, aoA=aoA, aoH=aoH, strata=strata, period=0.42)


def brick(tones=None, course=0.2, width=0.44, seed=0, aoA=0.3, aoH=2.0):
    tones = tones or [hexc('#b9683f'), hexc('#a85a38'), hexc('#c77a4a'), hexc('#9a4e30')]
    bp = lib.p_brick(tones, course, width, 'z', seed)
    return lib.ao(bp, 0, aoH, aoA)


def wood(base='#6e4726', dark='#3a2010', light='#9a7248', scale=5.0, seed=1, along=0.25, aoA=0.35, aoH=3.0):
    return lib.ao(lib.p_bark(hexc(base), hexc(dark), hexc(light), scale=scale, seed=seed, along=along), 0, aoH, aoA)


def plank(base='#8a5a32', seed=2, along=1.0, aoA=0.2, aoH=2.0):
    return lib.ao(lib.p_bark(hexc(base), shade(hexc(base), 0.62), shade(hexc(base), 1.2), scale=2.2, seed=seed, along=along), 0, aoH, aoA)


def iron(base='#4a4a52', seed=3):
    b = hexc(base)
    return lib.top_light(lib.p_noise(b, shade(b, 0.55), scale=5, seed=seed), 0.35)


def cloth(base, stripe=None, period=0.3, axis='x', aoA=0.15, aoH=3.2):
    stripe = stripe or shade(base, 1.35)
    def f(co, n):
        u = co.x if axis == 'x' else co.z
        t = (math.sin(u / period * math.pi) * 0.5 + 0.5) ** 0.6
        return mix(base, stripe, t)
    return lib.ao(f, 0, aoH, aoA)


def leafy(base, light, dark, scale=1.6, seed=1, dark_under=0.4, top=0.25, aoA=0.0, aoH=1.0):
    nz = lib.p_noise(base, dark, scale=scale, seed=seed, octaves=2, contrast=1.3)
    def f(co, n):
        c = nz(co, n)
        c = mix(c, light, max(0.0, (n.z - 0.2) * 1.2))
        c = lib.darken(c, n, dark_under)
        return c
    return lib.ao(f, 0, aoH, aoA) if aoA else f


def crystal(base='#7be0ff', deep='#3a8fc0', light='#dff6ff', glow_k=0.5):
    b, d, l = hexc(base), hexc(deep), hexc(light)
    def f(co, n):
        c = mix(d, b, 0.5 + 0.5 * n.z)
        c = mix(c, l, max(0.0, n.z - 0.45) * 1.5)
        return em(c, glow_k)
    return f


def blob_at(x, y, z, r, painter, squash=(1, 1, 1), seed=1, sub=2, amp=0.14, freq=1.6):
    bm = lib.blob(r, sub, amp, freq, seed=seed, squash=squash)
    T(bm, M(pos=(x, y, z)))
    o = P.add(bm, name="blob", sharp=80); P.paint(o, painter); return o


def trunk(pts, r0, r1, n=8, painter=None, flare=1.8, seed=0, spurs=True):
    """tapered, bent trunk along pts (bottom -> top) with a root flare; optional root spurs at the base"""
    m = len(pts) - 1
    radii = [r1 + (r0 - r1) * (1 - i / m) ** 1.15 * (1 + (flare - 1) * math.exp(-i / m * 7)) for i in range(m + 1)]
    bm = lib.tube(pts, radii, n=n)
    jitter(bm, r0 * 0.12, 1.6, seed=seed)
    P.paint(P.add(bm, name="trunk", sharp=70), painter)
    if spurs:
        x, y, z = pts[0]
        for a in (0.4, 2.5, 4.6):
            s = lib.cone(0.04, r0 * 0.55, r0 * 2.6, 5)
            T(s, M(pos=(x + math.cos(a) * r0 * 1.1, y + math.sin(a) * r0 * 1.1, z + r0 * 0.25), rot=(0.9 * math.sin(a), -0.9 * math.cos(a), 0)))
            P.paint(P.add(s, name="root", sharp=70), painter)


# ================================================================== trees
def de_cypress():
    """سرو — the Persian garden tree: dark flame with feathery vertical lobes, slight lean, short trunk. h ≈ 9.5"""
    leaf, leaf2, tip = hexc('#1d4330'), hexc('#2d6a44'), hexc('#5f9c5a')
    t = lib.cone(0.17, 0.1, 1.6, 8); jitter(t, 0.02, 3, seed=2)
    T(t, M(pos=(0.03, 0, 0.8), rot=(0.03, 0.02, 0)))
    P.paint(P.add(t, name="trunk"), lib.ao(lib.p_bark(hexc('#4a3322'), hexc('#2a1a10'), hexc('#7a5a3a'), scale=7, seed=1), 0, 1.4, 0.4))
    prof = [(0.02, 0.75), (0.52, 1.45), (0.88, 2.35), (1.08, 3.4), (1.13, 4.5), (1.02, 5.6), (0.86, 6.6), (0.64, 7.5), (0.42, 8.3), (0.22, 9.0), (0.07, 9.5), (0.0, 9.8)]
    fol = lib.lathe(prof, n=20)
    for v in fol.verts:
        r = math.hypot(v.co.x, v.co.y)
        if r > 1e-4:
            a = math.atan2(v.co.y, v.co.x)
            k = 1.0 + 0.17 * math.sin(a * 6 + v.co.z * 0.8) + 0.09 * math.sin(a * 10 - v.co.z * 1.5) * (r / 1.13)
            v.co.x *= k; v.co.y *= k
    jitter(fol, 0.06, 1.6, seed=5)
    for v in fol.verts:  # graceful lean
        v.co.x += 0.28 * (v.co.z / 9.8) ** 2; v.co.y += 0.12 * (v.co.z / 9.8) ** 2
    noise = lib.p_noise(leaf, leaf2, scale=1.6, seed=3, octaves=2, contrast=1.4)
    def f(co, n):
        c = noise(co, n)
        a = math.atan2(co.y, co.x)
        lobe = math.sin(a * 6 + co.z * 0.8) * 0.5 + 0.5
        c = mix(c, leaf2, lobe * 0.35)
        c = mix(c, tip, max(0.0, (co.z - 3.5) / 6.5) ** 1.3 * 0.85)
        c = mix(c, tip, max(0.0, n.z) * 0.25)
        return lib.darken(c, n, 0.35)
    P.paint(P.add(fol, name="foliage", sharp=80), f)


def de_acacia():
    """umbrella thorn tree: forked trunk, flat wide canopy, bare tips poking out. 7×6×6"""
    barkp = wood('#5a3f28', '#2a1608', '#8a6a40', scale=4, seed=21, aoA=0.4, aoH=3.5)
    lp = leafy(hexc('#4f8a3a'), hexc('#9cc44a'), hexc('#2f6a30'), scale=1.3, seed=22, dark_under=0.5, top=0.3)
    trunk([(0, 0, 0), (0.05, 0, 1.0), (-0.05, 0.05, 2.0), (0.1, 0, 2.9)], 0.26, 0.2, 8, barkp, flare=2.2, seed=1)
    for a, l in ((0.3, 1.9), (1.9, 2.0), (3.4, 1.8), (5.0, 1.9)):  # forked branches
        pts = [(0.05, 0, 2.7), (math.cos(a) * l * 0.45, math.sin(a) * l * 0.45, 3.6), (math.cos(a) * l, math.sin(a) * l, 4.6)]
        bm = lib.tube(pts, [0.17, 0.13, 0.07], n=6); jitter(bm, 0.02, 2, seed=int(a * 10))
        P.paint(P.add(bm, name="branch", sharp=70), barkp)
    for x, y, z, r, sq in ((-1.2, 0.5, 5.0, 1.7, (1.25, 1.1, 0.5)), (1.3, -0.4, 5.1, 1.9, (1.3, 1.0, 0.5)), (0.1, 0.8, 5.3, 1.6, (1.2, 1.1, 0.5)), (-0.3, -1.1, 5.0, 1.4, (1.2, 1.0, 0.5)), (0.4, 0, 5.9, 1.1, (1.2, 1.1, 0.55))):
        blob_at(x, y, z, r, lp, squash=sq, seed=int(z * 10 + x))
    for a in (0.9, 2.7, 4.6):  # bare twig tips
        bm = lib.tube([(math.cos(a) * 1.4, math.sin(a) * 1.2, 4.9), (math.cos(a) * 2.3, math.sin(a) * 1.9, 5.5)], [0.05, 0.02], n=4)
        P.paint(P.add(bm, name="twig", sharp=70), barkp)


def de_palm():
    """date palm: leaning ringed trunk, 10 drooping serrated fronds, date cluster. 5×5×8.5"""
    tp = wood('#8f6f3f', '#4a3418', '#b89466', scale=3.5, seed=31, along=0.1, aoA=0.45, aoH=2.5)
    pts = [(0, 0, 0), (0.0, 0, 1.5), (0.12, 0, 3.0), (0.3, 0.05, 4.4), (0.5, 0.0, 5.6)]
    def ringp(co, n):
        c = tp(co, n)
        return mix(c, shade(c, 0.7), (math.sin(co.z * 11 + co.x * 3) * 0.5 + 0.5) ** 2 * 0.5)
    trunk(pts, 0.24, 0.16, 8, ringp, flare=1.7, seed=3)
    g, g2 = hexc('#3f8a4a'), hexc('#67b04a')
    fp = leafy(g, g2, hexc('#2a6430'), scale=2.5, seed=32, dark_under=0.3, top=0.15)
    R = lib.RNG
    for i in range(10):
        a = i * math.tau / 10 + R.uniform(-0.15, 0.15)
        L = 3.0 + R.uniform(-0.4, 0.5); droop = 0.35 + R.uniform(0, 0.25)
        path, widths = [], []
        for k in range(7):
            t = k / 6
            r = 0.3 + L * t
            path.append((0.5 + math.cos(a) * r, math.sin(a) * r, 5.65 + 0.9 * t - droop * t * t * 4.5))
            widths.append(0.42 * (1 - t) * (0.75 if k % 2 else 1.0) + 0.05)   # serrated edge
        fr = lib.strip(path, widths, 0.025, (0, 0, 1))
        P.paint(P.add(fr, name="frond", sharp=80), fp)
    for i in range(9):  # dates
        a = i * 2.1
        d = lib.sphere(0.08, 6, 4); T(d, M(pos=(0.5 + math.cos(a) * 0.22, math.sin(a) * 0.22, 5.3 - (i % 3) * 0.12)))
        P.paint(P.add(d, name="date"), lib.p_uniform(hexc('#d9842a')))


def de_pine():
    """snow conifer: 4 layered canopies with snow-capped tiers. 4×4×8"""
    lp = leafy(hexc('#2a5a48'), hexc('#4f8a70'), hexc('#1a3f34'), scale=1.8, seed=41, dark_under=0.45, top=0.2)
    snow = hexc('#f4f9ff')
    t = lib.cone(0.16, 0.11, 1.4, 7); T(t, M(pos=(0, 0, 0.7)))
    P.paint(P.add(t, name="trunk"), wood('#4a3322', '#2a1a10', '#7a5a3a', scale=7, aoA=0.4, aoH=1.4))
    for i, (z0, r, h) in enumerate(((0.9, 1.9, 2.3), (2.4, 1.55, 2.1), (3.8, 1.2, 1.9), (5.1, 0.8, 1.7))):
        tier = lib.lathe([(0.04, z0), (r * 0.9, z0 + 0.12), (r, z0 + 0.28), (r * 0.75, z0 + h * 0.5), (r * 0.4, z0 + h * 0.8), (0.0, z0 + h)], 12, close_bottom=False, close_top=False)
        for v in tier.verts:
            a = math.atan2(v.co.y, v.co.x); k = 1 + 0.08 * math.sin(a * 7 + z0 * 3)
            v.co.x *= k; v.co.y *= k
        jitter(tier, 0.04, 1.4, seed=10 + i)
        def f(co, n):
            c = lp(co, n)
            up = max(0.0, (n.z - 0.45) * 2.2) * (0.55 + 0.45 * math.sin(co.x * 4 + co.y * 4 + i))
            return mix(c, snow, up)
        P.paint(P.add(tier, name="tier", sharp=60), f)


def de_deadtree():
    """leafless twisted tree. 4×4×6.5"""
    wp = wood('#4a3a44', '#1a1016', '#7a6a74', scale=4, seed=51, along=0.12, aoA=0.5, aoH=2.5)
    trunk([(0, 0, 0), (0.1, 0, 1.2), (-0.08, 0.05, 2.4), (0.12, -0.04, 3.5), (0.05, 0, 4.3)], 0.26, 0.14, 7, wp, flare=2.4, seed=5)
    for a, l, z0 in ((0.3, 2.2, 3.2), (1.6, 1.8, 3.6), (2.9, 2.4, 2.8), (4.3, 1.9, 3.4), (5.4, 1.6, 4.0)):
        p0 = (0.05, 0, z0); p1 = (math.cos(a) * l * 0.5, math.sin(a) * l * 0.5, z0 + 0.9); p2 = (math.cos(a + 0.4) * l, math.sin(a + 0.4) * l, z0 + 1.6)
        bm = lib.tube([p0, p1, p2], [0.11, 0.07, 0.03], n=5); jitter(bm, 0.02, 2.5, seed=int(a * 10))
        P.paint(P.add(bm, name="branch", sharp=70), wp)
        bm = lib.tube([p1, (p1[0] * 0.9 + 0.6 * math.sin(a), p1[1] * 0.9 - 0.5 * math.cos(a), p1[2] + 0.8)], [0.05, 0.02], n=4)
        P.paint(P.add(bm, name="twig", sharp=70), wp)


def de_bush():
    """rounded shrub with a few blossoms. 2×1.8×1.2"""
    lp = leafy(hexc('#3f7a3a'), hexc('#7fae48'), hexc('#245a2c'), scale=2.2, seed=61, dark_under=0.45, top=0.3)
    for i, (x, y, z, r, sq) in enumerate(((0, 0, 0.62, 0.62, (1.1, 1, 0.85)), (-0.55, 0.2, 0.45, 0.45, (1, 0.9, 0.8)), (0.55, -0.15, 0.48, 0.5, (0.95, 1, 0.8)), (0.1, 0.4, 0.85, 0.4, (1.1, 0.9, 0.75)))):
        blob_at(x, y, z, r, lp, squash=sq, seed=60 + i)
    R = lib.RNG
    for i in range(7):
        a = R.uniform(0, math.tau); b = lib.sphere(0.04, 6, 4)
        T(b, M(pos=(math.cos(a) * 0.55 * R.uniform(0.6, 1.1), math.sin(a) * 0.45 * R.uniform(0.6, 1.1), 0.85 + R.uniform(0, 0.25))))
        P.paint(P.add(b, name="blossom"), lib.p_uniform(hexc('#ffd6e0') if i % 2 else hexc('#fff6d6')))


# ================================================================== rocks / ruins
def _rock(r, sub, sq, seed, seedp, painter_kw):
    rk = lib.rock(r, sub, 0.28, 1.3, seed=seed, squash=sq)
    T(rk, M(pos=(0, 0, r * sq[2] * 0.25 + 0.02)))
    P.paint(P.add(rk, name="rock", sharp=34), stone(hexc('#8f8a80'), hexc('#5a5550'), seed=seedp, aoA=0.45, aoH=r * sq[2] * 1.25, top=0.25, **painter_kw))


def de_rock1(): _rock(0.7, 2, (1.0, 0.8, 0.5), 71, 1, dict(strata=0.3, period=0.25))
def de_rock2(): _rock(1.2, 2, (1.0, 0.8, 0.67), 72, 2, dict(strata=0.4, period=0.4))
def de_rock3(): _rock(1.9, 2, (1.05, 0.8, 0.52), 73, 3, dict(strata=0.6, period=0.45))


def de_brokencolumn():
    """broken column: fluted stump with jagged top, capital block and two drums beside. 3×2.5×2.6"""
    sp = sandstone('#cfb27e', seed=81, aoA=0.35, aoH=2.4)
    shaft = lib.lathe([(0.42, 0.0), (0.44, 0.3), (0.4, 1.6), (0.38, 2.0)], 14, close_bottom=True, close_top=False)
    for v in shaft.verts:
        a = math.atan2(v.co.y, v.co.x); k = 1 - 0.05 * (0.5 + 0.5 * math.cos(a * 10)); v.co.x *= k; v.co.y *= k
    for v in shaft.verts:  # jagged broken top
        if v.co.z > 1.9: v.co.z += 0.25 * math.sin(math.atan2(v.co.y, v.co.x) * 3 + 1.0)
    P.paint(P.add(shaft, name="shaft", sharp=70), sp)
    cap = lib.lathe([(0.42, 0.0), (0.62, 0.12), (0.66, 0.26), (0.56, 0.3)], 14)
    T(cap, M(pos=(-0.9, 0.6, 0.0), rot=(0.35, 0.2, 0.0)))
    P.paint(P.add(cap, name="capital", sharp=60), sp)
    slabm = bevel(lib.cube(), 0.05, 2); T(slabm, M(pos=(-1.2, 0.75, 0.5), rot=(0.35, 0.2, 0.0), scale=(1.0, 1.0, 0.3)))
    P.paint(P.add(slabm, name="abacus", sharp=45), sp)
    for i, (x, y) in enumerate(((1.0, 0.5), (1.45, -0.2))):
        d = lib.cyl(0.4, 0.7, 14); T(d, M(pos=(x, y, 0.4), rot=(0, math.pi / 2, 0.3 * i)))
        P.paint(P.add(d, name="drum", sharp=70), sp)
        ring = lib.cone(0.4, 0.4, 0.02, 14); T(ring, M(pos=(x + 0.36, y, 0.4), rot=(0, math.pi / 2, 0.3 * i)))
        P.paint(P.add(ring, name="drumface"), lib.p_rings(shade(hexc('#cfb27e'), 1.1), hexc('#8f6a3a'), axis='z', spacing=0.07))


def de_arch():
    """ruined free-standing pointed-arch wall with turquoise band. 6×1.2×5"""
    sp = sandstone('#d2b07a', seed=91, aoA=0.3, aoH=5.0, strata=0.4)
    teal, gold = hexc('#2bb3a3'), hexc('#e8b84a')
    for x in (-2.2, 2.2):  # piers
        slabm = bevel(lib.cube(), 0.06, 2); T(slabm, M(pos=(x, 0, 1.8), scale=(1.6, 1.1, 3.6)))
        P.paint(P.add(slabm, name="pier", sharp=45), sp)
    # pointed arch ring: inner curve (two-centred) and outer curve
    def arch_pts(half, z0, rise, n=12, apex_bias=0.0):
        pts = []
        for i in range(n + 1):
            t = i / n
            x = -half + 2 * half * t
            z = z0 + rise * (1 - abs(2 * t - 1)) ** 0.7
            pts.append((x, z))
        return pts
    inner = arch_pts(1.4, 3.6, 1.2, 10); outer = arch_pts(2.2, 3.6, 1.35, 10)
    bm = bmesh.new()
    vi = [bm.verts.new((x, 0, z)) for x, z in inner]; vo = [bm.verts.new((x, 0, z)) for x, z in outer]
    for i in range(len(inner) - 1): bm.faces.new((vi[i], vi[i + 1], vo[i + 1], vo[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=0.9)
    ring = P.add(bm, name="arch", sharp=45); P.paint(ring, sp)
    # spandrel / top wall above the arch
    top = [(x, z) for x, z in outer] + [(2.2, 5.2), (-2.2, 5.2)]
    sp2 = lib.polygon(top, 0.9)
    P.paint(P.add(sp2, name="spandrel", sharp=45), sp)
    # turquoise tile band along the outer curve (thin strip on the −Y face)
    band_pts = arch_pts(2.3, 3.6, 1.36, 10)
    bm = bmesh.new()
    vb = [bm.verts.new((x, -0.47, z + 0.05)) for x, z in band_pts]
    vt = [bm.verts.new((x, -0.47, z + 0.2)) for x, z in band_pts]
    for i in range(len(band_pts) - 1): bm.faces.new((vb[i], vb[i + 1], vt[i + 1], vt[i]))
    bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=0.03)
    P.paint(P.add(bm, name="band", sharp=30), lib.p_uniform(teal))
    # broken crenellation
    for x in (-2.4, -0.8, 0.9, 2.3):
        c = bevel(lib.cube(), 0.03, 1); T(c, M(pos=(x, 0, 5.4 + (0.1 if x < 0 else 0)), scale=(0.7, 0.8, 0.35)))
        P.paint(P.add(c, name="cren", sharp=45), sp)


def de_pool():
    """octagonal stone pool with still water and a fountain. 4.4×4.4×1.1"""
    sp = stone(hexc('#cdb992'), hexc('#8f7c5a'), scale=3, seed=101, aoA=0.35, aoH=0.6, top=0.2)
    rim = lib.lathe([(2.2, 0.0), (2.2, 0.42), (2.05, 0.5), (1.8, 0.5), (1.75, 0.42), (1.75, 0.1)], 8, close_bottom=True, close_top=False)
    T(rim, M(rot=(0, 0, math.pi / 8)))
    P.paint(P.add(rim, name="rim", sharp=30), sp, per_face=True)
    water = lib.cone(1.78, 1.78, 0.02, 16); T(water, M(pos=(0, 0, 0.36)))
    def wp(co, n):
        k = 0.5 + 0.5 * math.sin(co.x * 5 + co.y * 3)
        return em(mix(hexc('#2a9ac0'), hexc('#7be0ff'), k), 0.25)
    P.paint(P.add(water, name="water"), wp)
    spout = lib.lathe([(0.25, 0.0), (0.22, 0.4), (0.12, 0.7), (0.16, 0.85), (0.1, 0.95)], 8); T(spout, M(pos=(0, 0, 0.36)))
    P.paint(P.add(spout, name="spout", sharp=50), sp)
    jet = lib.cone(0.07, 0.14, 0.25, 6); T(jet, M(pos=(0, 0, 1.0)))
    P.paint(P.add(jet, name="jet"), lib.p_uniform(em(hexc('#9fe3ff'), 0.8)))


def de_reeds():
    """reed clump with cattails. 1.8×1.8×2.4"""
    g, g2 = hexc('#6fae52'), hexc('#a6cf6a')
    gp = leafy(g, g2, hexc('#3f7a3a'), scale=3, seed=111, dark_under=0.2, top=0.2)
    R = lib.RNG
    for i in range(16):
        a = R.uniform(0, math.tau); r = R.uniform(0.1, 0.7); h = R.uniform(1.6, 2.4)
        pts = [(math.cos(a) * r, math.sin(a) * r, 0), (math.cos(a) * (r + 0.08), math.sin(a) * (r + 0.08), h * 0.5), (math.cos(a) * (r + 0.28), math.sin(a) * (r + 0.28), h)]
        bm = lib.tube(pts, [0.035, 0.025, 0.008], n=4, cap=False)
        P.paint(P.add(bm, name="blade", sharp=80), gp)
        if i % 4 == 0:
            cat = lib.cyl(0.045, 0.22, 6); T(cat, M(pos=(math.cos(a) * (r + 0.28), math.sin(a) * (r + 0.28), h + 0.05)))
            P.paint(P.add(cat, name="cattail"), lib.p_uniform(hexc('#7a5a2a')))


def de_mushrooms():
    """giant glowing mushroom cluster. 2.2×2.2×2.6"""
    stalk = stone(hexc('#e8dcc6'), hexc('#bfae90'), scale=2.5, seed=6, aoA=0.4, aoH=2.2, top=0.1)
    cap_p = leafy(hexc('#a65ad6'), hexc('#d59af0'), hexc('#5a2a8a'), scale=2.0, seed=9, dark_under=0.55, top=0.25)
    def shroom(x, y, sh, sc):
        st = lib.lathe([(0.3 * sc, 0.0), (0.34 * sc, 0.15 * sc), (0.3 * sc, sh * 0.5), (0.26 * sc, sh * 0.8), (0.3 * sc, sh)], 10)
        jitter(st, 0.02, 2, seed=int(sh * 10))
        T(st, M(pos=(x, y, 0)))
        P.paint(P.add(st, name="stalk", sharp=60), stalk)
        cap = lib.lathe([(0.3 * sc, sh - 0.28 * sc), (0.62 * sc, sh - 0.36 * sc), (0.92 * sc, sh - 0.34 * sc), (1.05 * sc, sh - 0.22 * sc), (1.02 * sc, sh - 0.14 * sc), (0.86 * sc, sh - 0.03 * sc), (0.6 * sc, sh + 0.04 * sc), (0.3 * sc, sh + 0.08 * sc), (0.0, sh + 0.1 * sc)], 14, close_bottom=False, close_top=False)
        T(cap, M(pos=(x, y, 0)))
        P.paint(P.add(cap, name="cap", sharp=60), cap_p)
        gills = lib.cone(0.95 * sc, 0.36 * sc, 0.16 * sc, 14); T(gills, M(pos=(x, y, sh - 0.32 * sc)))
        P.paint(P.add(gills, name="gills"), lib.p_uniform(em(hexc('#c77dff'), 0.55)))
        for a in range(5):
            ang = a * 1.3 + x
            r = 0.1 * sc
            sp = lib.cone(r, r * 0.6, 0.02, 6); T(sp, M(pos=(x + math.cos(ang) * 0.55 * sc, y + math.sin(ang) * 0.55 * sc, sh - 0.02 * sc - 0.3 * sc * 0.55 ** 2), scale=(1, 1, 1)))
            P.paint(P.add(sp, name="spot"), lib.p_uniform(em(hexc('#f3e0ff'), 0.8)))
    shroom(0, 0, 1.9, 1.0); shroom(0.8, 0.3, 1.2, 0.6); shroom(-0.6, -0.4, 0.9, 0.5)


def de_crystal():
    """crystal cluster with a glowing tall prism. 1.6×1.6×2.5"""
    cr = crystal('#7be0ff', '#3a8fc0', '#dff6ff', 0.45)
    main = lib.lathe([(0.32, 0.0), (0.3, 1.6), (0.24, 2.0), (0.0, 2.5)], 6); T(main, M(rot=(0.05, 0.08, 0)))
    P.paint(P.add(main, name="crystal", sharp=25), cr, per_face=True)
    for x, y, h, r in ((-0.45, -0.1, 1.4, 0.24), (0.4, 0.2, 1.1, 0.2), (0.2, -0.45, 0.8, 0.17), (-0.3, 0.4, 0.6, 0.14)):
        s = lib.lathe([(r, 0.0), (r * 0.85, h * 0.7), (0.0, h)], 6); T(s, M(pos=(x, y, 0), rot=(0.12 * y, -0.12 * x, 0)))
        P.paint(P.add(s, name="crystal2", sharp=25), crystal('#9fe8ff', '#3a8fc0', '#e8fbff', 0.3), per_face=True)


# ================================================================== architecture / camp
def de_tower():
    """بادگیر windcatcher tower. 3.4×3.4×9"""
    body = brick(aoA=0.3, aoH=9, course=0.24, width=0.5, seed=7)
    teal, dark = hexc('#2bb3a3'), hexc('#2a2230')
    b = bevel(lib.cube(), 0.05, 2); T(b, M(pos=(0, 0, 3.6), scale=(2.4, 2.4, 7.2)))
    P.paint(P.add(b, name="body", sharp=45), body, per_face=True)
    for side in range(4):  # tall slots on each face (dark recess + pointed top)
        ang = side * math.pi / 2
        sl = bevel(lib.cube(), 0.04, 2); T(sl, M(pos=(0, -1.21, 4.2), scale=(0.9, 0.1, 5.2)))
        T(sl, M(rot=(0, 0, ang)))
        P.paint(P.add(sl, name="slot", sharp=45), lib.p_uniform(dark))
        tp = lib.lathe([(0.0, 0.0), (0.5, 0.0), (0.0, 0.6)], 4); T(tp, M(pos=(0, -1.21, 6.8), rot=(0, 0, math.pi / 4)))
        T(tp, M(rot=(0, 0, ang)))
        P.paint(P.add(tp, name="slot_top", sharp=30), lib.p_uniform(dark))
    cap = bevel(lib.cube(), 0.04, 2); T(cap, M(pos=(0, 0, 7.4), scale=(2.7, 2.7, 0.4)))
    P.paint(P.add(cap, name="cap", sharp=45), lib.p_noise(teal, shade(teal, 0.7), scale=5, seed=3))
    band = bevel(lib.cube(), 0.03, 2); T(band, M(pos=(0, 0, 1.2), scale=(2.5, 2.5, 0.25)))
    P.paint(P.add(band, name="band", sharp=45), lib.p_noise(teal, shade(teal, 0.7), scale=5, seed=4))
    for i in range(3):  # roof crest (muqarnas-like steps)
        w = 2.7 - i * 0.6
        c = bevel(lib.cube(), 0.03, 1); T(c, M(pos=(0, 0, 7.7 + i * 0.3), rot=(0, 0, math.pi / 4 if i % 2 else 0), scale=(w, w, 0.3)))
        P.paint(P.add(c, name="crest", sharp=45), lib.p_noise(teal, shade(teal, 0.75), scale=5, seed=5))


def de_tent():
    """camp pavilion tent. 4.5×4.5×3.4"""
    red, gold = hexc('#8a2a3a'), hexc('#e8b84a')
    def stripes(co, n):
        a = math.atan2(co.y, co.x)
        k = (math.sin(a * 8) * 0.5 + 0.5) ** 0.5
        c = mix(red, gold, k)
        return lib.darken(c, n, 0.4)
    can = lib.lathe([(2.2, 0.5), (2.2, 0.75), (1.9, 1.4), (1.3, 2.3), (0.5, 3.0), (0.0, 3.2)], 16, close_bottom=False, close_top=False)
    for v in can.verts:  # rib bumps
        a = math.atan2(v.co.y, v.co.x); k = 1 + 0.03 * math.cos(a * 8)
        v.co.x *= k; v.co.y *= k
    P.paint(P.add(can, name="canopy", sharp=60), stripes, per_face=True)
    pole = lib.cyl(0.05, 3.9, 6); T(pole, M(pos=(0, 0, 1.95)))
    P.paint(P.add(pole, name="pole"), wood('#6e4726', '#3a2010', '#9a7248', scale=8, aoA=0.2, aoH=4))
    pen = lib.strip([(0.05, 0, 3.85), (0.6, 0.1, 3.8), (1.1, 0.15, 3.7)], [0.3, 0.2, 0.05], 0.02, (0, 0, 1))
    P.paint(P.add(pen, name="pennant", sharp=80), lib.p_uniform(hexc('#c0395b')))
    rope = hexc('#c9b082'); rp = lib.p_uniform(rope)
    for a in range(6):
        ang = a * math.tau / 6 + 0.3
        bm = lib.tube([(math.cos(ang) * 2.15, math.sin(ang) * 2.15, 0.75), (math.cos(ang) * 3.2, math.sin(ang) * 3.2, 0.02)], 0.02, n=4, cap=False)
        P.paint(P.add(bm, name="rope", sharp=80), rp)
        pg = lib.cone(0.03, 0.05, 0.25, 5); T(pg, M(pos=(math.cos(ang) * 3.2, math.sin(ang) * 3.2, 0.1), rot=(0.3 * math.sin(ang), -0.3 * math.cos(ang), 0)))
        P.paint(P.add(pg, name="peg", sharp=50), wood('#6e4726', '#3a2010', '#9a7248', scale=8, aoA=0, aoH=0.3))
    rug = lib.cyl(0.18, 1.4, 8); T(rug, M(pos=(0.3, -2.3, 0.18), rot=(0, math.pi / 2, 0.2)))
    P.paint(P.add(rug, name="rug", sharp=60), cloth(hexc('#5a2a5a'), hexc('#2bb3a3'), 0.2, 'z', aoA=0.2, aoH=0.5))


def de_torch():
    """torch stand with glowing fire. 0.8×0.8×3.2"""
    ip = iron('#3b2a1c', seed=17); flame, core = hexc('#ff8c1a'), hexc('#ffe08a')
    pole = lib.cyl(0.06, 2.6, 7); T(pole, M(pos=(0, 0, 1.3)))
    P.paint(P.add(pole, name="pole"), ip)
    for a in (0.4, 2.5, 4.6):
        bm = lib.tube([(math.cos(a) * 0.3, math.sin(a) * 0.3, 0.0), (0, 0, 0.6)], 0.03, n=4)
        P.paint(P.add(bm, name="leg", sharp=60), ip)
    bask = lib.lathe([(0.0, 0.0), (0.16, 0.02), (0.28, 0.18), (0.3, 0.34), (0.26, 0.36), (0.2, 0.2), (0.0, 0.06)], 10)
    T(bask, M(pos=(0, 0, 2.6)))
    P.paint(P.add(bask, name="bowl", sharp=60), ip)
    for x, y, r, h in ((0.0, 0.0, 0.2, 0.7), (-0.12, 0.05, 0.1, 0.4), (0.1, -0.05, 0.09, 0.35)):
        bm = lib.cone(r, 0.0, h, 6); T(bm, M(pos=(x, y, 2.75 + h / 2), rot=(0.06, 0.08, 0)))
        P.paint(P.add(bm, name="flame", sharp=50), lib.p_gradient(em(flame, 1.1), em(core, 1.6), 2.75, 3.45))
    for a in range(5):
        st = lib.rock(0.14, 1, 0.25, 2, seed=a); T(st, M(pos=(math.cos(a * 1.3) * 0.4, math.sin(a * 1.3) * 0.4, 0.0), scale=(1, 0.8, 0.5)))
        P.paint(P.add(st, name="stone", sharp=35), stone(hexc('#8f8a80'), hexc('#5a5550'), seed=3, aoA=0.4, aoH=0.3))


def de_ruinwall():
    """ruined brick wall segment 6×1×2.5 with buttress."""
    bp = brick(aoA=0.3, aoH=2.5, course=0.2, width=0.42, seed=11)
    sand = lib.p_noise(hexc('#e8cf98'), hexc('#d2b07a'), scale=4, seed=2)
    xs = [-3.0, -2.0, -1.0, 0.0, 1.0, 2.0, 3.0]
    hs = [2.4, 2.3, 2.2, 1.9, 1.5, 1.1, 0.8]
    for i in range(len(xs) - 1):
        h = max(hs[i], hs[i + 1])
        b = bevel(lib.cube(), 0.03, 1); T(b, M(pos=((xs[i] + xs[i + 1]) / 2, 0, h / 2), scale=(1.02, 0.9, h)))
        # break the top into a slope
        for v in b.verts:
            if v.co.z > h - 1e-3: v.co.z -= 0.35 * (0 if (v.co.x < (xs[i] + xs[i + 1]) / 2) == (hs[i] > hs[i + 1]) else 1) * abs(hs[i] - hs[i + 1])
        P.paint(P.add(b, name="wall", sharp=45), bp, per_face=True)
        sb = bevel(lib.cube(), 0.02, 1); T(sb, M(pos=((xs[i] + xs[i + 1]) / 2, 0, h + 0.04), scale=(1.0, 0.9, 0.08)))
        P.paint(P.add(sb, name="sandtop", sharp=45), sand)
    bt = bevel(lib.cube(), 0.04, 2); T(bt, M(pos=(-1.5, 0.7, 0.9), rot=(-0.35, 0, 0), scale=(0.9, 0.6, 2.0)))
    P.paint(P.add(bt, name="buttress", sharp=45), bp, per_face=True)


def de_gate():
    """THE ornate Persian gate (pishtaq with two minaret towers) spanning the road. 17×4×12.
    Inner tower faces at |x| = 5.3; arch clearance ≥ 7.6 m across the road."""
    body = brick([hexc('#c99a62'), hexc('#b98a52'), hexc('#d2a874'), hexc('#b07a48')], 0.3, 0.6, 3, aoA=0.25, aoH=12)
    teal, lapis, gold = hexc('#2bb3a3'), hexc('#1b2a66'), hexc('#e8b84a')
    tile = lib.p_noise(teal, shade(teal, 0.72), scale=6, seed=8)
    goldp = lib.top_light(lib.p_noise(gold, shade(gold, 0.7), scale=5, seed=9), 0.35)
    lantern = lib.p_uniform(em(hexc('#ffd27a'), 1.3))
    ip = iron('#3b2a1c', seed=5)
    # --- towers (octagonal), balcony, upper drum, pointed cap, finial
    for s in (-1, 1):
        x = s * 6.9
        tow = lib.lathe([(1.75, 0.0), (1.75, 0.5), (1.6, 0.8), (1.6, 8.6), (1.8, 8.8), (1.8, 9.1), (1.3, 9.1), (1.2, 9.4), (1.2, 10.9), (0.9, 11.1), (0.0, 12.0)], 8, close_bottom=True, close_top=False)
        T(tow, M(pos=(x, 0, 0), rot=(0, 0, math.pi / 8)))
        P.paint(P.add(tow, name="tower", sharp=30), body, per_face=True)
        for z, h, r in ((3.4, 0.35, 1.63), (6.6, 0.35, 1.63), (9.0, 0.3, 1.85)):
            band = lib.lathe([(r, z), (r + 0.03, z + h * 0.5), (r, z + h)], 8, close_bottom=False, close_top=False)
            T(band, M(pos=(x, 0, 0), rot=(0, 0, math.pi / 8)))
            P.paint(P.add(band, name="band", sharp=30), tile)
        cap = lib.lathe([(0.0, 0.0), (1.25, 0.0), (1.0, 0.35), (0.55, 0.7), (0.15, 1.0), (0.0, 1.1)], 8, close_bottom=False, close_top=False)
        T(cap, M(pos=(x, 0, 10.9), rot=(0, 0, math.pi / 8)))
        P.paint(P.add(cap, name="dome", sharp=40), tile)
        fin = lib.lathe([(0.0, 0.0), (0.12, 0.05), (0.16, 0.2), (0.08, 0.4), (0.03, 0.6), (0.0, 0.9)], 8); T(fin, M(pos=(x, 0, 12.0)))
        P.paint(P.add(fin, name="finial", sharp=60), goldp)
        for a in range(8):  # balcony crenellations
            ang = a * math.tau / 8 + math.pi / 8
            c = bevel(lib.cube(), 0.02, 1); T(c, M(pos=(x + math.cos(ang) * 1.7, math.sin(ang) * 1.7, 9.35), rot=(0, 0, ang), scale=(0.45, 0.3, 0.5)))
            P.paint(P.add(c, name="cren", sharp=45), tile)
    # --- portal: arch ring (4-centred pointed), spandrels, frame, tile band, lanterns
    def arch_curve(half, z0, n=24, rise=2.7):
        pts = []
        for i in range(n + 1):
            t = i / n; x = -half + 2 * half * t
            ax = abs(x)
            # stilted segmental arch: steep near the springers, flat at the top
            z = z0 + rise * (1 - (ax / half) ** 1.6) ** 0.9
            pts.append((x, z))
        return pts
    inner = arch_curve(5.3, 7.6, 28, 2.7); outer = arch_curve(5.3, 7.6, 28, 2.7)
    bm = bmesh.new()
    vi = [bm.verts.new((x, 0, z)) for x, z in inner]
    vo = [bm.verts.new((x, 0, z + 1.3)) for x, z in inner]
    for i in range(len(inner) - 1): bm.faces.new((vi[i], vi[i + 1], vo[i + 1], vo[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=1.2)
    P.paint(P.add(bm, name="arch", sharp=45), body, per_face=True)
    # spandrel panels above the arch up to the frame top (11.4), both front and back
    top = [(x, z + 1.3) for x, z in inner] + [(5.3, 11.4), (-5.3, 11.4)]
    sp = lib.polygon(top, 1.2)
    P.paint(P.add(sp, name="spandrel", sharp=45), body, per_face=True)
    # glazed band following the arch on the player face (−Y)
    bm = bmesh.new()
    vb = [bm.verts.new((x, -0.62, z - 0.05)) for x, z in inner]; vt = [bm.verts.new((x * 0.97, -0.62, z + 0.22)) for x, z in inner]
    for i in range(len(inner) - 1): bm.faces.new((vb[i], vb[i + 1], vt[i + 1], vt[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=0.05)
    P.paint(P.add(bm, name="glowband", sharp=30), lib.p_checker(teal, lapis, 0.5), per_face=True)
    # frame bands + top cornice
    for z, w, d in ((7.5, 12.2, 0.5), (11.4, 12.6, 0.7)):
        b = bevel(lib.cube(), 0.05, 2); T(b, M(pos=(0, 0.0, z), scale=(w, 1.2 + d, d)))
        P.paint(P.add(b, name="cornice", sharp=45), tile)
    for x in (-5.85, 5.85):
        b = bevel(lib.cube(), 0.05, 2); T(b, M(pos=(x, 0.0, 9.45), scale=(0.5, 1.4, 3.9)))
        P.paint(P.add(b, name="frame", sharp=45), tile)
    # lanterns hanging under the arch
    for x in (-3.2, 3.2):
        ax = abs(x); z0 = 7.6 + 2.7 * (1 - (ax / 5.3) ** 1.6) ** 0.9
        bm = lib.tube([(x, 0.0, z0), (x, 0.0, z0 - 0.9)], 0.02, n=4, cap=False)
        P.paint(P.add(bm, name="chain", sharp=60), ip)
        lan = lib.lathe([(0.0, 0.0), (0.12, 0.02), (0.17, 0.15), (0.16, 0.3), (0.06, 0.42), (0.0, 0.45)], 6); T(lan, M(pos=(x, 0.0, z0 - 1.5)))
        P.paint(P.add(lan, name="lantern", sharp=50), lantern)
        cap = lib.cone(0.2, 0.03, 0.12, 6); T(cap, M(pos=(x, 0.0, z0 - 1.02)))
        P.paint(P.add(cap, name="lcap", sharp=50), ip)
    # top crest: small dome + finial
    dome = lib.lathe([(0.0, 0.0), (1.4, 0.0), (1.2, 0.5), (0.8, 1.0), (0.3, 1.35), (0.0, 1.5)], 10, close_bottom=False, close_top=False); T(dome, M(pos=(0, 0, 11.75)))
    P.paint(P.add(dome, name="topdome", sharp=40), tile)
    fin = lib.lathe([(0.0, 0.0), (0.1, 0.05), (0.14, 0.2), (0.06, 0.5), (0.0, 0.8)], 8); T(fin, M(pos=(0, 0, 13.25)))
    P.paint(P.add(fin, name="topfin", sharp=60), goldp)


# ================================================================== near-road pieces
def de_curb():
    """bevelled curb stone along the road (Y): 0.45 × 1.86 × 0.22; near-neutral light stone (tinted per zone in game)"""
    base = hexc('#d8d0c0')
    cp = lib.ao(lib.p_noise(base, shade(base, 0.84), scale=3, seed=5), 0, 0.22, 0.25)
    b = bevel(lib.cube(), 0.04, 1); T(b, M(pos=(0, 0, 0.11), scale=(0.45, 1.86, 0.22)))
    P.paint(P.add(b, name="curb", sharp=45), cp)


def de_pebble():
    """pebble cluster 0.5×0.4×0.18"""
    sp = stone(hexc('#a8a090'), hexc('#6f6a60'), scale=4, seed=5, aoA=0.3, aoH=0.2, top=0.25)
    for x, y, r in ((-0.12, 0.0, 0.09), (0.1, 0.06, 0.11), (0.02, -0.1, 0.07)):
        bm = lib.ico(r, 1); T(bm, M(pos=(x, y, r * 0.6), scale=(1.2, 1.0, 0.6)))
        P.paint(P.add(bm, name="pebble"), sp)


def _tuft(blade_col, dark, n, h, bend, tip_col=None, extra=None):
    """thin bent blades; optional extra() builds more parts in the same model"""
    def bp(co, nz):
        c = mix(hexc(dark), hexc(blade_col), min(1.0, co.z / h))
        if tip_col: c = mix(c, hexc(tip_col), max(0.0, (co.z / h - 0.6) * 1.8))
        return c
    R = lib.RNG
    for i in range(n):
        a = R.uniform(0, math.tau); r = R.uniform(0.0, 0.12); hh = h * R.uniform(0.7, 1.15)
        pts = [(math.cos(a) * r, math.sin(a) * r, 0), (math.cos(a) * (r + bend * 0.2), math.sin(a) * (r + bend * 0.2), hh * 0.5), (math.cos(a) * (r + bend), math.sin(a) * (r + bend), hh)]
        bm = lib.tube(pts, [0.03, 0.02, 0.004], n=3, cap=False)
        P.paint(P.add(bm, name="blade", sharp=80), lambda co, n_: bp(co, n_.z))
    if extra: extra()


def de_grass(): _tuft( '#5fa848', '#2a6430', 8, 0.5, 0.18, '#a6cf6a')
def de_drygrass(): _tuft( '#c9b06a', '#7a5a2a', 7, 0.45, 0.22, '#e0c890')
def de_reedsmall(): _tuft( '#6fae52', '#2f6a30', 6, 0.65, 0.12, '#9ccf6a')
def de_embersmall(): _tuft( '#3a2a22', '#1a1008', 6, 0.4, 0.15, '#5a3a2a')


def de_flower():
    """near-road flower cluster 0.45×0.45×0.45"""
    def blossoms():
        for i in range(3):
            a = i * 2.1; x, y, z = math.cos(a) * 0.1, math.sin(a) * 0.1, 0.3 + 0.06 * i
            bm = lib.tube([(0, 0, 0), (x * 0.5, y * 0.5, z * 0.5), (x, y, z)], [0.015, 0.012, 0.006], n=3, cap=False)
            P.paint(P.add(bm, name="stem", sharp=80), lambda co, n: mix(hexc('#2a6430'), hexc('#5fa848'), co.z / 0.3))
            c = lib.sphere(0.03, 6, 4); T(c, M(pos=(x, y, z + 0.02)))
            P.paint(P.add(c, name="centre"), lib.p_uniform(hexc('#e9a23b')))
            for k in range(5):
                b = k * math.tau / 5
                pe = lib.cone(0.045, 0.03, 0.012, 5); T(pe, M(pos=(x + math.cos(b) * 0.06, y + math.sin(b) * 0.06, z), rot=(0, 0, b)))
                P.paint(P.add(pe, name="petal"), lib.p_uniform(hexc('#ffd6e0') if i % 2 else hexc('#fff6d6')))
    _tuft( '#5fa848', '#2a6430', 4, 0.3, 0.1, extra=blossoms)


def de_mushroomsmall():
    """small glowing mushroom 0.3×0.3×0.35"""
    st = lib.lathe([(0.04, 0.0), (0.045, 0.15), (0.035, 0.2)], 7)
    P.paint(P.add(st, name="stalk"), lib.p_uniform(hexc('#e8dcc6')))
    cap = lib.lathe([(0.0, 0.24), (0.12, 0.2), (0.16, 0.21), (0.15, 0.26), (0.1, 0.32), (0.0, 0.35)], 10, close_bottom=False, close_top=False)
    P.paint(P.add(cap, name="cap", sharp=60), lib.p_uniform(em(hexc('#c77dff'), 0.6)))


def de_snowtuft():
    """snow-covered tuft 0.5×0.5×0.35"""
    sn = lib.p_noise(hexc('#f4f9ff'), hexc('#d8e6f5'), scale=6, seed=3)
    bm = lib.blob(0.22, 1, 0.12, 2, seed=4); T(bm, M(pos=(0, 0, 0.08), scale=(1.2, 1.0, 0.55)))
    P.paint(P.add(bm, name="mound"), sn)
    for a in (0.3, 2.4, 4.4):
        t = lib.cone(0.0, 0.02, 0.18, 3); T(t, M(pos=(math.cos(a) * 0.1, math.sin(a) * 0.1, 0.25), rot=(0.4 * math.sin(a), -0.4 * math.cos(a), 0)))
        P.paint(P.add(t, name="tip", sharp=60), lib.p_uniform(hexc('#2f5a4a')))


MODELS = {
    'de_cypress': de_cypress, 'de_acacia': de_acacia, 'de_palm': de_palm, 'de_pine': de_pine, 'de_deadtree': de_deadtree, 'de_bush': de_bush,
    'de_rock1': de_rock1, 'de_rock2': de_rock2, 'de_rock3': de_rock3, 'de_brokencolumn': de_brokencolumn, 'de_arch': de_arch, 'de_pool': de_pool,
    'de_reeds': de_reeds, 'de_mushrooms': de_mushrooms, 'de_crystal': de_crystal, 'de_tower': de_tower, 'de_tent': de_tent, 'de_torch': de_torch,
    'de_ruinwall': de_ruinwall, 'de_gate': de_gate, 'de_curb': de_curb, 'de_pebble': de_pebble,
    'de_grass': de_grass, 'de_drygrass': de_drygrass, 'de_reedsmall': de_reedsmall, 'de_embersmall': de_embersmall, 'de_flower': de_flower,
    'de_mushroomsmall': de_mushroomsmall, 'de_snowtuft': de_snowtuft,
}
if __name__ == "__main__":
    flt = (sys.argv[len(sys.argv) - sys.argv[::-1].index("--")] if "--" in sys.argv else "")  # the separator is the LAST '--'
    only = flt.split(',')
    for name, fn in MODELS.items():
        if flt and not any(f in name for f in only): continue
        try:
            lib.begin(name); fn(); ob, st = lib.finish(lib.PROPS, name=name); lib.report(st)
        except Exception:
            import traceback; traceback.print_exc(); print("FAILED", name)
