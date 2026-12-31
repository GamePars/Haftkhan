"""Rostam on Rakhsh — the hero model (hero.glb). Run via K.run(); see build() at the bottom.
Layout (metres, Blender Z-up, the horse faces +Y): withers 1.55, horse ≈ 2.6 long, rider head top ≈ 2.9 standing.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import common as K
import numpy as np
from mathutils import Vector

# ---------------------------------------------------------------- palette (sRGB hex)
COAT, COAT_LIGHT, COAT_DARK, BLACK = '#b5462a', '#d97a50', '#8a3218', '#1b1411'
HOOF, MUZZLE, BLAZE = '#2a2422', '#4a3a34', '#f4ece0'
LEATHER, LEATHER_D, GOLD = '#7a2a2a', '#3a1414', '#e8b84a'
STEEL, WOOD, SKIN, HAIR = '#cfd6de', '#6b3f22', '#d6a06c', '#241610'
LEO_BASE, LEO_SPOT, RED, BOOT = '#d6a250', '#2a180c', '#9c1f2c', '#2a1a12'
IVORY, TEAL, SADDLE_CLOTH = '#f1e4c3', '#1f8a7e', '#8e2b2b'

# key skeleton points
NECK_B, NECK_Q, NOSE = np.array([0, 0.46, 1.42]), np.array([0, 0.86, 1.94]), np.array([0, 1.33, 1.64])


def legs():
    front = [(0.46, 1.05, 0.125), (0.44, 0.90, 0.108), (0.43, 0.76, 0.092), (0.445, 0.62, 0.078), (0.462, 0.50, 0.073),
             (0.464, 0.43, 0.058), (0.458, 0.28, 0.052), (0.452, 0.17, 0.060), (0.455, 0.12, 0.053)]
    hind = [(-0.58, 1.02, 0.128), (-0.64, 0.88, 0.112), (-0.69, 0.72, 0.095), (-0.72, 0.56, 0.070), (-0.73, 0.47, 0.072),
            (-0.715, 0.40, 0.055), (-0.675, 0.27, 0.050), (-0.635, 0.17, 0.059), (-0.61, 0.12, 0.052)]
    return {'FL': (-0.165, front), 'FR': (0.165, front), 'BL': (-0.175, hind), 'BR': (0.175, hind)}


# neck loft control points (y, z, rx, r_up(crest), r_down(throat)) — the mane hangs from the crest derived from these
NECK = [(0, 0.40, 1.36, 0.18, 0.27, 0.22), (0, 0.44, 1.40, 0.17, 0.26, 0.21), (0, 0.56, 1.56, 0.145, 0.22, 0.17),
        (0, 0.68, 1.72, 0.12, 0.19, 0.145), (0, 0.79, 1.86, 0.10, 0.16, 0.12), (0, 0.86, 1.94, 0.095, 0.14, 0.11)]


BARREL = [(0.62, 1.20, 0.13, 0.24, 0.30), (0.50, 1.20, 0.175, 0.30, 0.34), (0.30, 1.17, 0.215, 0.33, 0.37), (0.00, 1.15, 0.235, 0.34, 0.37),
          (-0.30, 1.17, 0.235, 0.34, 0.35), (-0.55, 1.21, 0.225, 0.32, 0.30), (-0.75, 1.27, 0.195, 0.27, 0.24), (-0.88, 1.31, 0.14, 0.20, 0.18), (-0.96, 1.33, 0.07, 0.10, 0.09)]
BARREL_D = K._dense(BARREL, 4)
POWER = 2.4


def barrel_at(y):
    """(zc, rx, r_up, r_down) of the barrel loft at y."""
    D = BARREL_D
    for i in range(len(D) - 1):
        if D[i][0] >= y >= D[i + 1][0]:
            t = (D[i][0] - y) / (D[i][0] - D[i + 1][0])
            return [D[i][k] + (D[i + 1][k] - D[i][k]) * t for k in (1, 2, 3, 4)]
    return list(D[0][1:]) if y > D[0][0] else list(D[-1][1:])


def barrel_point(y, a, off=0.0):
    """point on (or `off` outside) the barrel surface at station y, angle a (deg: 90 = top, 0 = left, 180 = right)."""
    zc, rx, ru, rd = barrel_at(y)
    pe = 2.0 / POWER
    ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
    c1 = math.copysign(abs(ca) ** pe, ca)
    s1 = math.copysign(abs(sa) ** pe, sa)
    r = ru if s1 >= 0 else rd
    return Vector((-(rx + off) * c1, y, zc + (r + off) * s1))


def build_horse(mats):
    objs = []   # (object, bone-for-rigid or None, tag)
    # ---- barrel: one loft along the spine (asymmetric superellipse cross-sections)
    b = K.M()
    b.sweep([(0, y, z, rx, ru, rd) for (y, z, rx, ru, rd) in BARREL], sections=20, steps=3, power=POWER)
    b.ell((0, 0.60, 1.05), (0.15, 0.12, 0.16))                                  # pectoral
    for sx in (-1, 1):
        b.ell((sx * 0.14, 0.44, 1.20), (0.11, 0.19, 0.24))                       # shoulder
        b.ell((sx * 0.15, -0.62, 1.12), (0.11, 0.22, 0.25))                     # haunch
    # ---- neck
    b.sweep(NECK, sections=16, steps=3)
    # ---- head (asymmetric: face side, jaw side)
    b.sweep([(0, 0.84, 1.92, 0.11, 0.15, 0.12), (0, 0.87, 1.95, 0.118, 0.14, 0.12), (0, 1.00, 1.90, 0.132, 0.13, 0.19),
             (0, 1.15, 1.79, 0.106, 0.11, 0.17), (0, 1.28, 1.69, 0.084, 0.09, 0.115), (0, 1.38, 1.62, 0.072, 0.078, 0.09)], sections=16, steps=3)
    b.ell((0, 0.99, 1.78), (0.13, 0.17, 0.135))                                  # jowl
    for sx in (-1, 1):
        b.ell((sx * 0.085, 1.02, 1.80), (0.06, 0.13, 0.105))                     # cheek
    body = b.obj('body', mats['vc'])
    K.sculpt(body, 0.03, smooth_iters=10, target=4400)
    objs.append((body, None, 'body'))

    # ---- legs (lofts) + hooves
    L = legs()
    for k, (x, st) in L.items():
        m = K.M()
        m.sweep([(x, y, z, r, r) for (y, z, r) in st], sections=12, steps=2, cap1=False)
        objs.append((m.obj('leg_' + k, mats['vc']), None, 'leg'))
        h = K.M()
        h.lathe([(0.082, 0.0), (0.087, 0.016), (0.07, 0.10), (0.06, 0.118)], seg=16, c=(x, st[-1][0] + 0.01, 0.0), scale=(1.0, 1.22, 1.0))
        objs.append((h.obj('hoof_' + k, mats['vc'], sharp_angle=50), 'leg_%s_lower' % k, 'hoof'))

    # ---- head details: eyes, brows, ears
    for sx, nm in ((-1, 'L'), (1, 'R')):
        m = K.M()
        m.ball((sx * 0.104, 1.085, 1.925), 0.036, seg=16, ring=10)
        m.ball((sx * 0.112, 1.102, 1.941), 0.012, seg=8, ring=6)   # catch-light
        objs.append((m.obj('eye_' + nm, mats['vc']), 'head', 'eye'))
        m = K.M()
        m.sweep([(sx * 0.077, 1.035, 1.985, 0.026, 0.013), (sx * 0.116, 1.08, 1.978, 0.022, 0.012), (sx * 0.14, 1.125, 1.955, 0.009, 0.005)], sections=8, steps=2)
        objs.append((m.obj('brow_' + nm, mats['vc']), 'head', 'hair'))
        m = K.M()
        m.sweep([(sx * 0.074, 0.845, 2.06, 0.06, 0.035), (sx * 0.092, 0.865, 2.17, 0.05, 0.028), (sx * 0.108, 0.88, 2.28, 0.011, 0.006)], sections=8, steps=2)
        objs.append((m.obj('ear_' + nm, mats['vc']), 'ear_' + nm, 'ear'))

    # ---- tail: dock + fluted plume
    m = K.M()
    m.sweep([(0, -0.84, 1.49, 0.045, 0.05), (0, -0.98, 1.32, 0.05, 0.055), (0, -1.06, 1.14, 0.055, 0.06), (0, -1.10, 0.98, 0.06, 0.065)], sections=10, steps=2)
    objs.append((m.obj('tail_dock', mats['vc']), None, 'tailhair'))
    m = K.M()
    m.sweep([(0, -1.10, 1.02, 0.075, 0.07), (0, -1.19, 0.84, 0.135, 0.12), (0, -1.26, 0.62, 0.13, 0.115), (0, -1.30, 0.44, 0.075, 0.07), (0, -1.31, 0.30, 0.012, 0.01)],
            sections=18, steps=2, shape=lambda a, t: 1.0 + 0.17 * math.sin(9 * a + 3 * t) * (0.25 + 0.75 * t))
    objs.append((m.obj('tail_plume', mats['vc']), None, 'tailhair'))

    # ---- mane: two fluted curtains from the crest down the back of the neck, spreading on the sides, wavy hem
    dense = K._dense([(y, z, rx, ru) for (_, y, z, rx, ru, rd) in NECK], 4)
    n = len(dense)
    for sx, nm in ((-1, 'L'), (1, 'R')):
        grid = []
        for i in range(n):
            u = i / (n - 1)
            p0 = Vector((0,) + dense[max(i - 1, 0)][:2]); p1 = Vector((0,) + dense[min(i + 1, n - 1)][:2])
            T = (p1 - p0).normalized()
            U = Vector((0, -T.z, T.y))                      # crest direction (back-up)
            c = Vector((0, dense[i][0], dense[i][1])) + U * dense[i][3]
            w, ru = dense[i][2], dense[i][3]
            teeth = 0.55 * (0.5 + 0.5 * math.sin(2 * math.pi * 5.5 * u - 1.2)) + 0.3 * (0.5 + 0.5 * math.sin(2 * math.pi * 11.3 * u + 1.1)) + 0.15 * (K.vnoise(np.array([[u * 40, 3.0, 1.0]]), 1, 5)[0] * 0.5 + 0.5)
            Ln = (0.10 + 0.30 * math.sin(math.pi * u ** 0.8) ** 0.6) * (0.84 + 0.24 * teeth)
            row = []
            for j in range(8):
                v = j / 7
                dz = 0.07 + Ln * v
                hw = w * math.sqrt(max(0.0, 1 - (1 - min(dz, ru * 1.6) / ru) ** 2))
                flute = 0.034 * (0.3 + 0.7 * v) * math.sin(2 * math.pi * 5.5 * u - 1.2 + 1.2 * v)
                lat = max(0.9 * hw + 0.012, (0.9 * w + 0.05) * v ** 0.7) + flute
                hang = (U * -(1 - 0.25 * v) + Vector((0, 0, -0.25 * v))).normalized()
                row.append(c + hang * dz + Vector((sx * lat, 0, 0)))
            grid.append(row)
        m = K.M()
        m.curtain(grid, thickness=0.025)
        objs.append((m.obj('mane_' + nm, mats['vc']), None, 'mane'))
    m = K.M()
    m.sweep([(0, 0.89, 2.055, 0.055, 0.032), (0, 0.96, 2.04, 0.06, 0.032), (0, 1.03, 1.975, 0.013, 0.006)], sections=8, steps=2)
    objs.append((m.obj('forelock', mats['vc']), 'head', 'mane'))
    return objs


# ---------------------------------------------------------------- rider (seated), saddle, gear
R = dict(pelvis=1.66, waist=1.84, chest=2.16, shoulder_z=2.30, neck=2.40, head=(0, -0.03, 2.59),
         elbow=(0.255, -0.03, 2.04), wrist=(0.265, 0.0, 1.80), hand=(0.265, 0.02, 1.74), knee=(0.245, 0.27, 1.44), ankle=(0.24, 0.20, 1.05), toe_y=0.44)
SASH_P = [(0.05, -0.20, 1.84), (0.10, -0.50, 1.77), (0.08, -0.85, 1.66), (0.0, -1.15, 1.56)]
SASH2_P = [(-0.05, -0.20, 1.84), (-0.09, -0.42, 1.78), (-0.07, -0.62, 1.70)]


def leopard(P, freq=4.0, seed=11, base=None, spot=None, core=None):
    """Rostam's leopard-skin: bold dark rosettes (thick rings) with a light core on a golden base — bold enough for ~3 cm vertices."""
    col = np.repeat(np.array([K.hexn(base or LEO_BASE)]), len(P), axis=0)
    n = K.vnoise(P, 9, seed) * 0.5 + 0.5
    col = K.mix(col, K.hexn('#e8bc6a'), n * 0.45)
    f1 = K.worley(P, freq, seed, 0.85)
    ring = (1 - K.hstep(0.40, 0.47, f1)) * K.hstep(0.17, 0.23, f1)
    cmask = 1 - K.hstep(0.14, 0.20, f1)
    col = K.mix(col, K.hexn(spot or LEO_SPOT), ring)
    col = K.mix(col, K.hexn(core or '#efc47a'), cmask * (1 - 0.5 * K.hstep(0.35, 0.6, K.cellid(P, freq, seed + 3))))
    return col


def build_rider(mats):
    objs = []   # (object, bone or None, tag)
    hc = R['hand']; hx, hy, hz = R['head']
    m = K.M()
    m.ell((0, -0.10, R['pelvis']), (0.18, 0.15, 0.10))                                  # pelvis
    for sx in (-1, 1):
        kx, ky, kz = R['knee']; ax, ay, az = R['ankle']
        m.sweep([(sx * 0.10, -0.08, R['pelvis'] - 0.02, 0.10, 0.10), (sx * 0.22, 0.10, 1.56, 0.092, 0.092), (sx * kx, ky, kz, 0.078, 0.078),
                 (sx * 0.245, 0.24, 1.28, 0.066, 0.066), (sx * ax, ay, az + 0.02, 0.056, 0.056)], sections=12, steps=2, cap1=False)   # thigh + shin
        m.sweep([(sx * ax, ay - 0.06, az + 0.02, 0.062, 0.06), (sx * ax, ay + 0.06, az - 0.02, 0.06, 0.066), (sx * ax, R['toe_y'] - 0.07, az - 0.045, 0.05, 0.045),
                 (sx * ax, R['toe_y'], az - 0.05, 0.015, 0.012)], sections=10, steps=2)                                    # boot / foot
    m.sweep([(0, -0.08, R['waist'] - 0.06, 0.15, 0.11, 0.11), (0, -0.08, R['waist'] + 0.06, 0.155, 0.115, 0.105), (0, -0.08, 1.98, 0.17, 0.13, 0.11),
             (0, -0.07, R['chest'], 0.205, 0.135, 0.115), (0, -0.07, R['shoulder_z'], 0.19, 0.095, 0.10)], sections=18, steps=2, power=2.3)   # torso (V taper)
    for sx in (-1, 1):
        m.ell((sx * 0.085, 0.03, R['chest'] + 0.01), (0.095, 0.06, 0.075))                # pec
        m.ell((sx * 0.09, -0.17, R['chest'] - 0.01), (0.09, 0.05, 0.09))                  # back
        m.ell((sx * 0.21, -0.07, R['shoulder_z'] - 0.03), (0.078, 0.08, 0.08))             # deltoid
    m.sweep([(0, -0.07, R['shoulder_z'] - 0.03, 0.085, 0.08), (0, -0.065, R['neck'], 0.072, 0.068), (0, -0.06, R['neck'] + 0.05, 0.07, 0.066)], sections=12, steps=2, cap1=False)   # neck
    HS = 1.18                                                                                   # stylized: big head
    hv = []
    hv += m.ell((hx, hy, hz), (0.112, 0.12, 0.12), seg=16, ring=12)                        # skull
    hv += m.ell((hx, hy + 0.065, hz - 0.045), (0.088, 0.075, 0.09))                       # face
    hv += m.ell((hx, hy + 0.07, hz - 0.115), (0.065, 0.055, 0.045))                       # chin
    hv += [v for ring in m.sweep([(hx, hy + 0.10, hz + 0.03, 0.02, 0.015), (hx, hy + 0.13, hz - 0.02, 0.024, 0.022), (hx, hy + 0.145, hz - 0.045, 0.026, 0.02)], sections=8, steps=2) for v in ring]   # nose
    for sx in (-1, 1):
        hv += m.ell((hx + sx * 0.07, hy + 0.045, hz - 0.045), (0.045, 0.045, 0.042))        # cheek
        hv += m.ell((hx + sx * 0.113, hy - 0.005, hz), (0.02, 0.018, 0.038))              # ear
    hc0 = Vector((hx, hy, hz))
    import bmesh
    bmesh.ops.transform(m.bm, matrix=K.Matrix.Translation(hc0) @ K.Matrix.Scale(HS, 4) @ K.Matrix.Translation(-hc0), verts=list(set(v for v in hv)))
    for sx in (-1, 1):
        m.sweep([(sx * 0.19, -0.07, R['shoulder_z'] - 0.03, 0.08, 0.08), (sx * 0.235, -0.05, 2.12, 0.068, 0.068), (sx * R['elbow'][0], R['elbow'][1], R['elbow'][2], 0.058, 0.058),
                 (sx * 0.26, -0.01, 1.92, 0.056, 0.056), (sx * R['wrist'][0], R['wrist'][1], R['wrist'][2], 0.044, 0.044)], sections=10, steps=2, cap1=False)   # arm
        m.ell((sx * hc[0], hc[1], hc[2]), (0.04, 0.05, 0.058))                            # fist
        m.ell((sx * (hc[0] - 0.03), hc[1] + 0.045, hc[2] + 0.03), (0.02, 0.028, 0.03))     # thumb
        m.sweep([(sx * (hc[0] + 0.02), hc[1] + 0.045, hc[2] + 0.035, 0.018, 0.012), (sx * (hc[0] + 0.02), hc[1] + 0.06, hc[2] - 0.02, 0.016, 0.012)], sections=6, steps=1)   # fingers
    rider = m.obj('rider', mats['vc'])
    K.sculpt(rider, 0.02, smooth_iters=8, target=4600)
    objs.append((rider, None, 'rider'))

    # ---- face: eyes, brows, moustache, beard
    for sx, nm in ((-1, 'L'), (1, 'R')):
        m = K.M()
        m.ball((hx + sx * 0.054, hy + 0.112, hz + 0.0), 0.028, seg=14, ring=8)
        m.ball((hx + sx * 0.063, hy + 0.136, hz + 0.009), 0.009, seg=8, ring=6)
        objs.append((m.obj('reye_' + nm, mats['vc']), 'rider_head', 'reye'))
        m = K.M()
        m.sweep([(hx + sx * 0.014, hy + 0.118, hz + 0.038, 0.016, 0.010), (hx + sx * 0.054, hy + 0.127, hz + 0.05, 0.016, 0.010), (hx + sx * 0.104, hy + 0.10, hz + 0.038, 0.007, 0.004)], sections=7, steps=2)
        objs.append((m.obj('rbrow_' + nm, mats['vc']), 'rider_head', 'hair'))
    for sx, nm in ((-1, 'L'), (1, 'R')):
        m = K.M()
        m.sweep([(hx + sx * 0.012, hy + 0.151, hz - 0.057, 0.021, 0.019), (hx + sx * 0.059, hy + 0.159, hz - 0.061, 0.019, 0.017), (hx + sx * 0.106, hy + 0.136, hz - 0.035, 0.014, 0.011), (hx + sx * 0.13, hy + 0.112, hz - 0.006, 0.006, 0.004)], sections=7, steps=2)
        objs.append((m.obj('moustache_' + nm, mats['vc']), 'rider_head', 'hair'))
    m = K.M()
    m.ell((hx, hy + 0.065, hz - 0.153), (0.082, 0.066, 0.052))
    m.sweep([(hx, hy + 0.094, hz - 0.142, 0.053, 0.047), (hx, hy + 0.112, hz - 0.20, 0.04, 0.035), (hx, hy + 0.106, hz - 0.254, 0.007, 0.006)], sections=8, steps=2)   # goatee
    for sx in (-1, 1):
        m.ell((hx + sx * 0.108, hy + 0.0, hz - 0.083), (0.034, 0.05, 0.062))
        m.ell((hx + sx * 0.088, hy + 0.053, hz - 0.124), (0.04, 0.04, 0.04))
    objs.append((m.obj('beard', mats['vc']), 'rider_head', 'hair'))
    m = K.M()
    m.ell((hx, hy - 0.089, hz - 0.024), (0.118, 0.065, 0.106))
    m.sweep([(hx, hy - 0.124, hz - 0.024, 0.08, 0.035), (hx, hy - 0.136, hz - 0.118, 0.07, 0.03), (hx, hy - 0.112, hz - 0.20, 0.022, 0.013)], sections=8, steps=2)
    objs.append((m.obj('rhair', mats['vc']), 'rider_head', 'hair'))

    # ---- helmet: leopard cap with gold brow band, cat nose/muzzle, tiger ears, red tuft
    m = K.M()
    m.lathe([(0.0, 0.165), (0.065, 0.155), (0.108, 0.127), (0.134, 0.085), (0.146, 0.038), (0.15, 0.0), (0.141, -0.005)], seg=20, c=(hx, hy, hz + 0.018), scale=(1.0, 1.1, 1.0))
    objs.append((m.obj('helm', mats['vc']), 'rider_head', 'leopard'))
    for sx, nm in ((-1, 'L'), (1, 'R')):
        m = K.M()
        m.sweep([(hx + sx * 0.094, hy - 0.035, hz + 0.13, 0.053, 0.029), (hx + sx * 0.118, hy - 0.024, hz + 0.218, 0.045, 0.024), (hx + sx * 0.136, hy - 0.012, hz + 0.27, 0.009, 0.005)], sections=8, steps=2)
        objs.append((m.obj('helmear_' + nm, mats['vc']), 'rider_head', 'leopard'))
    m = K.M()
    m.lathe([(0.154, -0.019), (0.158, 0.0), (0.154, 0.026), (0.144, 0.031), (0.144, -0.024)], seg=20, c=(hx, hy, hz + 0.02), scale=(1.0, 1.1, 1.0))
    objs.append((m.obj('helmrim', mats['metal']), 'rider_head', 'gold'))
    m = K.M()   # white muzzle patch + gold cat nose on the brow of the helmet
    m.ell((hx, hy + 0.136, hz + 0.041), (0.071, 0.03, 0.041))
    for sx in (-1, 1):
        m.ell((hx + sx * 0.033, hy + 0.163, hz + 0.059), (0.024, 0.014, 0.019))
    objs.append((m.obj('helmmuzzle', mats['vc']), 'rider_head', 'ivory'))
    m = K.M()
    m.ell((hx, hy + 0.168, hz + 0.073), (0.02, 0.012, 0.013))
    objs.append((m.obj('helmnose', mats['metal']), 'rider_head', 'gold'))
    m = K.M()
    m.sweep([(hx, hy - 0.047, hz + 0.142, 0.035, 0.024), (hx, hy - 0.07, hz + 0.20, 0.033, 0.021), (hx, hy - 0.118, hz + 0.236, 0.007, 0.004)], sections=8, steps=2)
    objs.append((m.obj('helmtuft', mats['vc']), 'rider_head', 'tuft'))

    # ---- bracers (gold), waist sash (red) + belt (gold + buckle)
    for sx, nm in ((-1, 'L'), (1, 'R')):
        m = K.M()
        m.lathe([(0.066, -0.09), (0.068, 0.0), (0.062, 0.09), (0.052, 0.094), (0.05, -0.094)], seg=14, c=(sx * 0.258, -0.035, 1.92))
        objs.append((m.obj('bracer_' + nm, mats['metal']), 'arm_%s_fore' % nm, 'gold'))
    m = K.M()
    m.lathe([(0.17, -0.045), (0.178, 0.0), (0.17, 0.045), (0.15, 0.05), (0.15, -0.05)], seg=20, c=(0, -0.08, R['waist'] - 0.03), scale=(1.0, 0.75, 1.0))
    objs.append((m.obj('sashbelt', mats['vc']), 'hips', 'sash'))
    m = K.M()
    m.lathe([(0.172, -0.012), (0.182, 0.0), (0.172, 0.012), (0.15, 0.012), (0.15, -0.012)], seg=20, c=(0, -0.08, R['waist'] + 0.0), scale=(1.0, 0.75, 1.0))
    objs.append((m.obj('belt', mats['metal']), 'hips', 'gold'))
    m = K.M()
    m.ell((0, 0.025, R['waist']), (0.05, 0.012, 0.04))
    objs.append((m.obj('buckle', mats['metal']), 'hips', 'gold'))
    # ---- bow + quiver on the back
    m = K.M()
    m.sweep([(-0.20, -0.20, 2.0, 0.024, 0.015), (-0.12, -0.265, 2.2, 0.021, 0.013), (0.0, -0.28, 2.4, 0.021, 0.013), (0.12, -0.265, 2.58, 0.021, 0.013), (0.20, -0.20, 2.76, 0.024, 0.015),
             (0.235, -0.17, 2.82, 0.008, 0.006)], sections=8, steps=3)
    m.sweep([(-0.20, -0.20, 2.0, 0.004, 0.004), (0.235, -0.17, 2.82, 0.004, 0.004)], sections=5, steps=1)
    objs.append((m.obj('bow', mats['vc']), 'torso', 'wood'))
    m = K.M()
    m.sweep([(-0.17, -0.25, 2.06, 0.045, 0.045), (-0.10, -0.24, 2.34, 0.045, 0.045)], sections=12, steps=2)
    objs.append((m.obj('quiver', mats['vc']), 'torso', 'quiver'))
    for i in range(4):
        m = K.M()
        dx, dy = (i - 1.5) * 0.02, ((i % 2) - 0.5) * 0.03
        top = 2.54 - abs(i - 1.5) * 0.03
        m.cyl((-0.095 + dx, -0.24 + dy, 2.28), (-0.07 + dx, -0.235 + dy, top), 0.006, 0.006, seg=5)
        m.ell((-0.07 + dx, -0.235 + dy, top), (0.016, 0.012, 0.05))
        objs.append((m.obj('arrow%d' % i, mats['vc']), 'torso', 'arrow'))
    # ---- sash ribbons flowing behind (curtains along the sash bones)
    for path, w0, w1, nm in ((K._dense(SASH_P, 4), 0.10, 0.06, 'sash'), (K._dense(SASH2_P, 4), 0.08, 0.05, 'sash2')):
        m = K.M()
        grid = []
        for i, p in enumerate(path):
            u = i / (len(path) - 1)
            row = []
            wav = 0.05 * u * math.sin(u * 7.0)
            wid = w0 + (w1 - w0) * u
            for j in range(5):
                v = (j / 4 - 0.5) * 2
                row.append(Vector((p[0] + wav + 0.015 * math.sin(u * 11 + v * 1.5), p[1] + 0.03 * v * v * u, p[2] + v * wid * 0.5)))
            grid.append(row)
        m.curtain(grid, thickness=0.01)
        objs.append((m.obj(nm, mats['vc']), None, nm))
    # ---- گرز گاوسر: ox-headed mace held in the right hand (handle up from the fist)
    m = K.M()
    m.cyl((hc[0], hc[1], hc[2] - 0.07), (hc[0], hc[1], 2.22), 0.021, 0.019, seg=10)
    objs.append((m.obj('mace_handle', mats['vc']), 'mace', 'wood'))
    m = K.M()
    m.lathe([(0.0, -0.07), (0.027, -0.064), (0.029, -0.045), (0.0, -0.035)], seg=10, c=(hc[0], hc[1], hc[2]))
    objs.append((m.obj('mace_pommel', mats['metal']), 'mace', 'gold'))
    top = 2.22
    m = K.M()
    m.ell((hc[0], hc[1] + 0.02, top + 0.08), (0.078, 0.088, 0.082))
    m.sweep([(hc[0], hc[1] + 0.07, top + 0.05, 0.062, 0.057), (hc[0], hc[1] + 0.16, top + 0.07, 0.054, 0.046), (hc[0], hc[1] + 0.20, top + 0.075, 0.03, 0.02)], sections=10, steps=2)
    for sx in (-1, 1):
        m.sweep([(hc[0] + sx * 0.05, hc[1], top + 0.12, 0.03, 0.03), (hc[0] + sx * 0.10, hc[1] - 0.03, top + 0.17, 0.024, 0.024), (hc[0] + sx * 0.13, hc[1] - 0.03, top + 0.235, 0.014, 0.014), (hc[0] + sx * 0.14, hc[1] - 0.02, top + 0.28, 0.005, 0.005)], sections=8, steps=2)
        m.ell((hc[0] + sx * 0.075, hc[1] + 0.0, top + 0.13), (0.025, 0.015, 0.035))
    objs.append((m.obj('mace_head', mats['metal']), 'mace', 'steel'))
    return objs


def build_saddle(mats):
    objs = []
    # ---- blanket: draped over the barrel (curtain on the inflated barrel surface), girih painted
    m = K.M()
    rows = []
    for i in range(13):
        y = 0.26 - i * 0.058
        span = 76 - abs(i - 6) * 4.5
        rows.append([barrel_point(y, 90 - span + 2 * span * j / 10, 0.014) for j in range(11)])
    m.curtain(rows, thickness=0.012)
    objs.append((m.obj('blanket', mats['vc']), 'body', 'blanket'))
    # ---- saddle: seat loft (pommel + cantle raised), side skirts with gold trim, girth, stirrup straps
    m = K.M()
    m.sweep([(0, 0.24, 1.60, 0.09, 0.10, 0.02), (0, 0.16, 1.575, 0.15, 0.05, 0.02), (0, 0.02, 1.56, 0.165, 0.03, 0.015), (0, -0.14, 1.57, 0.16, 0.035, 0.015), (0, -0.27, 1.60, 0.14, 0.085, 0.02), (0, -0.33, 1.63, 0.09, 0.065, 0.01)],
            sections=16, steps=2, power=2.6)
    objs.append((m.obj('saddle', mats['vc']), 'body', 'leather'))
    m = K.M()   # gold piping along the pommel and cantle rims
    for y, zc, rx, ru in ((0.20, 1.59, 0.12, 0.085), (-0.29, 1.615, 0.12, 0.08)):
        m.sweep([(-rx, y, zc, 0.012, 0.008), (0, y + 0.02, zc + ru, 0.014, 0.009), (rx, y, zc, 0.012, 0.008)], sections=6, steps=4)
    objs.append((m.obj('saddletrim', mats['metal']), 'body', 'gold'))
    for sx, nm in ((-1, 'L'), (1, 'R')):
        m = K.M()
        rows = []
        for i in range(7):
            y = 0.14 - i * 0.062
            row = []
            for j in range(5):
                z = 1.58 - j * 0.065
                p = barrel_point(y, 100 if sx < 0 else 80, 0.03)
                # march down the side: angle from the top toward the horizontal
                a = (90 - sx * (18 + j * 13))
                p = barrel_point(y, a, 0.032)
                row.append(p)
            rows.append(row)
        m.curtain(rows, thickness=0.012)
        objs.append((m.obj('skirt_' + nm, mats['vc']), 'body', 'skirt'))
    m = K.M()
    pts = [barrel_point(0.12, a, 0.018) for a in (30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360, 390)]
    m.sweep([(p.x, p.y, p.z, 0.02, 0.012) for p in pts], sections=8, steps=2, cap0=False, cap1=False)
    for sx in (-1, 1):
        m.sweep([(sx * 0.22, 0.08, 1.56, 0.014, 0.008), (sx * 0.245, 0.17, 1.30, 0.013, 0.008), (sx * 0.245, 0.19, 1.03, 0.012, 0.008)], sections=6, steps=2)
    objs.append((m.obj('straps', mats['vc']), 'body', 'strap'))
    for sx, nm in ((-1, 'L'), (1, 'R')):
        m = K.M()
        m.lathe([(0.05 + 0.011 * math.cos(t * math.pi / 4), 0.011 * math.sin(t * math.pi / 4)) for t in range(9)], seg=14, c=(0, 0, 0), rot=(0, math.pi / 2, 0))
        ob = m.obj('stirrup_' + nm, mats['metal'])
        ob.location = (sx * 0.245, 0.19, 0.98)
        bpy.context.view_layer.update()
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        objs.append((ob, 'body', 'gold'))
    # ---- bridle: noseband, cheek straps, browband, bit rings (reins are drawn dynamically in the game)
    m = K.M()
    nb = [Vector((0.078 * math.cos(t * math.pi / 6), 1.255 + 0.02 * math.sin(t * math.pi / 6) * 0.0, 1.70 + 0.085 * math.sin(t * math.pi / 6))) for t in range(13)]
    m.sweep([(p.x, p.y, p.z, 0.012, 0.007) for p in nb], sections=6, steps=2, cap0=False, cap1=False)        # noseband
    for sx in (-1, 1):
        m.sweep([(sx * 0.082, 1.25, 1.66, 0.011, 0.007), (sx * 0.105, 1.08, 1.86, 0.011, 0.007), (sx * 0.098, 0.92, 1.99, 0.011, 0.007), (sx * 0.05, 0.865, 2.04, 0.011, 0.007)], sections=6, steps=3)   # cheek strap
    m.sweep([(-0.098, 0.96, 2.0, 0.012, 0.007), (0, 0.985, 2.03, 0.012, 0.007), (0.098, 0.96, 2.0, 0.012, 0.007)], sections=6, steps=4)   # browband
    objs.append((m.obj('bridle', mats['vc']), 'head', 'strap'))
    m = K.M()
    for sx in (-1, 1):
        m.lathe([(0.022 + 0.007 * math.cos(t * math.pi / 4), 0.007 * math.sin(t * math.pi / 4)) for t in range(9)], seg=10, c=(sx * 0.088, 1.27, 1.625), rot=(0, math.pi / 2, 0))
    objs.append((m.obj('bitrings', mats['metal']), 'head', 'gold'))
    return objs


def horse_bones():
    B = [('root', (0, 0, 0), (0, 0.3, 0), None), ('body', (0, -0.05, 1.15), (0, 0.6, 1.15), 'root'),
         ('neck', (0, 0.46, 1.42), (0, 0.86, 1.94), 'body'), ('head', (0, 0.86, 1.94), (0, 1.33, 1.64), 'neck'),
         ('ear_L', (-0.07, 0.85, 2.03), (-0.09, 0.875, 2.20), 'head'), ('ear_R', (0.07, 0.85, 2.03), (0.09, 0.875, 2.20), 'head'),
         ('tail_1', (0, -0.86, 1.46), (0, -1.02, 1.22), 'body'), ('tail_2', (0, -1.02, 1.22), (0, -1.08, 0.96), 'tail_1'), ('tail_3', (0, -1.08, 0.96), (0, -1.10, 0.62), 'tail_2')]
    for k, (x, st) in legs().items():
        knee = (x, st[4][0], st[4][1])
        top = (x, st[0][0], st[0][1])
        B.append(('leg_%s_upper' % k, top, knee, 'body'))
        B.append(('leg_%s_lower' % k, knee, (x, st[-1][0], 0.0), 'leg_%s_upper' % k))
    return B


def weights_horse(rigged):
    for (ob, bone, tag) in rigged:
        n = ob.name
        if bone:
            K.rigid(ob, bone)
        elif n == 'body':
            def w(P):
                d = NOSE - NECK_Q
                h = ((P - NECK_Q) @ d) / (d @ d)
                d2 = NECK_Q - NECK_B
                s = ((P - NECK_B) @ d2) / (d2 @ d2)
                wh = K.hstep(0.02, 0.22, h)
                wn = K.hstep(-0.12, 0.25, s) * (1 - wh)
                return {'body': 1 - wn - wh, 'neck': wn, 'head': wh}
            K.weight(ob, w)
        elif n.startswith('leg_'):
            k = n[4:]
            def w(P, k=k):
                z = P[:, 2]
                wl = K.hstep(0.58, 0.40, z)
                wu = (1 - wl) * (1 - K.hstep(0.70, 1.0, z))
                return {'leg_%s_upper' % k: wu, 'leg_%s_lower' % k: wl, 'body': 1 - wu - wl}
            K.weight(ob, w)
        elif tag == 'tailhair':
            def w(P):
                z = P[:, 2]
                return {'tail_1': 1 - K.hstep(1.12, 1.30, z), 'tail_2': K.hstep(1.12, 1.30, z) * K.hstep(0.84, 1.00, z), 'tail_3': 1 - K.hstep(0.84, 1.00, z)}
            K.weight(ob, w)
        elif tag == 'mane':
            def w(P):
                y, z = P[:, 1], P[:, 2]
                at = K.hstep(0.80, 0.88, y) * K.hstep(1.90, 1.98, z)   # the forelock (attached at the poll) → head
                return {'neck': 1 - at, 'head': at}
            K.weight(ob, w)


def paint_horse(rigged):
    def body(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        col = np.repeat(np.array([K.hexn(COAT)]), len(P), axis=0)
        dap = K.rosettes(P, 4.2, 0.46, soft=0.2, seed=3, stretch=(1.6, 1.1, 1.0))
        col = K.mix(col, K.hexn(COAT_LIGHT), dap * 0.95)
        col = K.mix(col, K.hexn(COAT_LIGHT), K.hstep(0.1, 0.4, K.vnoise(P, 1.1, 7)) * 0.5)
        col = K.mix(col, K.hexn(COAT_DARK), (K.vnoise(P, 1.3, 9) * 0.5 + 0.5) * 0.35)
        muz = K.hstep(1.19, 1.29, y) * K.hstep(1.50, 1.60, z)
        blaze = (1 - K.hstep(0.012, 0.035, np.abs(x + K.vnoise(P, 14, 2) * 0.012))) * K.hstep(0.95, 1.05, y) * (1 - muz)
        col = K.mix(col, K.hexn(MUZZLE), muz)
        col = K.mix(col, K.hexn(BLAZE), blaze)
        nostr = (1 - K.hstep(0.018, 0.03, np.sqrt((np.abs(x) - 0.048) ** 2 + (y - 1.395) ** 2 + (z - 1.645) ** 2))) * (np.abs(x) < 0.1)
        mouth = (y > 1.25) * (np.abs(z - 1.575) < 0.006) * (np.abs(x) < 0.065)
        return K.mix(col, K.hexn('#1a0e0c'), np.maximum(nostr, mouth))

    def leg(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        cut = np.where(y > -0.05, 0.47, 0.52) + K.vnoise(P, 9, 4) * 0.03
        return K.mix(np.repeat(np.array([K.hexn(COAT)]), len(P), axis=0), K.hexn(BLACK), K.hstep(cut + 0.02, cut - 0.02, z))

    def eye(P):
        sx = -1 if ob.name.endswith('L') else 1
        return K.mix(K.hexn('#120c0a'), K.hexn('#ffffff'), 1 - K.hstep(0.009, 0.012, np.linalg.norm(P - np.array([sx * 0.112, 1.102, 1.941]), axis=1)))

    def tail(P):
        n = K.vnoise(P * np.array([[2.0, 2.0, 9.0]]), 1, 8) * 0.5 + 0.5
        return K.mix(K.hexn('#14100e'), K.hexn('#3a1c14'), K.hstep(0.6, 0.95, n) * 0.5)

    def mane(P):
        return K.mix(K.hexn('#17110f'), K.hexn('#3a2419'), K.hstep(0.55, 0.95, K.vnoise(P * np.array([[2.0, 9.0, 2.0]]), 1, 5) * 0.5 + 0.5) * 0.5)

    def ear(P):
        sx = -1 if ob.name.endswith('L') else 1
        inner = (np.abs(P[:, 0] - sx * 0.078) < 0.025) * (P[:, 1] < 0.855)
        return K.mix(K.hexn(COAT), K.hexn('#3a2020'), inner * 0.8)

    for (ob, bone, tag) in rigged:
        n = ob.name
        if n == 'body':
            K.paint(ob, body)
        elif n.startswith('leg_'):
            K.paint(ob, leg)
        elif n.startswith('hoof'):
            K.paint(ob, lambda P: K.hexn(HOOF))
        elif n.startswith('eye_'):
            K.paint(ob, eye)
        elif n.startswith('ear'):
            K.paint(ob, ear)
        elif tag == 'tailhair':
            K.paint(ob, tail)
        else:
            K.paint(ob, mane)


def rider_bones():
    hc = R['hand']
    B = [('hips', (0, -0.10, R['pelvis']), (0, -0.08, R['waist']), 'body'),
         ('torso', (0, -0.08, R['waist']), (0, -0.07, R['shoulder_z']), 'hips'),
         ('rider_head', (0, -0.06, R['neck']), (0, -0.05, R['head'][2] + 0.10), 'torso')]
    for sx, nm in ((-1, 'L'), (1, 'R')):
        B += [('arm_%s_upper' % nm, (sx * 0.21, -0.07, R['shoulder_z'] - 0.03), (sx * R['elbow'][0], R['elbow'][1], R['elbow'][2]), 'torso'),
              ('arm_%s_fore' % nm, (sx * R['elbow'][0], R['elbow'][1], R['elbow'][2]), (sx * R['wrist'][0], R['wrist'][1], R['wrist'][2]), 'arm_%s_upper' % nm)]
    B += [('hand_R', (hc[0], hc[1], hc[2] + 0.06), (hc[0], hc[1], hc[2]), 'arm_R_fore'),
          ('mace', (hc[0], hc[1], hc[2]), (hc[0], hc[1], hc[2] + 0.3), 'hand_R')]
    for i, p in enumerate(SASH_P[:-1]):
        B.append(('sash_%d' % (i + 1), p, SASH_P[i + 1], 'hips' if i == 0 else 'sash_%d' % i))
    return B


def masks_rider(P):
    """soft masks of the seated rider by position: head, arm, hand, boot..."""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    head = K.hstep(2.42, 2.50, z)
    arm = K.hstep(0.165, 0.21, x) * K.hstep(1.76, 1.82, z) * (1 - head)
    hand = K.hstep(0.215, 0.245, x) * (y < 0.09) * K.hstep(1.66, 1.74, z) * (1 - K.hstep(1.76, 1.80, z))
    boot = K.hstep(1.30, 1.24, z) * (1 - arm - hand)
    return x, y, z, head, arm, hand, boot


def weights_rider(rigged):
    for (ob, bone, tag) in rigged:
        if bone:
            K.rigid(ob, bone)
        elif ob.name == 'rider':
            def w(P):
                x, y, z, head, arm, hand, boot = masks_rider(P)
                spl = K.hstep(2.08, 2.24, z)
                fore, up = arm * (1 - spl), arm * spl
                torso = K.hstep(1.96, 2.10, z) * np.maximum(0, 1 - arm - hand - head)
                return {'hips': np.maximum(0, 1 - fore - up - head - torso - hand), 'torso': torso, 'rider_head': head,
                        'arm_L_upper': up * (P[:, 0] < 0), 'arm_L_fore': fore * (P[:, 0] < 0), 'arm_R_upper': up * (P[:, 0] > 0), 'arm_R_fore': fore * (P[:, 0] > 0), 'hand_R': hand * (P[:, 0] > 0)}
            K.weight(ob, w)
        elif tag in ('sash', 'sash2'):
            def w(P, tag=tag):
                y = P[:, 1]
                a = K.hstep(-0.40, -0.56, y)       # 0 before the first joint
                b = K.hstep(-0.70, -0.86, y)
                return {'sash_1': 1 - a, 'sash_2': a * (1 - b), 'sash_3': b}
            K.weight(ob, w)


def paint_rider(rigged):
    for (ob, bone, tag) in rigged:
        n = ob.name

        def body(P):
            x, y, z, head, arm, hand, boot = masks_rider(P)
            col = np.repeat(np.array([K.hexn(SKIN)]), len(P), axis=0)
            col = K.mix(col, K.hexn(RED), K.hstep(1.99, 1.93, z) * np.maximum(0, 1 - arm - hand))
            col = K.mix(col, K.hexn(BOOT), boot)
            tunic = K.hstep(1.93, 1.99, z) * (1 - K.hstep(2.47, 2.52, z)) * np.maximum(0, 1 - arm * (1 - K.hstep(2.22, 2.30, z)) - hand)
            col = K.mix(col, leopard(P), tunic)
            return col

        def arrow(P):
            z = P[:, 2]
            f = K.hstep(2.49, 2.51, z)
            return K.mix(K.hexn('#d9c9a0'), K.hexn(RED), f * (1 - K.hstep(2.53, 2.545, z)))

        def blanket(P):
            y, z = P[:, 1], P[:, 2]
            col = np.repeat(np.array([K.hexn(SADDLE_CLOTH)]), len(P), axis=0)
            edge = np.maximum(K.hstep(0.19, 0.205, y), K.hstep(-0.39, -0.405, -y)) + K.hstep(1.31, 1.295, -z)
            star = np.abs(np.sin(13 * y) * np.sin(18 * (z - 1.3)))
            inner = (z > 1.3) * (y < 0.16) * (y > -0.36)
            col = K.mix(col, K.hexn(TEAL), (star < 0.1) * inner * 0.95)
            col = K.mix(col, K.hexn(GOLD), np.clip(edge, 0, 1) + (star > 0.9) * inner * 0.9)
            col = K.mix(col, K.hexn('#5a1a1a'), K.hstep(0.2, 0.7, K.vnoise(P, 3, 8) * 0.5 + 0.5) * 0.35)
            return col

        def leather(P):
            return K.mix(K.hexn(LEATHER), K.hexn(LEATHER_D), K.hstep(0.2, 0.6, K.vnoise(P, 12, 3) * 0.5 + 0.5) * 0.6)

        def skirt(P):
            y, z = P[:, 1], P[:, 2]
            col = K.mix(K.hexn('#7a2a2a'), K.hexn('#4a1616'), K.hstep(0.3, 0.7, K.vnoise(P, 10, 3) * 0.5 + 0.5) * 0.5)
            edge = np.maximum(K.hstep(0.09, 0.13, y), K.hstep(-0.22, -0.27, -y)) + K.hstep(1.33, 1.29, -z)
            col = K.mix(col, K.hexn(GOLD), np.clip(edge, 0, 1))
            col = K.mix(col, K.hexn(TEAL), (np.abs(z - 1.44) < 0.012) * 0.9)
            return col

        if n == 'rider':
            K.paint(ob, body)
        elif tag == 'reye':
            sx = -1 if n.endswith('L') else 1
            hx, hy, hz = R['head']
            K.paint(ob, lambda P, sx=sx: K.mix(K.hexn('#140e0c'), K.hexn('#ffffff'), 1 - K.hstep(0.0065, 0.0095, np.linalg.norm(P - np.array([hx + sx * 0.063, hy + 0.136, hz + 0.009]), axis=1))))
        elif tag == 'hair':
            K.paint(ob, lambda P: K.mix(K.hexn(HAIR), K.hexn('#4a2a1c'), (K.vnoise(P, 30, 2) * 0.5 + 0.5) * 0.4))
        elif tag == 'leopard':
            K.paint(ob, lambda P: leopard(P, seed=11))
        elif tag == 'gold':
            K.paint(ob, lambda P: K.hexn(GOLD))
        elif tag == 'steel':
            K.paint(ob, lambda P: K.mix(K.hexn(STEEL), K.hexn('#8a929c'), (K.vnoise(P, 20, 4) * 0.5 + 0.5) * 0.5))
        elif tag == 'tuft':
            K.paint(ob, lambda P: K.hexn('#c0392b'))
        elif tag == 'wood':
            K.paint(ob, lambda P: K.mix(K.hexn(WOOD), K.hexn('#3a2010'), K.hstep(0.3, 0.7, K.vnoise(P * np.array([[6, 6, 60]]), 1, 6) * 0.5 + 0.5) * 0.6))
        elif tag == 'quiver':
            K.paint(ob, lambda P: K.mix(K.hexn('#6b2a2a'), K.hexn(GOLD), K.hstep(2.28, 2.31, P[:, 2]) * (1 - K.hstep(2.33, 2.36, P[:, 2]))))
        elif tag == 'arrow':
            K.paint(ob, arrow)
        elif tag in ('sash', 'sash2'):
            K.paint(ob, lambda P: K.mix(K.hexn('#b8262a'), K.hexn('#e2553a'), (K.vnoise(P, 20, 1) * 0.5 + 0.5) * 0.5))
        elif tag == 'ivory':
            K.paint(ob, lambda P: K.hexn(IVORY))
        elif tag == 'strap':
            K.paint(ob, lambda P: K.hexn('#3a1414'))
        elif tag == 'skirt':
            K.paint(ob, skirt)
        elif n in ('belt', 'buckle'):
            K.paint(ob, lambda P: K.hexn(GOLD if n == 'belt' else '#fff1c2'))
        elif tag == 'leather':
            K.paint(ob, leather)
        elif tag == 'blanket':
            K.paint(ob, blanket)
        elif tag == 'sash':
            K.paint(ob, lambda P: K.hexn('#c0392b'))


def build():
    K.reset()
    mats = {'vc': K.material('VC', vc=True), 'metal': K.material('VC_metal', vc=True, metallic=0.9, roughness=0.3)}
    horse_parts = build_horse(mats) + build_saddle(mats)
    rider_parts = build_rider(mats)
    rigged = horse_parts + rider_parts
    paint_horse(horse_parts)
    paint_rider(rider_parts)
    weights_horse(horse_parts)
    weights_rider(rider_parts)
    rig = K.armature('rig', horse_bones() + rider_bones())
    objs = [o for (o, _, _) in rigged]
    K.bind(objs, rig)
    K.upright(rig)
    is_metal = lambda o: o.data.materials[0] is mats['metal']
    horse_vc = [o for (o, _, _) in horse_parts if not is_metal(o)]
    rider_vc = [o for (o, _, _) in rider_parts if not is_metal(o)]
    metal_objs = [o for (o, _, _) in rigged if is_metal(o)]
    skin = K.merge(horse_vc, 'hero_horse', target=8300)
    rider = K.merge(rider_vc, 'hero_rider', target=5000)
    metal = K.merge(metal_objs, 'hero_metal', target=1700)
    for ob in (skin, rider, metal):
        if not any(m.type == 'ARMATURE' for m in ob.modifiers):
            md = ob.modifiers.new('Armature', 'ARMATURE')
            md.object = rig
            ob.parent = rig
    return rig, [skin, rider, metal]


if __name__ == '__main__':
    K.run(build, __file__, 'hero.glb')
