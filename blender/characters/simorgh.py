"""Simorgh (سیمرغ): the orange fire-bird — orange body, teal wings with orange tips, a red-orange crest, a long
banded tail. Body 1.4 m, wingspan 4.2 m. Rest pose: flying, wings spread, facing +Y.
Bones: root, body, neck, head, beak, crest, wing_L/R_inner, wing_L/R_outer, tail_1..3."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import common as K
import numpy as np
from mathutils import Vector

ORANGE, ORANGE_D, TEAL, TEAL_D, CREST, BEAK, EYE = '#e8782a', '#a84a12', '#1a8a8a', '#0c4a52', '#d8301a', '#e8b030', '#f8f0d8'


def build():
    K.reset()
    mats = {'vc': K.material('VC', vc=True), 'emit': K.material('emit_eye', color='#f8f0d8', emit='#000000', emit_strength=0.0)}
    # ---- body + neck + head (one sculpted blob)
    m = K.M()
    m.sweep([(0, -0.5, 0.0, 0.08, 0.08, 0.08), (0, -0.3, 0.0, 0.17, 0.17, 0.17), (0, 0.0, 0.02, 0.21, 0.22, 0.2), (0, 0.3, 0.06, 0.19, 0.2, 0.19), (0, 0.45, 0.12, 0.13, 0.13, 0.13)], sections=16, steps=2)
    m.sweep([(0, 0.35, 0.1, 0.13, 0.13, 0.13), (0, 0.55, 0.28, 0.115, 0.115, 0.115), (0, 0.72, 0.42, 0.1, 0.1, 0.1), (0, 0.82, 0.5, 0.12, 0.12, 0.11)], sections=12, steps=2, cap0=False, cap1=False)
    m.ell((0, 0.86, 0.52), (0.125, 0.15, 0.12), seg=14, ring=10)
    for sx in (-1, 1):
        m.ell((sx * 0.17, -0.05, 0.12), (0.12, 0.16, 0.1))   # shoulder masses
    body = m.obj('body', mats['vc'])
    K.sculpt(body, 0.022, smooth_iters=4, target=1500)
    objs = [(body, None, 'body')]
    hc = (0, 0.86, 0.52)
    # ---- beak (rigid: bone 'beak'): curved horn
    m = K.M()
    m.sweep([(0, 0.96, 0.52, 0.045, 0.035), (0, 1.1, 0.52, 0.035, 0.026), (0, 1.22, 0.5, 0.022, 0.016), (0, 1.3, 0.46, 0.008, 0.006)], sections=10, steps=2)
    objs.append((m.obj('beak', mats['vc']), 'beak', 'beak'))
    # ---- eyes (painted: white with a pupil)
    for sx, nm in ((-1, 'L'), (1, 'R')):
        m = K.M()
        m.ball((hc[0] + sx * 0.085, hc[1] + 0.06, hc[2] + 0.02), 0.028, seg=12, ring=8)
        objs.append((m.obj('eye_' + nm, mats['emit']), 'head', 'eye'))
    # ---- crest: long feathers sweeping back from the crown (bone 'crest' under the head)
    m = K.M()
    for i in range(5):
        a = (i - 2) * 0.22
        ln = 0.45 - 0.06 * abs(i - 2)
        m.sweep([(0, hc[1] - 0.02, hc[2] + 0.1, 0.02, 0.012), (a * 0.25, hc[1] - 0.22, hc[2] + 0.22 + 0.03 * (i - 2), 0.035, 0.012), (a * 0.6, hc[1] - 0.22 - ln * 0.7, hc[2] + 0.3 + 0.06 * (i - 2), 0.012, 0.006)], sections=6, steps=2)
    objs.append((m.obj('crest', mats['vc']), 'crest', 'crest'))
    # ---- wings: inner (shoulder → elbow) and outer (elbow → tip) curtains with feather tips
    wings = {}
    for sx, nm in ((-1, 'L'), (1, 'R')):
        sh = Vector((sx * 0.17, 0.14, 0.14)); el = Vector((sx * 0.9, 0.0, 0.2)); tp = Vector((sx * 2.1, -0.6, 0.1))
        wings[nm] = (sh, el, tp)
        for part, (a, b, nrow, chord0, chord1, tips) in (('inner', (sh, el, 8, 0.42, 0.6, 4)), ('outer', (el, tp, 12, 0.6, 0.12, 7))):
            rows = []
            for i in range(nrow + 1):
                t = i / nrow
                p = a.lerp(b, t)
                chord = chord0 + (chord1 - chord0) * t
                row = []
                for j in range(7):
                    u = j / 6.0
                    # trailing edge zig-zag (feather tips): last column offset per row
                    tip = (0.06 if (i % 2 == 0) else -0.02) * (1 if part == 'inner' else 1.8) * (1 - 0.5 * t) if j == 6 else 0.0
                    row.append(Vector((p.x, p.y + 0.1 - chord * u - tip, p.z + 0.03 * math.sin(u * math.pi) - 0.03 * u * t)))
                rows.append(row)
            m = K.M()
            m.curtain(rows, thickness=0.025)
            objs.append((m.obj('wing_%s_%s' % (nm, part), mats['vc']), 'wing_%s_%s' % (nm, part), 'wing'))
    # ---- tail: two long banded feather streams (curtains), tail_1..3
    for layer, (w0, w1, dz, n) in enumerate(((0.2, 0.05, 0.0, 10), (0.12, 0.02, -0.06, 8))):
        rows = []
        for i in range(n + 1):
            t = i / n
            y = -0.5 - 1.3 * t
            w = w0 + (w1 - w0) * t
            z = -0.02 - 0.15 * t + dz + 0.04 * math.sin(t * 3)
            rows.append([Vector((-w + 2 * w * j / 4.0, y, z + 0.02 * (j / 4.0 - 0.5) ** 2 * 4)) for j in range(5)])
        m = K.M()
        m.curtain(rows, thickness=0.02)
        objs.append((m.obj('tail%d' % layer, mats['vc']), None, 'tail'))

    # ---- bones
    bones = [('root', (0, 0, 0), (0, 0.3, 0), None), ('body', (0, 0.05, 0.05), (0, 0.05, 0.4), 'root'),
             ('neck', (0, 0.4, 0.14), (0, 0.76, 0.46), 'body'), ('head', (0, 0.76, 0.46), (0, 0.86, 0.72), 'neck'),
             ('beak', (0, 0.96, 0.52), (0, 1.3, 0.46), 'head'), ('crest', (0, hc[1] - 0.02, hc[2] + 0.1), (0, hc[1] - 0.4, hc[2] + 0.35), 'head')]
    for nm in ('L', 'R'):
        sh, el, tp = wings[nm]
        bones += [('wing_%s_inner' % nm, tuple(sh), tuple(el), 'body'), ('wing_%s_outer' % nm, tuple(el), tuple(tp), 'wing_%s_inner' % nm)]
    t0, t1, t2, t3 = (0, -0.5, 0.0), (0, -0.95, -0.07), (0, -1.4, -0.14), (0, -1.8, -0.2)
    bones += [('tail_1', t0, t1, 'body'), ('tail_2', t1, t2, 'tail_1'), ('tail_3', t2, t3, 'tail_2')]

    # ---- weights
    def wb(P):
        y, z = P[:, 1], P[:, 2]
        head = K.hstep(0.74, 0.8, y)
        neck = K.hstep(0.38, 0.48, y) * (1 - head)
        return {'body': 1 - head - neck, 'neck': neck, 'head': head}
    K.weight(body, wb)
    K.rigid_all(objs)
    for nm in ('L', 'R'):
        for part in ('inner', 'outer'):
            ob = [o for (o, _, _) in objs if o.name == 'wing_%s_%s' % (nm, part)][0]
            def ww(P, nm=nm, part=part):
                ax = np.abs(P[:, 0])
                out = 1 - K.hstep(0.82, 1.05, ax)
                if part == 'outer':
                    out = K.hstep(0.82, 1.05, ax)
                return {'wing_%s_inner' % nm: out, 'wing_%s_outer' % nm: 1 - out}
            K.weight(ob, ww)
    def wt(P):
        t = (-P[:, 1] - 0.5) / 1.3
        return {'tail_1': 1 - K.hstep(0.3, 0.42, t), 'tail_2': K.hstep(0.3, 0.42, t) * (1 - K.hstep(0.6, 0.72, t)), 'tail_3': K.hstep(0.6, 0.72, t)}
    for (o, _, tg) in objs:
        if tg == 'tail':
            K.weight(o, wt)

    # ---- paint
    def body(P):
        mm = wb(P)
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        col = np.repeat(np.array([K.hexn(ORANGE)]), len(P), axis=0)
        col = K.mix(col, K.hexn(ORANGE_D), (K.vnoise(P, 6.0, 3) * 0.5 + 0.5) * 0.3)
        col = K.mix(col, K.hexn('#f4a65a'), K.hstep(0.0, -0.14, z) * 0.8)                      # lighter breast / belly
        col = K.mix(col, K.hexn(CREST), mm['head'] * K.hstep(0.56, 0.64, z) * 0.6)             # red crown
        col = K.mix(col, K.hexn('#f4a65a'), mm['neck'] * K.hstep(0.0, -0.1, z) * 0.5)
        return col
    def feather(P, base=TEAL, dark=TEAL_D, tip=ORANGE, bands=False):
        col = K.mix(K.hexn(dark), K.hexn(base), K.hstep(0.35, 0.65, K.vnoise(P, 4.0, 6) * 0.5 + 0.5))
        if bands:
            col = K.mix(col, K.hexn(ORANGE), K.hstep(0.6, 0.8, np.sin((P[:, 1] + 0.3) * 14.0) * 0.5 + 0.5) * 0.7)
        return col
    for (o, bone, tag) in objs:
        if tag == 'body':
            K.paint(o, body)
        elif tag == 'beak':
            K.paint(o, lambda P: K.mix(K.hexn(BEAK), K.hexn('#a07010'), K.hstep(0.3, 0.7, K.vnoise(P, 20.0, 2) * 0.5 + 0.5) * 0.4))
        elif tag == 'eye':
            K.paint(o, lambda P: K.mix(K.hexn('#1a1a2a'), K.hexn(EYE), K.hstep(0.012, 0.02, np.hypot(P[:, 1] - 0.925, P[:, 2] - 0.54))))   # pupil forward
        elif tag == 'crest':
            K.paint(o, lambda P: K.mix(K.hexn(CREST), K.hexn(ORANGE), K.hstep(-0.3, -0.9, P[:, 1]) * 0.8))
        elif tag == 'wing':
            is_outer = 'outer' in o.name
            def wing(P, is_outer=is_outer):
                col = feather(P, base=TEAL if not is_outer else '#2a9a94', dark=TEAL_D)
                tip = K.hstep(-0.2, -0.45, P[:, 1]) if not is_outer else K.hstep(0.0, -0.2, P[:, 1])
                return K.mix(col, K.hexn(ORANGE), tip * 0.9)    # orange tips along the trailing edge
            K.paint(o, wing)
        elif tag == 'tail':
            K.paint(o, lambda P: feather(P, base=TEAL, dark=TEAL_D, bands=True))
    rig, meshes = K.finalize(objs, bones, mats, {'vc': ('simorgh_body', 4200), 'emit': ('simorgh_eyes', None)})
    return rig, meshes


if __name__ == '__main__':
    K.run(build, __file__, 'simorgh.glb')
