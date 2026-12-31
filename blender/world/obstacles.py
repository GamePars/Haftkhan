"""Obstacles of the seven khans (Blender bpy recipes). Every model: one mesh, one VC material, single glTF primitive.
Collision contract (metres, see game/src/entities/obstacles.js): 'low' tops ≈ 1.0 m; 'high' keeps 2.15 m free
below it (solid part 2.25–3.1 m); 'full' blocks a lane (≈ 3.2 m tall, half-width ≈ 1.1–1.35).
The player approaches from Blender −Y; ground at z = 0; x centred on the lane.
Run:  blender --background --factory-startup --python-exit-code 1 --python obstacles.py -- [filter]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import hexc, mix, shade, warm, em, P, M, T, bevel, jitter


# ------------------------------------------------------------------ material painters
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


def brick(tones=None, course=0.2, width=0.44, seed=0, aoA=0.3, aoH=2.0, per_face=True):
    tones = tones or [hexc('#b9683f'), hexc('#a85a38'), hexc('#c77a4a'), hexc('#9a4e30')]
    bp = lib.p_brick(tones, course, width, 'z', seed)
    return lib.ao(bp, 0, aoH, aoA)


def wood(base='#6e4726', dark='#3a2010', light='#9a7248', scale=5.0, seed=1, along=0.25, aoA=0.35, aoH=3.0):
    return lib.ao(lib.p_bark(hexc(base), hexc(dark), hexc(light), scale=scale, seed=seed, along=along), 0, aoH, aoA)


def plank(base='#8a5a32', seed=2, along=1.0, aoA=0.2, aoH=2.0):
    """sawn timber: straight grain along the long axis"""
    return lib.ao(lib.p_bark(hexc(base), shade(hexc(base), 0.62), shade(hexc(base), 1.2), scale=2.2, seed=seed, along=along), 0, aoH, aoA)


def iron(base='#4a4a52', seed=3):
    b = hexc(base)
    return lib.top_light(lib.p_noise(b, shade(b, 0.55), scale=5, seed=seed), 0.35)


def cloth(base, stripe=None, period=0.3, axis='x', aoA=0.15, aoH=3.2):
    stripe = stripe or shade(base, 1.35)
    def f(co, n):
        u = co.x if axis == 'x' else co.z
        t = (math.sin(u / period * math.pi) * 0.5 + 0.5)
        t = t ** 0.6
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


def ice(base='#bfe6f7', light='#eefaff', dark='#6fb6dc', seed=4):
    b, l, d = hexc(base), hexc(light), hexc(dark)
    nz = lib.p_noise(b, d, scale=2.6, seed=seed)
    def f(co, n):
        c = nz(co, n)
        c = mix(c, l, max(0.0, (n.z - 0.1) * 1.3))          # bright up faces
        c = lib.darken(c, n, 0.35)                           # deep blue underside
        k = 0.5 + 0.5 * math.sin(co.x * 7 + co.z * 5 + co.y * 3)  # painted cracks
        return mix(c, l, max(0.0, k - 0.82) * 3)
    return f


def crystal(base='#7be0ff', deep='#3a8fc0', light='#dff6ff', glow_k=0.5):
    b, d, l = hexc(base), hexc(deep), hexc(light)
    def f(co, n):
        c = mix(d, b, 0.5 + 0.5 * n.z)
        c = mix(c, l, max(0.0, n.z - 0.45) * 1.5)
        return em(c, glow_k)
    return f


# ------------------------------------------------------------------ shape helpers
def posts(xs, h, w, painter, d=None, taper=0.85, cap=None, lean=0.0, seg=10, bevel_=0.03):
    """vertical posts (or square if seg == 4) at x in xs, height h, section w; cap: (painter, height, oversize)"""
    d = d or w
    out = []
    for x in xs:
        bm = lib.cone(w / 2, w / 2 * taper, h, seg)
        if seg == 4: bevel(bm, bevel_, 2)
        T(bm, M(pos=(x, 0, h / 2), rot=(0, lean, 0)))
        out.append(P.add(bm, name="post", sharp=50))
        P.paint(out[-1], painter)
        if cap:
            cp, ch, ov = cap
            c = bevel(lib.cube(), bevel_, 2)
            T(c, M(pos=(x, 0, h + ch / 2), scale=(w * ov, d * ov, ch)))
            o = P.add(c, name="cap"); P.paint(o, cp); out.append(o)
    return out


def beam(x0, x1, y, z0, z1, depth, painter, thick=None, ry=0.0, bevel_=0.04):
    """horizontal box from x0 to x1 (along X) spanning z0..z1, `depth` along Y"""
    L = x1 - x0
    bm = bevel(lib.cube(), bevel_, 2)
    T(bm, M(pos=((x0 + x1) / 2, y, (z0 + z1) / 2), rot=(0, ry, 0), scale=(L, depth, z1 - z0)))
    o = P.add(bm, name="beam", sharp=50); P.paint(o, painter)
    return o


def rod(p0, p1, r, painter, n=6, r1=None, cap=True):
    """straight thin rod between two points"""
    bm = lib.tube([p0, p1], (r, r if r1 is None else r1), n=n, cap=cap)
    o = P.add(bm, name="rod", sharp=70); P.paint(o, painter); return o


def star_pts(cx, cz, r_out, r_in, points=8, rot=0.0):
    """x/z outline of an n-pointed star (شمسه) with alternating radii, for lib.polygon on an XZ face"""
    return [(cx + (r_out if i % 2 == 0 else r_in) * math.cos(rot + i * math.pi / points), cz + (r_out if i % 2 == 0 else r_in) * math.sin(rot + i * math.pi / points)) for i in range(2 * points)]


def blob_at(x, y, z, r, painter, squash=(1, 1, 1), seed=1, sub=2, amp=0.14, freq=1.6):
    bm = lib.blob(r, sub, amp, freq, seed=seed, squash=squash)
    T(bm, M(pos=(x, y, z)))
    o = P.add(bm, name="blob", sharp=80); P.paint(o, painter); return o


def slab(w, d, h, painter, z0=0.0, x=0.0, y=0.0, bevel_=0.05, rot=(0, 0, 0)):
    bm = bevel(lib.cube(), bevel_, 2)
    T(bm, M(pos=(x, y, z0 + h / 2), rot=rot, scale=(w, d, h)))
    o = P.add(bm, name="slab", sharp=50); P.paint(o, painter); return o


def boxp(painter):
    return lambda bm, m: P.paint(P.add(bm, name="box", sharp=50), painter)


# ================================================================== خان ۱ — بیشهٔ شیر
def ob_log():
    """fallen log across the lane, top ≈ 0.95 m, mossy, broken end with rings"""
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
    cap = lib.cone(0.30, 0.30, 0.03, 14)
    T(cap, M(pos=(-1.12, 0, 0.44), rot=(0, math.pi / 2, 0.08)))
    P.paint(P.add(cap, name="cap"), lib.p_rings(shade(light, 1.1), dark, axis='x', spacing=0.07))
    for x, y, z, r, l, rz in [(0.45, 0.05, 0.80, 0.10, 0.34, 1.1), (-0.55, -0.08, 0.82, 0.085, 0.26, -0.7), (0.0, -0.05, 0.86, 0.07, 0.2, 0.2)]:
        s = bevel(lib.cone(r * 0.8, r * 0.95, l, 7), 0.015, 1)
        T(s, M(pos=(x, y, z), rot=(0.35, 0, rz)))
        P.paint(P.add(s, name="stub"), lib.p_bark(bark, dark, scale=7))
    for a, ln in ((-0.9, 0.55), (0.3, 0.42), (1.7, 0.5)):
        r = lib.cone(0.035, 0.13, ln, 6)
        T(r, M(pos=(1.02, 0.0, 0.36), rot=(0.75, 0, -0.75 - 0.2 * a)))
        P.paint(P.add(r, name="root", sharp=70), lib.ao(lib.p_bark(shade(bark, 0.85), dark, scale=7), 0, 0.5, 0.4))
    for x, y in ((-0.2, -0.22), (0.25, -0.3)):
        st = lib.cyl(0.035, 0.09, 6); T(st, M(pos=(x, y, 0.9)))
        P.paint(P.add(st), lib.p_uniform(hexc('#efe4cc')))
        cp = lib.lathe([(0.0, 0.06), (0.07, 0.045), (0.11, 0.0)], 10)
        T(cp, M(pos=(x, y, 0.97)))
        P.paint(P.add(cp, sharp=70), lib.p_uniform(hexc('#d9583b')))


def ob_thornbush():
    """dense thorn bush: dark green mounds, thorn spikes, a few red berries"""
    greens = [hexc('#2b5a36'), hexc('#1f4a2c'), hexc('#3a6a40')]
    lp = leafy(greens[0], hexc('#5a8a48'), greens[1], scale=2.2, seed=4, dark_under=0.45, top=0.3)
    for i, (x, y, z, r, sq) in enumerate(((0, 0, 0.5, 0.62, (1.25, 0.95, 0.85)), (-0.6, 0.15, 0.42, 0.48, (1.0, 0.9, 0.9)), (0.62, -0.1, 0.45, 0.5, (0.95, 0.95, 0.85)), (0.1, 0.25, 0.78, 0.36, (1.1, 0.9, 0.8)))):
        blob_at(x, y, z, r, lp, squash=sq, seed=10 + i)
    thorn = wood('#8a6a2a', '#5a3a12', '#b89a55', scale=8, aoA=0.3, aoH=0.4)
    R = lib.RNG
    for i in range(18):
        a = R.uniform(0, math.tau); el = R.uniform(0.15, 1.1)
        r = 0.55; x, y, z = math.cos(a) * r * 1.1, math.sin(a) * r * 0.8, 0.5 + math.sin(el) * 0.4
        d = lib.Vector((math.cos(a) * 0.8, math.sin(a) * 0.5, 0.6)).normalized()
        l = R.uniform(0.16, 0.3)
        bm = lib.cone(0.004, 0.03, l, 5)
        # orient cone (Z) along d
        q = lib.Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
        T(bm, M(pos=(x + d.x * l / 2, y + d.y * l / 2, z + d.z * l / 2)) @ q)
        P.paint(P.add(bm, name="thorn", sharp=60), thorn)
    for i in range(6):
        a = R.uniform(0, math.tau)
        st = lib.sphere(0.045, 6, 4); T(st, M(pos=(math.cos(a) * 0.55, math.sin(a) * 0.4, 0.6 + R.uniform(0, 0.25))))
        P.paint(P.add(st, name="berry"), lib.p_uniform(hexc('#d9583b')))


def ob_brancharch():
    """high obstacle: two gnarled posts, a thick bent branch across, hanging vines & leaves (clearance 2.25 m)"""
    barkp = wood('#5a3a22', '#2a1608', '#8a6a40', scale=4.5, seed=5, aoA=0.3, aoH=2.2)
    vinep = leafy(hexc('#3f8a4a'), hexc('#7fa845'), hexc('#2b6b3a'), scale=3, seed=6, dark_under=0.2)
    for x in (-1.3, 1.3):
        pts = [(x, 0, 0), (x * 0.98, 0.02, 1.0), (x * 0.92, -0.03, 2.0), (x * 0.88, 0.03, 2.9), (x * 0.86, 0, 3.2)]
        bm = lib.tube(pts, [0.2, 0.17, 0.15, 0.14, 0.12], n=9)
        jitter(bm, 0.025, 1.8, seed=int(x * 10) + 7)
        P.paint(P.add(bm, name="post", sharp=70), barkp)
    # branch beam: bent along X with a slight sag and a fork
    pts = [(-1.35, 0.0, 3.0), (-0.6, 0.05, 3.17), (0.2, -0.04, 3.1), (0.9, 0.04, 3.22), (1.35, 0.0, 3.05)]
    bm = lib.tube(pts, [0.15, 0.17, 0.16, 0.15, 0.12], n=9)
    jitter(bm, 0.02, 2.0, seed=9)
    P.paint(P.add(bm, name="branch", sharp=70), barkp)
    for s in (-1, 1):  # two forks rising from the branch
        bm = lib.tube([(s * 0.5, 0.0, 3.15), (s * 0.9, 0.1, 3.5), (s * 1.25, 0.05, 3.8)], [0.09, 0.07, 0.04], n=6)
        P.paint(P.add(bm, name="fork", sharp=70), barkp)
    # leaf clumps on top
    for x, y, z, r in ((-0.9, 0.05, 3.42, 0.42), (-0.2, -0.1, 3.4, 0.5), (0.55, 0.1, 3.55, 0.45), (1.0, 0.0, 3.75, 0.38), (0.1, 0.15, 3.7, 0.36)):
        blob_at(x, y, z, r, vinep, squash=(1.2, 1.0, 0.7), seed=int(x * 10) + 20)
    # hanging vines: stems down to 2.3 with leaf pairs (stay above the 2.15 m clearance)
    for i, x in enumerate((-1.05, -0.62, -0.1, 0.38, 0.8, 1.1)):
        z1 = 2.32 + (i % 3) * 0.07
        pts = [(x, 0.02, 3.08), (x + 0.03 * (i % 2 * 2 - 1), 0.06, (3.08 + z1) / 2), (x + 0.02 * (i % 2 * 2 - 1), 0.04, z1)]
        bm = lib.tube(pts, [0.02, 0.017, 0.012], n=5, cap=False)
        P.paint(P.add(bm, name="vine", sharp=80), vinep)
        for k in range(3):
            z = z1 + 0.12 + k * 0.26
            s = 0.07 + 0.02 * k
            st = lib.strip([(x, 0.04, z), (x + (0.09 if (i + k) % 2 else -0.09), 0.07, z - 0.07)], [s, s * 0.6], 0.01, (0, 1, 0))
            P.paint(P.add(st, name="leaf", sharp=80), vinep)


def ob_greattree():
    """full obstacle: ancient tree, wide mossy trunk with root flare, heavy canopy (3.2 m contract, reads taller)"""
    barkp = wood('#4a3220', '#1e1006', '#7a5a3a', scale=3.2, seed=11, aoA=0.4, aoH=3.0)
    lp = leafy(hexc('#2f6b3a'), hexc('#6fa850'), hexc('#1f4a2c'), scale=1.4, seed=12, dark_under=0.45, top=0.3)
    prof = [(0.62, 0.0), (0.52, 0.3), (0.46, 0.9), (0.42, 1.6), (0.38, 2.2), (0.3, 2.7)]
    tr = lib.lathe(prof, n=12)
    for v in tr.verts:  # buttress ribs
        a = math.atan2(v.co.y, v.co.x); k = 1 + 0.08 * math.sin(a * 5) * max(0, 1 - v.co.z / 1.4)
        v.co.x *= k; v.co.y *= k
    jitter(tr, 0.035, 1.6, seed=13)
    T(tr, M(rot=(0.02, 0.03, 0)))
    P.paint(P.add(tr, name="trunk", sharp=70), barkp)
    for a in (0.3, 1.6, 2.9, 4.2, 5.4):  # root spurs
        bm = lib.cone(0.06, 0.17, 0.65, 6)
        T(bm, M(pos=(math.cos(a) * 0.5, math.sin(a) * 0.5, 0.18), rot=(0.95 * math.sin(a), -0.95 * math.cos(a), 0)))
        P.paint(P.add(bm, name="root", sharp=70), barkp)
    # branches
    for a, l, r in ((0.4, 1.2, 0.16), (2.3, 1.0, 0.14), (4.1, 1.3, 0.15), (5.5, 0.9, 0.12)):
        bm = lib.tube([(0, 0, 2.2), (math.cos(a) * l * 0.55, math.sin(a) * l * 0.55, 2.75), (math.cos(a) * l, math.sin(a) * l, 3.25)], [r, r * 0.7, r * 0.35], n=6)
        P.paint(P.add(bm, name="branch", sharp=70), barkp)
    for x, y, z, r, sq in ((0, 0, 3.55, 1.05, (1.25, 1.1, 0.8)), (-0.85, 0.25, 3.3, 0.75, (1.1, 1, 0.85)), (0.9, -0.2, 3.35, 0.8, (1, 1.1, 0.85)), (0.2, 0.75, 3.25, 0.7, (1, 1, 0.8)), (-0.3, -0.8, 3.3, 0.72, (1, 1, 0.8)), (0.1, 0, 4.35, 0.6, (1.1, 1, 0.8))):
        blob_at(x, y, z, r, lp, squash=sq, seed=int(z * 10 + x * 3))


# ================================================================== خان ۲ — کویرِ تشنگی
def ob_sandblock():
    """low: sandstone block with a turquoise rosette inlay, chipped edges, drifted sand"""
    sp = sandstone('#d2b07a', seed=21, aoA=0.3, aoH=1.0)
    teal, lapis, gold = hexc('#2bb3a3'), hexc('#1b2a66'), hexc('#e8b84a')
    b = bevel(lib.cube(), 0.07, 2)
    T(b, M(pos=(0, 0, 0.47), scale=(2.2, 1.25, 0.94)))
    # chip one corner
    for v in b.verts:
        if v.co.x > 0.95 and v.co.z > 0.85: v.co.x -= 0.08; v.co.z -= 0.05
    blk = P.add(b, name="block", sharp=45); P.paint(blk, sp)
    # carved band + inlaid 8-point star (flat star polygon on the −Y face)
    st = lib.polygon(star_pts(0, 0.47, 0.34, 0.17), 0.03)
    T(st, M(pos=(0, -0.635, 0)))
    P.paint(P.add(st, name="inlay", sharp=30), lib.p_uniform(teal))
    st2 = lib.polygon(star_pts(0, 0.47, 0.17, 0.085, rot=math.pi / 8), 0.035)
    T(st2, M(pos=(0, -0.655, 0)))
    P.paint(P.add(st2, name="inlay2", sharp=30), lib.p_uniform(lapis))
    core = lib.cone(0.09, 0.09, 0.04, 12); T(core, M(pos=(0, -0.67, 0.47), rot=(math.pi / 2, 0, 0)))
    P.paint(P.add(core), lib.p_uniform(gold))
    # sand drift along the base
    sand = hexc('#e8cf98')
    sd = lib.p_noise(sand, shade(sand, 0.9), scale=3, seed=2)
    for x, r in ((-0.7, 0.55), (0.4, 0.7), (0.95, 0.4)):
        bm = lib.blob(r, 2, 0.08, 1.5, seed=int(r * 10))
        T(bm, M(pos=(x, -0.3, -r * 0.55), scale=(1.6, 0.7, 0.5)))
        P.paint(P.add(bm, name="drift"), sd)


def ob_drywell():
    """low: brick well with a dark mouth, broken wooden crossbar and a rope"""
    bp = brick(aoA=0.3, aoH=1.0)
    ring = lib.lathe([(0.78, 0.0), (0.8, 0.3), (0.78, 0.9), (0.72, 0.97), (0.62, 0.97), (0.58, 0.9), (0.56, 0.1)], 16, close_bottom=True, close_top=False)
    w = P.add(ring, name="well", sharp=50); P.paint(w, bp, per_face=True)
    # dark mouth
    hole = lib.cone(0.57, 0.57, 0.02, 16); T(hole, M(pos=(0, 0, 0.5)))
    P.paint(P.add(hole, name="mouth"), lib.p_uniform(hexc('#120b08')))
    wp = wood('#6e4726', '#3a2010', '#9a7248', scale=6, seed=3, aoA=0.3, aoH=1.2)
    for x in (-0.72, 0.72):  # uprights
        bm = lib.cone(0.06, 0.05, 0.92, 6); T(bm, M(pos=(x, 0, 0.45), rot=(0.02, 0.05 * (1 if x > 0 else -1), 0)))
        P.paint(P.add(bm, name="upright", sharp=60), wp)
    bm = lib.tube([(-0.85, 0, 0.9), (0.2, 0.02, 0.96)], [0.06, 0.045], n=6)   # broken crossbar
    P.paint(P.add(bm, name="bar", sharp=60), wp)
    rope = hexc('#c9b082'); rp = lib.ao(lib.p_noise(rope, shade(rope, 0.7), scale=14, seed=4), 0, 1.3, 0.3)
    bm = lib.tube([(0.05, 0, 0.95), (0.06, 0.02, 0.8), (0.04, 0.0, 0.58)], 0.022, n=5, cap=False)
    P.paint(P.add(bm, name="rope", sharp=80), rp)
    bu = lib.lathe([(0.0, 0.0), (0.1, 0.03), (0.11, 0.1), (0.07, 0.15), (0.0, 0.16)], 10)
    T(bu, M(pos=(0.04, 0, 0.42)))
    P.paint(P.add(bu, name="bucket", sharp=60), wp)


def ob_lintel():
    """high: two weathered square pillars carrying a cracked stone lintel with a carved band"""
    sp = sandstone('#cfb27e', seed=31, aoA=0.3, aoH=3.1, strata=0.35)
    dark = hexc('#8f6a3a'); teal = hexc('#2bb3a3')
    for x in (-1.3, 1.3):
        slab(0.5, 0.5, 2.85, sp, z0=0.0, x=x, bevel_=0.03)                 # shaft
        slab(0.72, 0.72, 0.18, sp, z0=0.0, x=x)                               # base
        slab(0.68, 0.68, 0.22, sp, z0=2.85, x=x)                              # capital
        slab(0.6, 0.6, 0.08, lib.p_uniform(teal), z0=2.77, x=x, bevel_=0.02) # tile band
    l = slab(3.3, 0.6, 0.6, sp, z0=3.07, y=0.0, bevel_=0.05)               # lintel
    # carved device on the −Y face
    st = lib.polygon(star_pts(0, 3.37, 0.3, 0.15), 0.03)
    T(st, M(pos=(0, -0.31, 0)))
    P.paint(P.add(st, name="device", sharp=30), lib.p_uniform(teal))
    # crack line: a dark thin wedge at the corner
    cr = bevel(lib.cube(), 0.01, 1); T(cr, M(pos=(-1.2, -0.31, 3.3), rot=(0, 0.5, 0), scale=(0.05, 0.03, 0.45)))
    P.paint(P.add(cr, name="crack"), lib.p_uniform(shade(dark, 0.7)))
    # broken chunk on top
    ch = lib.rock(0.26, 1, 0.3, 1.5, seed=5, flat_bottom=False)
    T(ch, M(pos=(1.0, 0.0, 3.72)))
    P.paint(P.add(ch, name="chunk", sharp=35), sp)


def ob_obelisk():
    """full: tapered sandstone obelisk on a plinth, carved bands, pyramidion, a fallen chunk"""
    sp = sandstone('#d2b07a', seed=41, aoA=0.3, aoH=3.2, strata=0.3)
    dark = hexc('#8f6a3a'); teal = hexc('#2bb3a3')
    slab(1.4, 1.4, 0.35, sp, z0=0, bevel_=0.05)
    slab(1.1, 1.1, 0.25, sp, z0=0.35, bevel_=0.04)
    body = lib.cone(0.62, 0.34, 2.55, 4); T(body, M(pos=(0, 0, 1.78), rot=(0, 0, math.pi / 4)))
    bevel(body, 0.03, 1)
    o = P.add(body, name="shaft", sharp=35); P.paint(o, sp)
    pyr = lib.cone(0.34 * math.sqrt(2), 0.0, 0.45, 4); T(pyr, M(pos=(0, 0, 3.26), rot=(0, 0, math.pi / 4)))
    P.paint(P.add(pyr, name="pyr", sharp=35), lib.top_light(sp, 0.3))
    for z in (0.9, 1.45, 2.0, 2.55):  # carved bands on the −Y face
        w = 0.62 - 0.28 * (z - 0.5) / 2.55
        b = bevel(lib.cube(), 0.01, 1); T(b, M(pos=(0, -(w + 0.03) + 0.02, z), scale=(w * 1.2, 0.05, 0.07)))
        P.paint(P.add(b, name="band"), lib.p_uniform(teal))
    ch = lib.rock(0.28, 1, 0.3, 1.6, seed=8)
    T(ch, M(pos=(-0.95, 0.3, 0.14), scale=(1.2, 0.9, 0.7)))
    P.paint(P.add(ch, name="chunk", sharp=35), sp)


# ================================================================== خان ۳ — شبِ اژدها
def _dragon_tail(raised):
    """coiled dragon tail: spiral tube with dorsal spines and a spade tip (low obstacle ≈ 0.95 m)"""
    sc, scd, belly = hexc('#3f8f5a'), hexc('#2b6b40'), hexc('#9ccf9a')
    def scalep(co, n):
        c = mix(scd, sc, 0.5 + 0.5 * math.sin(co.x * 14 + co.y * 14 + co.z * 11))
        c = mix(c, belly, max(0.0, -n.z + 0.3) * 0.6)
        return lib.lighten(c, n, 0.15)
    R = lib.RNG
    pts, radii = [], []
    turns = 2.4
    n = 26
    for i in range(n):
        t = i / (n - 1)
        a = t * turns * math.tau
        r = 0.82 - 0.5 * t
        z = 0.2 + 0.46 * t
        pts.append((math.cos(a) * r * 1.15, math.sin(a) * r * 0.8, z)); radii.append(0.17 - 0.1 * t)
    if raised:  # the tip rears up in an S and shows the spade
        pts += [(0.0 + 0.18, -0.25, 0.55), (0.25, -0.42, 0.8), (0.45, -0.55, 0.95), (0.5, -0.7, 0.9)]
        radii += [0.08, 0.065, 0.05, 0.035]
    bm = lib.tube(pts, radii, n=9, cap=True)
    jitter(bm, 0.01, 3, seed=3)
    tail = P.add(bm, name="tail", sharp=80); P.paint(tail, scalep)
    # dorsal spines
    spine = hexc('#1f4a30')
    for i in range(2, n - 2, 2):
        p = lib.Vector(pts[i]); d = (lib.Vector(pts[i + 1]) - lib.Vector(pts[i - 1])).normalized()
        up = lib.Vector((0, 0, 1))
        side = d.cross(up).normalized()
        tip = p + up * (radii[i] + 0.14)
        base = p + up * (radii[i] * 0.8)
        bm = lib.cone(0.004, 0.045, 0.16, 4)
        q = lib.Vector((0, 0, 1)).rotation_difference((tip - base).normalized()).to_matrix().to_4x4()
        T(bm, M(pos=((base.x + tip.x) / 2, (base.y + tip.y) / 2, (base.z + tip.z) / 2)) @ q)
        P.paint(P.add(bm, name="spine", sharp=60), lib.p_uniform(spine))
    # spade / arrow tip
    end = lib.Vector(pts[-1]); d = (lib.Vector(pts[-1]) - lib.Vector(pts[-2])).normalized()
    spade = lib.polygon([(0.0, 0.0), (0.13, 0.1), (0.17, 0.28), (0.0, 0.45), (-0.17, 0.28), (-0.13, 0.1)], 0.06)
    q = lib.Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
    T(spade, M(pos=end) @ q)
    P.paint(P.add(spade, name="spade", sharp=40), lib.p_uniform(hexc('#2b6b40')))
    if not raised:
        bm = lib.rock(0.25, 1, 0.2, 1.5, seed=4)
        T(bm, M(pos=(0.55, 0.35, 0.05), scale=(1.2, 0.9, 0.6)))
        P.paint(P.add(bm, name="rock", sharp=35), stone(hexc('#8f8a80'), hexc('#5a5550'), seed=5, aoA=0.3, aoH=0.5))


def ob_tailcoil(): _dragon_tail(False)
def ob_tailcoil_b(): _dragon_tail(True)


def ob_wingsweep():
    """high: a dragon's wing sweeping low across the lane — bone arm + ribbed membrane (membrane bottom 2.28 m)"""
    bone = stone(hexc('#d8cfb8'), hexc('#8f8468'), scale=3, seed=7, aoA=0.2, aoH=3.2, top=0.25)
    mem = leafy(hexc('#2f6a5a'), hexc('#5aa890'), hexc('#1f3f3a'), scale=1.4, seed=8, dark_under=0.5, top=0.15)
    for x in (-1.3, 1.3):  # wing tips land on stone knobs
        bm = lib.rock(0.3, 1, 0.15, 1.5, seed=int(x * 10)); T(bm, M(pos=(x, 0, 0.25), scale=(1.0, 0.8, 1.4)))
        P.paint(P.add(bm, name="knob", sharp=35), bone)
    # leading-edge arm: rises from the left knob to a peak at x≈0.3
    arm = lib.tube([(-1.3, 0, 0.45), (-0.75, 0.02, 1.5), (-0.1, 0.0, 2.75), (0.35, 0.03, 3.1), (0.85, 0.0, 2.9), (1.3, 0.0, 2.75)], [0.1, 0.11, 0.12, 0.12, 0.1, 0.08], n=7)
    P.paint(P.add(arm, name="arm", sharp=60), bone)
    # fingers (ribs) from the arm peak down to the trailing edge
    tips = [(-1.3, 0.0, 2.75), (-0.55, 0.0, 2.4), (0.25, 0.0, 2.3), (0.9, 0.0, 2.42), (1.3, 0.0, 2.72)]
    root = lib.Vector((0.35, 0.03, 3.08))
    for i, t in enumerate(tips):
        rod(root, t, 0.045, bone, n=5, r1=0.025)
    # membrane as solidified strip between arm and the scalloped trailing edge
    pts = [(-1.25, 0.0, 2.8), (-0.95, 0.0, 2.56), (-0.55, 0.0, 2.4), (-0.15, 0.0, 2.5), (0.25, 0.0, 2.62), (0.65, 0.0, 2.5), (1.0, 0.0, 2.56), (1.25, 0.0, 2.78)]
    # build quads manually: top edge = arm sample, bottom edge = scalloped
    bm = bmesh_mesh_strip(pts, [(-1.3, 0, 0.5), (-0.75, 0.02, 1.55), (-0.1, 0.0, 2.78), (0.35, 0.03, 3.08), (0.85, 0.0, 2.9), (1.3, 0.0, 2.78)])
    P.paint(P.add(bm, name="membrane", sharp=80), mem)
    for t in tips:  # fingers visibly ride on the player-facing side of the membrane
        rod((root.x, root.y - 0.08, root.z), (t[0], t[1] - 0.08, t[2]), 0.04, bone, n=5, r1=0.02)


def bmesh_mesh_strip(bottom, top, thickness=0.04):
    """quad strip between a bottom polyline and a top polyline (resampled to the bottom's count)"""
    import bmesh
    bm = bmesh.new()
    n = len(bottom)
    def resample(line):
        out = []
        for i in range(n):
            t = i / (n - 1) * (len(line) - 1)
            k = int(t); f = t - k
            if k >= len(line) - 1: out.append(lib.Vector(line[-1]))
            else: out.append(lib.Vector(line[k]).lerp(lib.Vector(line[k + 1]), f))
        return out
    tp = resample(top)
    vb = [bm.verts.new(p) for p in bottom]; vt = [bm.verts.new(p) for p in tp]
    for i in range(n - 1): bm.faces.new((vb[i], vb[i + 1], vt[i + 1], vt[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=0.04)
    return bm


def ob_fallencolumn():
    """high: a fallen fluted column resting on two broken piers (clearance 2.25 m)"""
    sp = stone(hexc('#a9b8ae'), hexc('#5f7a6a'), scale=2.4, seed=17, aoA=0.35, aoH=2.2, top=0.2)
    for x in (-1.2, 1.2):
        bm = bevel(lib.cube(), 0.05, 2); T(bm, M(pos=(x, 0, 1.0), rot=(0.03, 0.05 * (1 if x > 0 else -0.6), 0), scale=(0.6, 0.8, 2.0)))
        P.paint(P.add(bm, name="pier", sharp=45), sp)
    col = lib.lathe([(0.42, -1.3), (0.44, -1.1), (0.44, 1.2), (0.4, 1.42)], 14)
    for v in col.verts:
        a = math.atan2(v.co.y, v.co.x); k = 1 - 0.05 * (0.5 + 0.5 * math.cos(a * 10)); v.co.x *= k; v.co.y *= k
    T(col, M(pos=(0, 0, 2.66), rot=(0, math.pi / 2, 0.03)))
    P.paint(P.add(col, name="column", sharp=70), sp)
    cap = lib.lathe([(0.42, 0.0), (0.62, 0.12), (0.66, 0.26), (0.56, 0.3)], 14); T(cap, M(pos=(-1.5, 0, 2.66), rot=(0, -math.pi / 2, 0)))
    P.paint(P.add(cap, name="capital", sharp=60), sp)
    # moss patch on top
    mp = lib.p_noise(hexc('#3f8a4a'), hexc('#5faa45'), scale=5, seed=3)
    bm = lib.blob(0.4, 1, 0.1, 2, seed=6); T(bm, M(pos=(0.3, 0.0, 3.08), scale=(1.8, 0.9, 0.25)))
    P.paint(P.add(bm, name="moss"), mp)


def ob_rockspire():
    """full: jagged rock spire with teal moss and crystals"""
    sp = stone(hexc('#7d8a9a'), hexc('#3f4a58'), scale=1.6, seed=23, aoA=0.45, aoH=3.2, top=0.25, strata=0.4, period=0.5)
    mp = lib.p_noise(hexc('#3f8a4a'), hexc('#2f6a44'), scale=4, seed=4)
    for z, r, s, sq in ((0.75, 0.95, 1, (1.1, 0.95, 0.9)), (1.75, 0.72, 2, (1.0, 0.9, 0.9)), (2.65, 0.45, 3, (0.9, 1.0, 0.9)), (3.2, 0.2, 4, (0.8, 0.8, 0.7))):
        bm = lib.rock(r, 2, 0.32, 1.3, seed=s, flat_bottom=False, squash=sq)
        T(bm, M(pos=(0.05 * s, -0.04 * s, z), rot=(0, 0.2 * s, 0)))
        def f(co, n, zc=z, rc=r):
            c = sp(co, n)
            return mix(c, mp(co, n), max(0.0, n.z - 0.35) * 1.4 * (1 if zc < 2.5 else 0.4))
        P.paint(P.add(bm, name="rock", sharp=32), f)
    for x, y, z, h in ((-0.5, -0.3, 0.0, 0.9), (0.55, 0.1, 0.0, 0.6)):
        bm = lib.cone(0.12, 0.0, h, 6); T(bm, M(pos=(x, y, z + h / 2), rot=(0.1, 0.2 * x, 0.3 * y)))
        P.paint(P.add(bm, name="crystal", sharp=30), crystal('#8fe8ff', '#2a7fa0', '#e6fbff', 0.35), per_face=True)


# ================================================================== خان ۴ — چشمهٔ جادو
def ob_cauldron():
    """low: black iron cauldron on three legs with a glowing violet brew and floating bubbles"""
    ironp = iron('#2a2a35', seed=5)
    pot = lib.lathe([(0.0, 0.25), (0.42, 0.28), (0.7, 0.45), (0.8, 0.7), (0.72, 0.9), (0.66, 0.97), (0.58, 0.97), (0.58, 0.9)], 14, close_bottom=True, close_top=False)
    P.paint(P.add(pot, name="pot", sharp=60), ironp)
    rim = lib.torus(0.66, 0.05, 14, 6); T(rim, M(pos=(0, 0, 0.97)))
    P.paint(P.add(rim, name="rim"), ironp)
    for a in (0.2, 2.3, 4.4):  # legs
        bm = lib.tube([(math.cos(a) * 0.5, math.sin(a) * 0.5, 0.35), (math.cos(a) * 0.6, math.sin(a) * 0.6, 0.02)], [0.06, 0.07], n=6)
        P.paint(P.add(bm, name="leg", sharp=60), ironp)
    for s in (-1, 1):  # handles
        bm = lib.torus(0.13, 0.025, 10, 5); T(bm, M(pos=(s * 0.78, 0, 0.85), rot=(0, math.pi / 2, 0)))
        P.paint(P.add(bm, name="handle"), ironp)
    brew = lib.cone(0.6, 0.6, 0.02, 16); T(brew, M(pos=(0, 0, 0.92)))
    P.paint(P.add(brew, name="brew"), lib.p_uniform(em(hexc('#b06bff'), 1.2)))
    for x, y, r, k in ((-0.18, -0.1, 0.07, 1.1), (0.2, 0.08, 0.05, 1.3), (0.0, 0.22, 0.04, 0.9)):
        bm = lib.sphere(r, 7, 5); T(bm, M(pos=(x, y, 0.96 + r)))
        P.paint(P.add(bm, name="bubble"), lib.p_uniform(em(hexc('#d9b3ff'), k)))
    # stirring stick
    rod((-0.35, 0.15, 0.55), (0.3, 0.32, 1.08), 0.025, wood('#6e4726', '#3a2010', '#9a7248', scale=8, aoA=0.0, aoH=1.0), n=5)


def ob_giantmushroom():
    """low: giant mushroom with a violet glowing cap"""
    stalk = stone(hexc('#e8dcc6'), hexc('#bfae90'), scale=2.5, seed=6, aoA=0.4, aoH=0.9, top=0.1)
    st = lib.lathe([(0.3, 0.0), (0.34, 0.15), (0.3, 0.5), (0.26, 0.8), (0.3, 0.95)], 10)
    jitter(st, 0.02, 2, seed=2)
    P.paint(P.add(st, name="stalk", sharp=60), stalk)
    cap_p = leafy(hexc('#a65ad6'), hexc('#d59af0'), hexc('#5a2a8a'), scale=2.0, seed=9, dark_under=0.55, top=0.25)
    cap = lib.lathe([(0.3, 0.74), (0.62, 0.66), (0.92, 0.68), (1.05, 0.78), (1.02, 0.86), (0.86, 0.97), (0.6, 1.04), (0.3, 1.08), (0.0, 1.1)], 16, close_bottom=False, close_top=False)
    jitter(cap, 0.02, 2.0, seed=7)
    P.paint(P.add(cap, name="cap", sharp=60), cap_p)
    gills = lib.cone(0.95, 0.36, 0.16, 16); T(gills, M(pos=(0, 0, 0.68)))
    P.paint(P.add(gills, name="gills"), lib.p_uniform(em(hexc('#c77dff'), 0.55)))
    for x, y, r in ((-0.5, -0.5, 0.11), (0.35, -0.55, 0.08), (0.6, 0.1, 0.1), (-0.2, 0.55, 0.09), (-0.75, 0.1, 0.07)):
        z = 1.06 - 0.3 * math.hypot(x, y) ** 2
        bm = lib.sphere(r, 7, 4); T(bm, M(pos=(x, y, z), scale=(1, 1, 0.4)))
        P.paint(P.add(bm, name="spot"), lib.p_uniform(em(hexc('#f3e0ff'), 0.8)))
    # small companion
    st2 = lib.lathe([(0.12, 0.0), (0.13, 0.3), (0.1, 0.4)], 8); T(st2, M(pos=(0.72, 0.25, 0)))
    P.paint(P.add(st2, name="stalk2"), stalk)
    c2 = lib.lathe([(0.0, 0.5), (0.2, 0.47), (0.3, 0.4), (0.32, 0.34), (0.0, 0.36)], 12, close_bottom=False, close_top=False); T(c2, M(pos=(0.72, 0.25, 0)))
    P.paint(P.add(c2, name="cap2", sharp=60), cap_p)


def ob_veilframe():
    """high: magical veil frame — twisted dark posts, crescent finials, a shimmering translucent veil"""
    wp = wood('#3a2a4a', '#1a1020', '#6a4a80', scale=5, seed=13, aoA=0.3, aoH=3.2)
    gold = hexc('#e8b84a')
    for s in (-1, 1):
        pts = [(s * 1.3, 0, 0), (s * 1.28, 0.03, 1.0), (s * 1.26, -0.03, 2.0), (s * 1.28, 0.02, 3.0), (s * 1.3, 0, 3.25)]
        bm = lib.tube(pts, [0.13, 0.11, 0.1, 0.1, 0.08], n=7)
        for v in bm.verts:  # twist ridges
            pass
        jitter(bm, 0.02, 2.5, seed=14 + s)
        P.paint(P.add(bm, name="post", sharp=70), wp)
        # crescent finial: a flat disc with a bite
        fin = lib.lathe([(0.0, 0.0), (0.16, 0.02), (0.2, 0.06), (0.16, 0.1), (0.0, 0.12)], 10); T(fin, M(pos=(s * 1.3, 0, 3.25)))
        P.paint(P.add(fin, name="finial", sharp=60), lib.top_light(lib.p_uniform(gold), 0.3))
        orb = lib.sphere(0.11, 8, 6); T(orb, M(pos=(s * 1.3, -0.1, 2.95)))
        P.paint(P.add(orb, name="orb"), lib.p_uniform(em(hexc('#c77dff'), 1.4)))
    bm = lib.tube([(-1.35, 0, 3.1), (0, 0.03, 3.2), (1.35, 0, 3.1)], [0.09, 0.1, 0.09], n=7)
    P.paint(P.add(bm, name="beam", sharp=60), wp)
    # the veil: hanging cloth with a starry sheen (solidified strip), bottom edge 2.3 m
    veil = bmesh_mesh_strip([(-1.0, 0.0, 2.3), (-0.5, 0.05, 2.26), (0, 0.0, 2.32), (0.5, -0.05, 2.27), (1.0, 0.0, 2.31)], [(-1.05, 0, 3.08), (-0.5, 0, 3.1), (0, 0, 3.12), (0.5, 0, 3.1), (1.05, 0, 3.08)])
    def veilstrip(co, n):
        k = 0.5 + 0.5 * math.sin(co.x * 9 + co.z * 7)
        c = mix(em(hexc('#b06bff'), 0.12), em(hexc('#e0b0ff'), 0.4), k ** 2)
        return c
    P.paint(P.add(veil, name="veil", sharp=80), veilstrip)
    # tassels along the bottom
    for x in (-0.9, -0.45, 0.0, 0.45, 0.9):
        bm = lib.cone(0.0, 0.03, 0.1, 5); T(bm, M(pos=(x, 0, 2.25)))
        P.paint(P.add(bm, name="tassel"), lib.p_uniform(gold))


def ob_crystalobelisk():
    """full: dark obelisk with violet crystal bands and a floating crystal on top"""
    sp = stone(hexc('#4a3a5a'), hexc('#241a30'), scale=2.0, seed=15, aoA=0.4, aoH=3.2, top=0.15)
    slab(1.0, 1.0, 0.3, sp, z0=0, bevel_=0.04)
    body = lib.cone(0.46, 0.3, 2.7, 4); T(body, M(pos=(0, 0, 1.65), rot=(0, 0, math.pi / 4))); bevel(body, 0.02, 1)
    P.paint(P.add(body, name="body", sharp=35), sp)
    glow = hexc('#c77dff')
    for z in (0.8, 1.55, 2.3):
        w = (0.46 + (0.3 - 0.46) * (z - 0.3) / 2.7) * 2 * 1.01
        b = bevel(lib.cube(), 0.01, 1); T(b, M(pos=(0, 0, z), rot=(0, 0, math.pi / 4), scale=(w, w, 0.06)))
        P.paint(P.add(b, name="band"), lib.p_uniform(em(glow, 0.8)))
    cr = lib.polygon([(0.0, 0.0), (0.3, 0.32), (0.0, 0.62), (-0.3, 0.32)], 0.6, plane='XY')
    # octahedron-like crystal (flat square diamond rotated 90°)
    bm = bmesh_oct(0.3, 0.62)
    T(bm, M(pos=(0, 0, 3.3)))
    P.paint(P.add(bm, name="crystal", sharp=20), crystal('#c77dff', '#6a2aa8', '#f0d6ff', 1.2), per_face=True)
    for x, y, h in ((-0.55, -0.2, 0.6), (0.5, 0.25, 0.45)):
        bm = bmesh_oct(0.12, h * 2); T(bm, M(pos=(x, y, h)))
        P.paint(P.add(bm, name="crystal2", sharp=20), crystal('#c77dff', '#6a2aa8', '#f0d6ff', 0.8), per_face=True)


def bmesh_oct(r, h):
    """octahedron: r = half width, h = total height (centred at origin)"""
    import bmesh
    bm = bmesh.new()
    top = bm.verts.new((0, 0, h / 2)); bot = bm.verts.new((0, 0, -h / 2))
    ring = [bm.verts.new((r * math.cos(a), r * math.sin(a), 0)) for a in [i * math.pi / 2 for i in range(4)]]
    for i in range(4):
        bm.faces.new((ring[i], ring[(i + 1) % 4], top)); bm.faces.new((ring[(i + 1) % 4], ring[i], bot))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


# ================================================================== خان ۵ — مرزِ اولاد
def ob_fence():
    """low: wooden fence — five pointed posts, two rails, slight lean"""
    wp = wood('#8a5a32', '#4a2a12', '#b88a52', scale=5, seed=17, aoA=0.4, aoH=1.0)
    rp = plank('#a06a38', seed=3, along=0.15, aoA=0.15, aoH=1.0)
    for i, x in enumerate((-0.9, -0.45, 0.0, 0.45, 0.9)):
        h = 1.0 + (0.04 if i % 2 else 0.0)
        bm = lib.cone(0.07, 0.05, h - 0.1, 6); T(bm, M(pos=(x, 0, (h - 0.1) / 2), rot=(0, (i - 2) * 0.02, 0)))
        P.paint(P.add(bm, name="post", sharp=60), wp)
        tip = lib.cone(0.05, 0.0, 0.14, 6); T(tip, M(pos=(x, 0, h - 0.05)))
        P.paint(P.add(tip, name="tip", sharp=60), wp)
    for z in (0.35, 0.75):
        bm = bevel(lib.cube(), 0.02, 1); T(bm, M(pos=(0, 0.08, z), rot=(0.02, 0.0, 0.0), scale=(2.0, 0.09, 0.16)))
        P.paint(P.add(bm, name="rail"), rp)
    # vine / rope lashing
    rope = hexc('#c9b082')
    for x in (-0.45, 0.45):
        for z in (0.35, 0.75):
            bm = lib.torus(0.09, 0.012, 8, 4); T(bm, M(pos=(x, 0.04, z), rot=(0, 0, 0)))
            P.paint(P.add(bm, name="lash"), lib.p_uniform(rope))


def ob_cart():
    """low: supply cart with two spoked wheels, loaded with sacks and amphorae (top ≈ 0.95 m)"""
    wp = wood('#7a4e2a', '#3a2010', '#a87a48', scale=5, seed=19, aoA=0.3, aoH=1.0)
    rp = plank('#9a6a3a', seed=5, along=1.0, aoA=0.2, aoH=1.0)
    ironp = iron('#4a4a52', seed=7)
    bed = bevel(lib.cube(), 0.03, 2); T(bed, M(pos=(0, 0, 0.55), scale=(1.6, 1.0, 0.14)))
    P.paint(P.add(bed, name="bed"), rp)
    for x in (-0.55, 0.55):  # shafts
        bm = lib.tube([(x, 0.45, 0.5), (x * 0.7, 1.5, 0.25)], [0.04, 0.03], n=5)
        P.paint(P.add(bm, name="shaft", sharp=60), wp)
    for x in (-0.9, 0.9):  # wheels
        wheel(x, 0.05, 0.42, 0.07, rp, ironp)
    sackp = lib.p_noise(hexc('#d9c9a0'), hexc('#bfa878'), scale=4, seed=9)
    for x, y, r in ((-0.45, -0.1, 0.3), (0.2, 0.1, 0.33), (0.6, -0.15, 0.28)):
        bm = lib.blob(r, 2, 0.1, 1.5, seed=int(r * 20)); T(bm, M(pos=(x, y, 0.62 + r * 0.7), scale=(1.0, 0.85, 0.75)))
        P.paint(P.add(bm, name="sack"), sackp)
    # amphora
    am = lib.lathe([(0.0, 0.0), (0.1, 0.02), (0.14, 0.1), (0.12, 0.22), (0.05, 0.34), (0.06, 0.42), (0.09, 0.46)], 10)
    T(am, M(pos=(0.0, -0.25, 0.62)))
    P.paint(P.add(am, name="amphora", sharp=60), lib.top_light(lib.p_noise(hexc('#b9683f'), hexc('#8a4a2a'), scale=3, seed=2), 0.2))


def wheel(x, y, R, thick, rp, ironp, axis='x', spokes=8):
    """spoked wheel centred at (x, y, R) in the plane ⟂ axis"""
    rim = lib.torus(R - thick / 2, thick / 2, 14, 6)
    T(rim, M(pos=(x, y, R), rot=(0, math.pi / 2, 0)))
    P.paint(P.add(rim, name="rim"), rp)
    hub = lib.cyl(0.08, thick * 1.4, 8); T(hub, M(pos=(x, y, R), rot=(0, math.pi / 2, 0)))
    P.paint(P.add(hub, name="hub"), ironp)
    for i in range(spokes):
        a = i * math.tau / spokes
        p0 = (x, y, R); p1 = (x, y + math.cos(a) * (R - thick), R + math.sin(a) * (R - thick))
        rod(p0, p1, 0.022, rp, n=4, cap=False)


def ob_spearrack():
    """high: a rack of spears laid horizontally between two A-frames (lowest spear 2.28 m)"""
    wp = wood('#6e4726', '#3a2010', '#9a7248', scale=5, seed=23, aoA=0.3, aoH=3.1)
    steel = lib.top_light(lib.p_noise(hexc('#c9ced6'), hexc('#7a8490'), scale=6, seed=3), 0.4)
    red = cloth(hexc('#c0392b'), hexc('#e0708a'), 0.25, 'z')
    for x in (-1.3, 1.3):
        for s in (-1, 1):
            rod((x, s * 0.35, 0), (x, 0, 3.1), 0.05, wp, n=6)
    beam(-1.4, 1.4, 0.0, 3.02, 3.12, 0.1, wp)
    # spears: horizontal, tips toward the player (−Y)
    R = lib.RNG
    for i, z in enumerate((2.36, 2.56, 2.76, 2.95)):
        x0 = -1.2 + (i % 2) * 0.1; x1 = 1.2 - ((i + 1) % 2) * 0.1
        rod((x0, 0.0 - i * 0.02, z), (x1, 0.02, z + 0.02), 0.022, wp, n=5, cap=False)
        tip = lib.cone(0.05, 0.0, 0.26, 5)
        q = lib.Vector((0, 0, 1)).rotation_difference(lib.Vector((-0.5, -1.0, -0.05)).normalized()).to_matrix().to_4x4()
        T(tip, M(pos=(x0 - 0.08, -0.2, z - 0.03)) @ q)
        P.paint(P.add(tip, name="tip", sharp=30), steel)
        # tassel under the spear
        bm = lib.cone(0.0, 0.04, 0.14, 5); T(bm, M(pos=(x0 + 0.25, 0.0, z - 0.13)))
        P.paint(P.add(bm, name="tassel"), red)
    # banner cloth hanging from the beam's end (2.3 m bottom)
    cl = cloth_grid(0.6, 0.72, 3.02, -1.3, 4, 2, 0.03)
    P.paint(P.add(cl, name="cloth", sharp=80), red)


def cloth_grid(w, h, ztop, x0=0.0, cols=8, rows=3, thickness=0.03, curve=0.0):
    """cloth in the XZ plane hanging from ztop: width w (x0..x0+w), height h, subdivided cols x rows; `curve` bends it
    around the vertical axis (cylinder-like). Faces the player (−Y)."""
    import bmesh
    bm = bmesh.new()
    grid = []
    for j in range(rows + 1):
        row = []
        t = j / rows
        for i in range(cols + 1):
            u = i / cols
            x = x0 + u * w
            z = ztop - t * h
            y = curve * (1 - (2 * u - 1) ** 2) * (0.4 + 0.6 * t) - 0.03 * t
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for j in range(rows):
        for i in range(cols): bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if thickness > 0: bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=thickness)
    return bm


def ob_bannergate():
    """high: banner gate — posts with gold finials, crossbar, a rigged cloth banner (bones flag_1..3)"""
    wp = wood('#8a5a32', '#4a2a12', '#b88a52', scale=5, seed=29, aoA=0.3, aoH=3.2)
    gold = lib.top_light(lib.p_noise(hexc('#e8b84a'), hexc('#b98a1e'), scale=6, seed=2), 0.3)
    for x in (-1.3, 1.3):
        bm = lib.cone(0.1, 0.07, 3.3, 8); T(bm, M(pos=(x, 0, 1.65)))
        P.paint(P.add(bm, name="post", sharp=60), wp)
        fin = lib.lathe([(0.0, 0.0), (0.1, 0.03), (0.12, 0.1), (0.05, 0.2), (0.0, 0.3)], 8); T(fin, M(pos=(x, 0, 3.3)))
        P.paint(P.add(fin, name="finial", sharp=60), gold)
    bm = lib.tube([(-1.42, 0, 3.12), (0, 0, 3.14), (1.42, 0, 3.12)], [0.06, 0.07, 0.06], n=7)
    P.paint(P.add(bm, name="bar", sharp=60), wp)
    # banner: 2 m wide cloth hanging from the bar, bottom 2.25 m, with a sun-lion device (painted)
    cl = cloth_grid(2.0, 0.85, 3.1, -1.0, 12, 4, 0.03)
    base, stripe, dev, lapis = hexc('#b03a3a'), hexc('#e8b84a'), hexc('#f4e2a0'), hexc('#1b2a66')
    def banner(co, n):
        c = base
        if abs(co.x) > 0.9 or co.z < 2.36: c = stripe          # gold border
        r = math.hypot(co.x, co.z - 2.74)
        if r < 0.27: c = dev                                   # sun disc
        if r < 0.16: c = lapis                                  # lion silhouette (dark disc)
        return c
    P.paint(P.add(cl, name="banner", sharp=80), banner)


def banner_rig(ob):
    """skin the banner cloth to 3 vertical strips (flag_1..3, hanging from the crossbar); everything else to root"""
    arm = lib.armature("root", [("root", (0, 0, 0), (0, 0, 0.3), None),
                                ("flag_1", (-0.75, 0, 3.1), (-0.75, 0, 2.3), "root"),
                                ("flag_2", (0.0, 0, 3.1), (0.0, 0, 2.3), "root"),
                                ("flag_3", (0.75, 0, 3.1), (0.75, 0, 2.3), "root")])
    def bump(k):
        return lambda co: 0.0 if co.z > 3.02 else max(0.0, 1.0 - abs(co.x - k) / 0.75)
    lib.skin(ob, arm, {'flag_1': bump(-0.75), 'flag_2': bump(0.0), 'flag_3': bump(0.75)})
    return arm


def ob_warwall():
    """full (section, 4 m long): palisade war wall — logs, crossbeams, a shield row, banners (tiles along Y)"""
    logp = wood('#6e4726', '#2a1608', '#8a6a40', scale=4.5, seed=31, aoA=0.4, aoH=3.0, along=0.15)
    rp = plank('#9a6a3a', seed=4, along=1.0, aoA=0.2, aoH=3.0)
    red = cloth(hexc('#c0392b'), hexc('#e8b84a'), 0.3, 'z')
    ironp = iron('#4a4a52', seed=9)
    # 9 vertical logs (tips at 3.2), tiled seamlessly along Y every 0.44 m
    for i in range(9):
        y = -2.0 + 0.222 + i * 0.444
        h = 3.05 + (0.12 if i % 2 else 0.0) + (0.03 * (i % 3))
        bm = lib.cone(0.19, 0.17, h - 0.18, 7); T(bm, M(pos=(0.05 * ((i % 3) - 1), y, (h - 0.18) / 2)))
        P.paint(P.add(bm, name="log", sharp=60), logp)
        tip = lib.cone(0.17, 0.0, 0.22, 7); T(tip, M(pos=(0.05 * ((i % 3) - 1), y, h - 0.09)))
        P.paint(P.add(tip, name="tip", sharp=60), logp)
    for z in (0.9, 2.3):  # crossbeams on the player side
        bm = bevel(lib.cube(), 0.02, 1); T(bm, M(pos=(-0.2, 0, z), scale=(0.14, 4.0, 0.2)))
        P.paint(P.add(bm, name="beam"), rp)
    # shields row and small banners
    for y in (-1.55, -0.65, 0.25, 1.15):
        sh = lib.lathe([(0.0, 0.0), (0.2, 0.03), (0.3, 0.08), (0.33, 0.1)], 8); T(sh, M(pos=(-0.3, y, 1.6), rot=(0, -math.pi / 2, 0)))
        P.paint(P.add(sh, name="shield", sharp=60), red)
    for y in (-1.1, 0.7):
        cl = bmesh_mesh_strip([(0.0, 0.0, 2.4), (0.0, 0.3, 2.45), (0.0, 0.6, 2.4)], [(0.0, 0.0, 3.05), (0.0, 0.3, 3.05), (0.0, 0.6, 3.05)])
        # rotate strip so it faces the player (−Y) and hangs on the player side
        T(cl, M(pos=(-0.3, y, 0), rot=(0, 0, 0)))
        P.paint(P.add(cl, name="banner", sharp=80), red)
    return None


def ob_icewall():
    """full (section, 4 m long): the Div's frozen wall — three courses of dark cave blocks under an ice glaze, icicles
    and glowing frost on both long faces (tiles along Y; the خان هفتم trial's 'wall' waves, len 7 m)"""
    sp = stone(hexc('#4a5568'), hexc('#252a38'), scale=2.6, seed=61, aoA=0.3, aoH=3.2, top=0.25, strata=0.3)
    ip = ice('#bfe6f7', '#eefaff', '#6fb6dc', seed=9)
    glow = crystal('#9fe8ff', '#3a8fc0', '#e8fbff', 0.25)
    # three courses of staggered blocks (flat ends at y = ±2 so sections join seamlessly)
    for course, widths in enumerate(([0.9, 1.0, 0.9, 0.9, 0.3], [0.45, 1.0, 0.9, 1.0, 0.65], [0.3, 0.9, 1.0, 0.9, 0.9])):
        z0 = 0.05 + course * 1.05
        y = -2.0
        for i, w in enumerate(widths):
            bm = bevel(lib.cube(), 0.03, 1)
            h = 1.0 + (0.08 if i % 3 == 0 else 0.0)
            T(bm, M(pos=(0.05 * (1 if course % 2 else -1), y + w / 2, z0 + h / 2), rot=(0, 0, 0), scale=(0.42, w - 0.04, h)))
            P.paint(P.add(bm, name="block", sharp=50), sp)
            y += w
    # ice glaze on top
    cap = bevel(lib.cube(), 0.05, 2); T(cap, M(pos=(0, 0, 3.3), scale=(0.5, 4.0, 0.16)))
    P.paint(P.add(cap, name="glaze", sharp=50), ip)
    # icicles hanging from the glaze on both long faces; frost crystals glowing faintly at the base
    for side in (-1, 1):
        for i in range(6):
            y = -1.75 + i * 0.7 + (0.15 if side > 0 else 0.0)
            L = 0.3 + 0.12 * (i % 3)
            ic = lib.cone(0.06, 0.0, L, 6); T(ic, M(pos=(side * (0.3 + 0.02 * (i % 2)), y, 3.22 - L / 2), rot=(math.pi, 0, 0)))
            P.paint(P.add(ic, name="icicle", sharp=60), ip)
        for y in (-1.4, 0.3, 1.6):
            cr = lib.ico(0.16, 0); T(cr, M(pos=(side * 0.3, y, 0.18), scale=(0.6, 1.0, 1.4)))
            P.paint(P.add(cr, name="frost", sharp=20), glow, per_face=True)


def ob_chariot():
    """full: war chariot — two big spoked wheels, a rounded body, two long shafts toward the player, a yoke"""
    wp = wood('#6e4726', '#2a1608', '#8a6a40', scale=5, seed=37, aoA=0.3, aoH=2.5)
    rp = plank('#9a6a3a', seed=6, along=0.4, aoA=0.2, aoH=2.5)
    ironp = iron('#4a4a52', seed=11)
    red = cloth(hexc('#b03a3a'), hexc('#e8b84a'), 0.28, 'z', aoA=0.1, aoH=1.5)
    for x in (-1.0, 1.0):  # wheels (radius 0.75)
        wheel(x, 0.0, 0.75, 0.1, rp, ironp, spokes=10)
    # axle
    rod((-1.1, 0, 0.75), (1.1, 0, 0.75), 0.06, ironp, n=6)
    # body: rounded box with a raised back
    body = bevel(lib.cube(), 0.08, 3); T(body, M(pos=(0, 0.1, 1.0), scale=(1.5, 1.0, 0.7)))
    P.paint(P.add(body, name="body", sharp=45), rp)
    back = bevel(lib.cube(), 0.05, 2); T(back, M(pos=(0, 0.6, 1.45), rot=(-0.15, 0, 0), scale=(1.5, 0.1, 0.6)))
    P.paint(P.add(back, name="back"), rp)
    dev = lib.polygon(star_pts(0, 1.0, 0.2, 0.1), 0.03)
    T(dev, M(pos=(0, -0.42, 0)))
    P.paint(P.add(dev, name="device", sharp=30), red)
    # shafts pointing toward the player (−Y)
    for x in (-0.55, 0.55):
        bm = lib.tube([(x, -0.4, 0.8), (x * 0.9, -1.6, 0.55), (x * 0.8, -2.4, 0.5)], [0.05, 0.045, 0.04], n=6)
        P.paint(P.add(bm, name="shaft", sharp=60), wp)
    rod((-0.5, -2.3, 0.5), (0.5, -2.3, 0.5), 0.04, wp, n=6)  # yoke
    # tall banner pole so the chariot reads as a full blocker (3.2 m)
    rod((0.55, 0.55, 0.6), (0.55, 0.6, 3.2), 0.035, wp, n=5)
    flag = cloth_grid(0.7, 0.6, 3.15, 0.0, 4, 2, 0.03)
    T(flag, M(pos=(0.57, 0.6, 0), rot=(0, 0, -math.pi / 2)))
    P.paint(P.add(flag, name="flag", sharp=80), red)
    # scythes on the axle ends
    for s in (-1, 1):
        bm = lib.tube([(s * 1.15, 0, 0.75), (s * 1.25, -0.4, 0.7), (s * 1.2, -0.7, 0.6)], [0.02, 0.015, 0.0], n=4, cap=False)
        P.paint(P.add(bm, name="scythe", sharp=60), ironp)


# ================================================================== خان ۶ — سپاهِ ارژنگ
def ob_weaponrack():
    """low: weapon rack — A-frame with a bar, spears/axes leaning, a mace"""
    wp = wood('#5a3a22', '#2a1608', '#8a6a40', scale=5, seed=41, aoA=0.4, aoH=1.0)
    steel = lib.top_light(lib.p_noise(hexc('#c9ced6'), hexc('#7a8490'), scale=6, seed=4), 0.4)
    dark = iron('#3b2a1c', seed=6)
    for x in (-0.9, 0.9):
        rod((x, -0.3, 0), (x, 0, 0.98), 0.045, wp, n=6); rod((x, 0.3, 0), (x, 0, 0.98), 0.045, wp, n=6)
    rod((-1.0, 0, 0.9), (1.0, 0, 0.9), 0.045, wp, n=6)
    rod((-0.9, 0, 0.3), (0.9, 0, 0.3), 0.04, wp, n=6)
    R = lib.RNG
    for i in range(5):  # spears leaning on the bar, tips up
        x = -0.7 + i * 0.35
        p0 = (x + 0.05, -0.25, 0.0); p1 = (x - 0.05, 0.1, 1.0 + (i % 2) * 0.06)
        rod(p0, p1, 0.02, wp, n=5, cap=False)
        tip = lib.cone(0.045, 0.0, 0.18, 5)
        q = lib.Vector((0, 0, 1)).rotation_difference(lib.Vector((p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2])).normalized()).to_matrix().to_4x4()
        T(tip, M(pos=(p1[0] - (p1[0] - p0[0]) * 0.09, p1[1] - (p1[1] - p0[1]) * 0.09, p1[2] - (p1[2] - p0[2]) * 0.09)) @ q)
        P.paint(P.add(tip, name="tip", sharp=30), steel)
    # axe
    rod((0.75, 0.05, 0.05), (0.62, -0.05, 0.98), 0.025, wp, n=5, cap=False)
    hd = bevel(lib.cube(), 0.01, 1); T(hd, M(pos=(0.62, -0.05, 0.92), rot=(0, 0.6, 0), scale=(0.22, 0.05, 0.16)))
    P.paint(P.add(hd, name="axehead"), steel)
    # mace head on the ground
    mh = lib.sphere(0.1, 8, 6); T(mh, M(pos=(-0.85, -0.3, 0.1), scale=(1, 1, 0.9)))
    P.paint(P.add(mh, name="macehead"), dark)


def ob_torchstand():
    """low: iron brazier on three legs with a glowing fire"""
    ironp = iron('#3b2a1c', seed=13)
    for a in (0.4, 2.5, 4.6):
        rod((math.cos(a) * 0.5, math.sin(a) * 0.45, 0.0), (math.cos(a) * 0.28, math.sin(a) * 0.25, 0.72), 0.035, ironp, n=5)
    bowl = lib.lathe([(0.0, 0.66), (0.22, 0.66), (0.45, 0.8), (0.5, 0.92), (0.46, 0.94), (0.36, 0.82), (0.0, 0.74)], 12, close_bottom=False, close_top=False)
    P.paint(P.add(bowl, name="bowl", sharp=60), ironp)
    flame = hexc('#ff8c1a'); core = hexc('#ffe08a')
    for i, (x, y, r, h) in enumerate(((0.0, 0.0, 0.22, 0.38), (-0.14, 0.06, 0.12, 0.26), (0.13, -0.05, 0.11, 0.22))):
        bm = lib.cone(r, 0.0, h, 6); T(bm, M(pos=(x, y, 0.78 + h / 2), rot=(0.05, 0.08 * (i - 1), 0)))
        P.paint(P.add(bm, name="flame", sharp=50), lib.p_gradient(em(flame, 1.1), em(core, 1.6), 0.75, 1.3))
    # coal glow in the bowl
    coal = lib.cone(0.36, 0.36, 0.03, 12); T(coal, M(pos=(0, 0, 0.79)))
    P.paint(P.add(coal, name="coals"), lib.p_uniform(em(hexc('#ff5a10'), 0.9)))


def ob_spearwall():
    """high: iron frame with a lattice of crossed spears (lowest points 2.25 m)"""
    ironp = iron('#3a3a42', seed=15)
    steel = lib.top_light(lib.p_noise(hexc('#c9ced6'), hexc('#7a8490'), scale=6, seed=4), 0.4)
    wp = wood('#5a3a22', '#2a1608', '#8a6a40', scale=6, seed=7, aoA=0.2, aoH=3.1)
    for x in (-1.3, 1.3):
        bm = lib.cone(0.08, 0.06, 3.15, 6); T(bm, M(pos=(x, 0, 1.575)))
        P.paint(P.add(bm, name="post", sharp=60), ironp)
    rod((-1.4, 0, 3.1), (1.4, 0, 3.1), 0.06, ironp, n=6)
    # crossed spears between 2.3 and 3.08
    for i in range(4):
        x0 = -1.15 + i * 0.6
        rod((x0, 0.0, 2.3), (x0 + 0.75, 0.04, 3.08), 0.018, wp, n=5, cap=False)
        rod((x0 + 0.75, 0.0, 2.3), (x0, 0.04, 3.08), 0.018, wp, n=5, cap=False)
        for (x, z) in ((x0, 2.3), (x0 + 0.75, 2.3)):
            tip = lib.cone(0.04, 0.0, 0.16, 5); T(tip, M(pos=(x, 0, z + 0.03)))
            P.paint(P.add(tip, name="tip", sharp=30), steel)
    # small skull / horn device on the beam centre
    dev = lib.sphere(0.13, 8, 6); T(dev, M(pos=(0, -0.05, 3.22), scale=(1, 0.9, 0.8)))
    P.paint(P.add(dev, name="skull"), lib.top_light(lib.p_uniform(hexc('#e8dcc6')), 0.2))
    for s in (-1, 1):
        h = lib.cone(0.03, 0.0, 0.18, 5); T(h, M(pos=(s * 0.15, -0.05, 3.35), rot=(0, -s * 0.6, 0)))
        P.paint(P.add(h, name="horn", sharp=30), lib.p_uniform(hexc('#f4ecdc')))


def ob_torchgate():
    """high: torch gate — posts with torches on top and lanterns under the beam (lanterns bottom 2.28 m)"""
    wp = wood('#5a3a22', '#2a1608', '#8a6a40', scale=5, seed=47, aoA=0.3, aoH=3.3)
    flame, core = hexc('#ff8c1a'), hexc('#ffe08a')
    ironp = iron('#3b2a1c', seed=17)
    for x in (-1.3, 1.3):
        bm = lib.cone(0.09, 0.07, 3.25, 8); T(bm, M(pos=(x, 0, 1.625)))
        P.paint(P.add(bm, name="post", sharp=60), wp)
        # torch: basket + flame on top
        bask = lib.lathe([(0.0, 0.0), (0.12, 0.02), (0.16, 0.1), (0.14, 0.2), (0.0, 0.2)], 8); T(bask, M(pos=(x, 0, 3.25)))
        P.paint(P.add(bask, name="basket", sharp=60), ironp)
        bm = lib.cone(0.13, 0.0, 0.42, 6); T(bm, M(pos=(x, 0, 3.55)))
        P.paint(P.add(bm, name="flame", sharp=50), lib.p_gradient(em(flame, 1.1), em(core, 1.6), 3.4, 3.95))
    beam(-1.4, 1.4, 0.0, 3.05, 3.16, 0.12, wp)
    for x in (-0.65, 0.65):  # hanging lanterns
        rod((x, 0, 3.05), (x, 0, 2.72), 0.012, ironp, n=4, cap=False)
        lan = lib.lathe([(0.0, 2.44), (0.08, 2.46), (0.11, 2.56), (0.1, 2.66), (0.04, 2.72), (0.0, 2.74)], 6)
        P.paint(P.add(lan, name="lantern", sharp=50), lib.p_uniform(em(hexc('#ffd27a'), 1.3)))
        cap = lib.cone(0.12, 0.02, 0.08, 6); T(cap, M(pos=(x, 0, 2.76)))
        P.paint(P.add(cap, name="cap", sharp=50), ironp)


def soldier_rig(ob):
    """div soldier skin: legs swing at the hip (z = 1.1), arms at the shoulder; the club rides with arm_R"""
    arm = lib.armature("root", [("root", (0, 0, 0), (0, 0, 0.4), None),
                                ("leg_L", (-0.3, 0, 1.1), (-0.3, 0, 0.0), "root"), ("leg_R", (0.3, 0, 1.1), (0.3, 0, 0.0), "root"),
                                ("spine", (0, 0, 1.1), (0, 0, 2.2), "root"),
                                ("head", (0, 0, 2.3), (0, 0, 3.0), "spine"),
                                ("arm_L", (-0.7, 0, 2.15), (-0.7, 0, 1.0), "spine"), ("arm_R", (0.7, 0, 2.15), (0.7, 0, 1.0), "spine")])
    def leg(side):
        return lambda c: max(0.0, min(1.0, (1.15 - c.z) / 0.1)) * (1.0 if side * c.x > 0.0 else 0.0)
    def armw(side):
        def f(c):
            if c.z > 2.3 or c.z < 0.15: return 0.0
            if side < 0: return 1.0 if (c.x < -0.5 and abs(c.y) < 0.4) else 0.0
            return 1.0 if ((c.x > 0.5 and abs(c.y) < 0.4) or (0.3 < c.x < 0.95 and -0.5 < c.y < 0.25 and c.z < 2.3 and c.z > 0.15)) else 0.0
        return f
    lib.skin(ob, arm, {
        'leg_L': leg(-1), 'leg_R': leg(1), 'spine': lambda c: 0.0 if c.z < 1.02 else (1.0 if c.z < 2.25 else max(0.0, (2.4 - c.z) / 0.15)),
        'head': lambda c: 1.0 if c.z > 2.35 else (max(0.0, (c.z - 2.2) / 0.15) if c.z > 2.2 else 0.0),
        'arm_L': armw(-1), 'arm_R': armw(1)})
    return arm


def ob_soldier():
    """full: div soldier — red-black skin, horned helm, spiked club; legs/arms rigged (bones leg_L/R, arm_L/R, head)"""
    skin = lib.p_noise(hexc('#5a2230'), hexc('#3a1420'), scale=3, seed=3)
    skinp = lib.ao(skin, 0, 3.2, 0.35)
    helm = iron('#3a3a42', seed=5); bone = hexc('#f4ecdc'); club = wood('#3b2a1c', '#1a1008', '#5a4a3a', scale=8, seed=9, aoA=0.2, aoH=1.0)
    eye = hexc('#ffd34d')
    # legs
    for x in (-0.3, 0.3):
        bm = lib.cone(0.17, 0.2, 1.1, 8); T(bm, M(pos=(x, 0, 0.55)))
        P.paint(P.add(bm, name="leg", sharp=60), skinp)
        ft = bevel(lib.cube(), 0.04, 2); T(ft, M(pos=(x, -0.1, 0.06), scale=(0.34, 0.5, 0.12)))
        P.paint(P.add(ft, name="foot", sharp=45), skinp)
    # torso: barrel with belt
    torso = lib.lathe([(0.4, 1.05), (0.55, 1.3), (0.58, 1.8), (0.5, 2.15), (0.3, 2.3)], 10)
    jitter(torso, 0.02, 2, seed=2)
    P.paint(P.add(torso, name="torso", sharp=60), skinp)
    belt = lib.lathe([(0.57, 1.2), (0.6, 1.28), (0.6, 1.4), (0.57, 1.46)], 10); P.paint(P.add(belt, name="belt"), iron('#2a2a2a', seed=6))
    # arms: upper + fore, right arm holds the club
    for s in (-1, 1):
        x = s * 0.7
        bm = lib.tube([(x * 0.85, 0, 2.2), (x, 0.02, 1.75), (x * 0.95, -0.05, 1.25), (x * 0.9, -0.1, 1.0)], [0.17, 0.15, 0.13, 0.11], n=7)
        P.paint(P.add(bm, name="arm", sharp=60), skinp)
        hd = lib.sphere(0.14, 7, 5); T(hd, M(pos=(x * 0.9, -0.1, 0.98)))
        P.paint(P.add(hd, name="hand"), skinp)
    # head + helmet
    hd = lib.sphere(0.36, 10, 7); T(hd, M(pos=(0, -0.02, 2.6), scale=(1, 0.95, 1.0)))
    P.paint(P.add(hd, name="head"), skinp)
    helmet = lib.lathe([(0.38, 2.72), (0.4, 2.85), (0.3, 3.05), (0.12, 3.2), (0.0, 3.25)], 10)
    P.paint(P.add(helmet, name="helm", sharp=60), helm)
    for s in (-1, 1):
        h = lib.cone(0.07, 0.0, 0.45, 6); T(h, M(pos=(s * 0.3, 0, 3.0), rot=(-0.3, -s * 0.5, 0)))
        P.paint(P.add(h, name="horn", sharp=50), lib.p_gradient(bone, shade(bone, 0.7), 2.85, 3.3))
        e = lib.sphere(0.055, 6, 4); T(e, M(pos=(s * 0.13, -0.34, 2.65)))
        P.paint(P.add(e, name="eye"), lib.p_uniform(em(eye, 1.4)))
    # jaw / tusks
    for s in (-1, 1):
        t = lib.cone(0.03, 0.0, 0.1, 5); T(t, M(pos=(s * 0.1, -0.3, 2.4), rot=(math.pi, 0, 0)))
        P.paint(P.add(t, name="tusk", sharp=40), lib.p_uniform(bone))
    # club in the right hand (rigid to arm_R): handle + studded head
    bm = lib.tube([(0.63, -0.1, 0.2), (0.63, -0.1, 1.6)], [0.06, 0.05], n=6)
    P.paint(P.add(bm, name="clubhandle", sharp=60), club)
    hd = lib.blob(0.24, 1, 0.1, 2, seed=8); T(hd, M(pos=(0.63, -0.1, 1.82), scale=(1, 1, 1.3)))
    P.paint(P.add(hd, name="clubhead", sharp=50), club)
    for i in range(6):
        a = i * math.tau / 6
        sp = lib.cone(0.03, 0.0, 0.1, 4); T(sp, M(pos=(0.63 + math.cos(a) * 0.26, -0.1 + math.sin(a) * 0.26, 1.8), rot=(math.pi / 2 - 0, -math.cos(a) * 1.2, math.sin(a) * 1.2)))
        P.paint(P.add(sp, name="spike", sharp=40), lib.p_uniform(hexc('#8a8f98')))
    return soldier_rig


# ================================================================== خان ۷ — غارِ دیو سپید
def ob_millstone():
    """low: upright millstone on its edge with a wooden axle stub and radial grooves"""
    st = stone(hexc('#8d8f94'), hexc('#4a4a50'), scale=3, seed=51, aoA=0.4, aoH=1.0, top=0.25)
    disc = lib.lathe([(0.0, -0.16), (0.54, -0.16), (0.62, -0.11), (0.62, 0.11), (0.54, 0.16), (0.0, 0.16)], 16)
    # carved grooves: radial ridges on the faces
    for v in disc.verts:
        r = math.hypot(v.co.x, v.co.y)
        if r > 0.18 and abs(abs(v.co.z) - 0.17) < 1e-3:
            a = math.atan2(v.co.y, v.co.x); v.co.z -= 0.012 * (0.5 + 0.5 * math.sin(a * 9))
    T(disc, M(pos=(0, 0, 0.62), rot=(0, math.pi / 2 + 0.12, 0.08)))
    def groove(co, n):
        c = st(co, n)
        r = math.hypot(co.z - 0.62, co.y)
        a = math.atan2(co.y, co.z - 0.62)
        return mix(c, shade(c, 0.6), (0.5 + 0.5 * math.sin(a * 9)) * (0.6 if r > 0.2 else 0.0))
    P.paint(P.add(disc, name="disc", sharp=60), groove)
    bm = lib.cyl(0.11, 0.46, 8); T(bm, M(pos=(0, 0, 0.62), rot=(0, math.pi / 2 + 0.12, 0.08)))
    P.paint(P.add(bm, name="axle", sharp=60), wood('#6e4726', '#3a2010', '#9a7248', scale=6, aoA=0.0, aoH=1.0))
    # wedge stones at the base
    for x in (-0.55, 0.55):
        bm = lib.rock(0.16, 1, 0.3, 2, seed=int(x * 10)); T(bm, M(pos=(x, 0.2, 0.0), scale=(1, 0.8, 0.7)))
        P.paint(P.add(bm, name="wedge", sharp=35), st)


def ob_iceblock():
    """low: ice block — rounded, bright facets, snow cap, icicles at the base"""
    icp = ice()
    b = bevel(lib.cube(), 0.09, 3)
    T(b, M(pos=(0, 0, 0.48), rot=(0.0, 0.04, 0), scale=(1.9, 1.2, 0.96)))
    for v in b.verts:
        if v.co.z > 0.9: v.co.x *= 0.94
    P.paint(P.add(b, name="block", sharp=50), icp)
    snow = lib.p_noise(hexc('#f4f9ff'), hexc('#d8e6f5'), scale=5, seed=3)
    sn = lib.blob(0.5, 2, 0.12, 1.6, seed=4); T(sn, M(pos=(0, 0, 0.98), scale=(1.9, 1.25, 0.22)))
    P.paint(P.add(sn, name="snow"), snow)
    for x, y, r, h in ((-0.7, -0.55, 0.06, 0.22), (-0.2, -0.62, 0.05, 0.16), (0.4, -0.6, 0.07, 0.26), (0.75, -0.45, 0.04, 0.14), (0.1, 0.62, 0.05, 0.18)):
        bm = lib.cone(0.0, r, h, 5); T(bm, M(pos=(x, y, 0.9 - h / 2 - 0.02)))
        P.paint(P.add(bm, name="icicle", sharp=40), icp)
    for x, y in ((-0.9, 0.4), (0.95, 0.3)):
        bm = lib.rock(0.22, 1, 0.2, 2, seed=int(x * 10)); T(bm, M(pos=(x, y, 0.0), scale=(1.2, 1, 0.5)))
        P.paint(P.add(bm, name="shard", sharp=30), icp)


def ob_iciclearch():
    """high: two ice columns joined by a frozen arch, icicles hanging (tips 2.27 m)"""
    icp = ice('#cbe9f7', '#f2fbff', '#6fb6dc')
    glow = hexc('#9fe3ff')
    for x in (-1.3, 1.3):
        col = lib.lathe([(0.3, 0.0), (0.27, 0.3), (0.25, 1.0), (0.22, 2.0), (0.2, 2.8), (0.26, 3.1)], 8)
        jitter(col, 0.02, 1.8, seed=int(x * 10) + 3)
        T(col, M(pos=(x, 0, 0), rot=(0, 0.03 * (1 if x > 0 else -1), 0)))
        P.paint(P.add(col, name="column", sharp=45), icp)
    # arch: half torus spanning the posts
    arch = lib.torus(1.3, 0.17, 16, 7)
    keep = [f for f in arch.faces if f.calc_center_median().z > -0.05]
    bmesh_delete_faces(arch, [f for f in arch.faces if f not in keep])
    T(arch, M(pos=(0, 0, 3.1), rot=(math.pi / 2, 0, 0)))
    P.paint(P.add(arch, name="arch", sharp=50), icp)
    for x in (-0.9, -0.45, 0.0, 0.45, 0.9):  # hanging icicles
        z = 3.1 - math.sqrt(max(0.0, 1.3 ** 2 - x ** 2)) * 0.0 - 0.17
        h = 0.5 + 0.15 * (1 - abs(x) / 0.9)
        bm = lib.cone(0.0, 0.1, h, 5); T(bm, M(pos=(x, 0.03 * (x > 0), z - h / 2), rot=(math.pi, 0, 0)))
        P.paint(P.add(bm, name="icicle", sharp=40), icp)
    core = lib.lathe([(0.0, 0.0), (0.08, 0.05), (0.0, 0.14)], 6); T(core, M(pos=(0, 0, 3.62)))
    P.paint(P.add(core, name="core"), lib.p_uniform(em(glow, 0.7)))


def bmesh_delete_faces(bm, faces):
    import bmesh
    bmesh.ops.delete(bm, geom=faces, context='FACES')


def ob_stonebeam():
    """high: two rough stone piers carrying a carved stone beam with snow on top"""
    sp = stone(hexc('#6f7d8f'), hexc('#3a4452'), scale=2.4, seed=53, aoA=0.4, aoH=3.1, top=0.25)
    teal = hexc('#2bb3a3')
    for x in (-1.3, 1.3):
        bm = bevel(lib.cube(), 0.05, 2); T(bm, M(pos=(x, 0, 1.1), rot=(0.02, 0.03 * (1 if x > 0 else -1), 0), scale=(0.6, 0.7, 2.2)))
        P.paint(P.add(bm, name="pier", sharp=45), sp)
    bm = bevel(lib.cube(), 0.05, 2); T(bm, M(pos=(0, 0, 2.66), scale=(3.2, 0.55, 0.9)))
    P.paint(P.add(bm, name="beam", sharp=45), sp)
    for x in (-0.9, 0.0, 0.9):  # carved girih squares on the −Y face
        st = lib.polygon(star_pts(x, 2.66, 0.17, 0.085), 0.03)
        T(st, M(pos=(0, -0.29, 0)))
        P.paint(P.add(st, name="inlay", sharp=30), lib.p_uniform(teal))
    snow = lib.p_noise(hexc('#f4f9ff'), hexc('#d8e6f5'), scale=5, seed=3)
    sn = lib.blob(0.5, 2, 0.1, 1.8, seed=4); T(sn, M(pos=(0, 0, 3.12), scale=(3.1, 0.6, 0.2)))
    P.paint(P.add(sn, name="snow"), snow)


def ob_icespire():
    """full: cluster of ice spires with a glowing core"""
    icp = ice('#bfe6f7', '#eefaff', '#5fa6d0')
    cr = crystal('#bfe9ff', '#3a8fc0', '#eefaff', 0.25)
    main = lib.lathe([(0.5, 0.0), (0.42, 0.6), (0.36, 1.6), (0.3, 2.5), (0.2, 3.0), (0.0, 3.45)], 6)
    P.paint(P.add(main, name="spire", sharp=25), cr, per_face=True)
    for x, y, h, r in ((-0.55, -0.15, 2.0, 0.26), (0.55, 0.1, 1.7, 0.24), (0.1, 0.5, 1.4, 0.2), (-0.3, 0.45, 1.1, 0.17)):
        s = lib.lathe([(r, 0.0), (r * 0.8, h * 0.75), (0.0, h)], 6)
        T(s, M(pos=(x, y, 0), rot=(0.1 * y, -0.1 * x, 0)))
        P.paint(P.add(s, name="spire2", sharp=25), cr, per_face=True)
    core = bmesh_oct(0.14, 0.5); T(core, M(pos=(0, 0, 3.35)))
    P.paint(P.add(core, name="core", sharp=20), lib.p_uniform(em(hexc('#9fe3ff'), 1.0)), per_face=True)
    snow = lib.p_noise(hexc('#f4f9ff'), hexc('#d8e6f5'), scale=5, seed=3)
    for x, y, r in ((0.0, -0.4, 0.4), (0.6, -0.2, 0.3), (-0.6, 0.2, 0.3)):
        bm = lib.blob(r, 1, 0.1, 2, seed=int(r * 10)); T(bm, M(pos=(x, y, 0.0), scale=(1.2, 1.0, 0.35)))
        P.paint(P.add(bm, name="snow"), snow)


MODELS = {
    'ob_log': ob_log, 'ob_thornbush': ob_thornbush, 'ob_brancharch': ob_brancharch, 'ob_greattree': ob_greattree,
    'ob_sandblock': ob_sandblock, 'ob_drywell': ob_drywell, 'ob_lintel': ob_lintel, 'ob_obelisk': ob_obelisk,
    'ob_tailcoil': ob_tailcoil, 'ob_tailcoil_b': ob_tailcoil_b, 'ob_wingsweep': ob_wingsweep, 'ob_fallencolumn': ob_fallencolumn, 'ob_rockspire': ob_rockspire,
    'ob_cauldron': ob_cauldron, 'ob_giantmushroom': ob_giantmushroom, 'ob_veilframe': ob_veilframe, 'ob_crystalobelisk': ob_crystalobelisk,
    'ob_fence': ob_fence, 'ob_cart': ob_cart, 'ob_spearrack': ob_spearrack, 'ob_bannergate': ob_bannergate, 'ob_warwall': ob_warwall, 'ob_icewall': ob_icewall, 'ob_chariot': ob_chariot,
    'ob_weaponrack': ob_weaponrack, 'ob_torchstand': ob_torchstand, 'ob_spearwall': ob_spearwall, 'ob_torchgate': ob_torchgate, 'ob_soldier': ob_soldier,
    'ob_millstone': ob_millstone, 'ob_iceblock': ob_iceblock, 'ob_iciclearch': ob_iciclearch, 'ob_stonebeam': ob_stonebeam, 'ob_icespire': ob_icespire,
}
RIGS = {'ob_bannergate': banner_rig, 'ob_soldier': soldier_rig}
if __name__ == "__main__":
    flt = (sys.argv[len(sys.argv) - sys.argv[::-1].index("--")] if "--" in sys.argv else "")  # the separator is the LAST '--'
    for name, fn in MODELS.items():
        if flt and not any(f in name for f in flt.split(',')): continue
        try:
            lib.begin(name); fn(); ob, st = lib.finish(lib.PROPS, name=name, rig=RIGS.get(name)); lib.report(st)
        except Exception as e:
            import traceback; traceback.print_exc(); print("FAILED", name)
