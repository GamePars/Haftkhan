"""Persian azhdaha (اژدها): a flying serpent — dark teal scales, a long neck (4 bones), a horned 1.6 m head with
a toothed jaw, bat wings (inner/outer membranes), a 3-bone tail ending in a spade, dorsal spines.
Head ≈ 1.6 m, neck 3.5 m. Rest pose: flying level, facing +Y, the neck reaching forward and slightly up.
Bones: root, body, neck_1..4, head, jaw, wing_L/R_inner, wing_L/R_outer, tail_1..3."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import common as K
import numpy as np
from mathutils import Vector

SCALE, SCALE_D, SCALE_L, BELLY = '#1e4a4a', '#0c1e24', '#2a6a62', '#4a8a78'
MEMB, MEMB_D, HORN, TEETH = '#1a2e34', '#0c1418', '#c8b080', '#f0ead8'
HEAD_C = (0, 3.65, 1.3)                    # head base (end of the neck)
CH = [(0, 0.45, 0.3), (0, 1.3, 0.5), (0, 2.15, 0.8), (0, 2.95, 1.1), (0, 3.65, 1.3)]   # neck chain


def build():
    K.reset()
    mats = {'vc': K.material('VC', vc=True), 'emit': K.material('emit_eye', color='#ffd040', emit='#ffb020', emit_strength=3.0)}
    # ---- trunk (sculpted) + shoulders
    m = K.M()
    m.sweep([(0, -0.7, 0.0, 0.18, 0.18, 0.18), (0, -0.35, 0.02, 0.42, 0.42, 0.4), (0, 0.1, 0.03, 0.5, 0.5, 0.46), (0, 0.45, 0.08, 0.42, 0.44, 0.4), (0, 0.62, 0.14, 0.3, 0.3, 0.28)], sections=18, steps=2)
    for sx in (-1, 1):
        m.ell((sx * 0.3, 0.15, 0.3), (0.22, 0.3, 0.2))
    trunk = m.obj('trunk', mats['vc'])
    K.sculpt(trunk, 0.04, smooth_iters=4, target=1500)
    objs = [(trunk, None, 'trunk')]
    # ---- neck: one loft along the chain, weighted per segment
    m = K.M()
    ctrl = [(0, y, z, r, r, r) for (y, z, r) in ((0.5, 0.3, 0.3), (1.3, 0.5, 0.26), (2.15, 0.8, 0.23), (2.95, 1.1, 0.22), (3.55, 1.28, 0.24))]
    m.sweep(ctrl, sections=14, steps=4, cap0=False, cap1=False)
    objs.append((m.obj('neck', mats['vc']), None, 'neck'))
    # ---- tail: three lofts (rigid per bone) + spade
    tpts = [(0, -0.5, 0.0, 0.2), (0, -1.1, -0.05, 0.14), (0, -1.7, -0.12, 0.09), (0, -2.3, -0.2, 0.04)]
    for k in range(3):
        (x0, y0, z0, r0), (x1, y1, z1, r1) = tpts[k], tpts[k + 1]
        m = K.M()
        m.sweep([(x0, y0, z0, r0, r0, r0), ((x0 + x1) / 2, (y0 + y1) / 2 + 0.05, (z0 + z1) / 2, (r0 + r1) / 2 * 1.1, (r0 + r1) / 2 * 1.1, (r0 + r1) / 2), (x1, y1 - 0.1, z1, r1, r1, r1)], sections=10, steps=2, cap0=False, cap1=False)
        objs.append((m.obj('tail%d' % (k + 1), mats['vc']), 'tail_%d' % (k + 1), 'scale'))
    m = K.M()
    m.ell((0, -2.45, -0.2), (0.32, 0.42, 0.03), seg=12, ring=8)
    objs.append((m.obj('spade', mats['vc']), 'tail_3', 'spade'))
    # ---- head: skull + snout (sculpted), horns, brow, eyes, nostrils, teeth, crest
    hx, hy, hz = HEAD_C
    m = K.M()
    m.ell((0, hy + 0.25, hz + 0.05), (0.3, 0.45, 0.27), seg=16, ring=12)
    m.sweep([(0, hy + 0.3, hz + 0.02, 0.24, 0.2, 0.22), (0, hy + 0.7, hz - 0.02, 0.2, 0.15, 0.17), (0, hy + 1.05, hz - 0.04, 0.14, 0.1, 0.12), (0, hy + 1.25, hz - 0.02, 0.08, 0.06, 0.07)], sections=12, steps=2)
    for sx in (-1, 1):   # brow ridges
        m.sweep([(sx * 0.16, hy + 0.15, hz + 0.2, 0.06, 0.04), (sx * 0.22, hy + 0.4, hz + 0.18, 0.07, 0.04), (sx * 0.18, hy + 0.6, hz + 0.1, 0.03, 0.02)], sections=6, steps=2)
    head = m.obj('head', mats['vc'])
    K.sculpt(head, 0.03, smooth_iters=3, target=1100)
    objs.append((head, 'head', 'scale'))
    m = K.M()
    for sx in (-1, 1):
        m.sweep([(sx * 0.2, hy + 0.1, hz + 0.25, 0.07, 0.07), (sx * 0.32, hy - 0.1, hz + 0.5, 0.055, 0.055), (sx * 0.4, hy - 0.35, hz + 0.65, 0.035, 0.035), (sx * 0.45, hy - 0.55, hz + 0.7, 0.008, 0.008)], sections=8, steps=2)
    for i in range(4):   # crest spines along the skull's midline
        m.sweep([(0, hy + 0.05 - 0.12 * i, hz + 0.28 - 0.02 * i, 0.03, 0.12), (0, hy - 0.05 - 0.16 * i, hz + 0.45 - 0.04 * i, 0.006, 0.02)], sections=5, steps=1)
    objs.append((m.obj('horns', mats['vc']), 'head', 'horn'))
    for sx, nm in ((-1, 'L'), (1, 'R')):
        m = K.M()
        m.ell((sx * 0.26, hy + 0.4, hz + 0.12), (0.06, 0.08, 0.06), seg=12, ring=8)
        objs.append((m.obj('eye_' + nm, mats['emit']), 'head', 'eye'))
    m = K.M()
    for sx in (-1, 1):
        m.ball((sx * 0.08, hy + 1.22, hz + 0.04), 0.03, seg=8, ring=6)
    objs.append((m.obj('nostrils', mats['vc']), 'head', 'dark'))
    m = K.M()
    for i in range(7):   # upper teeth
        y = hy + 0.55 + 0.1 * i
        for sx in (-1, 1):
            m.cyl((sx * (0.15 - 0.012 * i), y, hz - 0.1 + 0.01 * i), (sx * (0.14 - 0.012 * i), y + 0.01, hz - 0.19 + 0.01 * i), 0.018, 0.002, seg=5)
    objs.append((m.obj('teeth_up', mats['vc']), 'head', 'teeth'))
    # ---- lower jaw (bone 'jaw')
    m = K.M()
    m.sweep([(0, hy + 0.1, hz - 0.2, 0.2, 0.07, 0.08), (0, hy + 0.6, hz - 0.22, 0.16, 0.055, 0.06), (0, hy + 1.1, hz - 0.22, 0.1, 0.04, 0.04), (0, hy + 1.25, hz - 0.2, 0.05, 0.03, 0.03)], sections=10, steps=2)
    objs.append((m.obj('jaw', mats['vc']), 'jaw', 'scale'))
    m = K.M()
    for i in range(6):
        y = hy + 0.5 + 0.11 * i
        for sx in (-1, 1):
            m.cyl((sx * (0.12 - 0.012 * i), y, hz - 0.17 + 0.012 * i), (sx * (0.11 - 0.012 * i), y, hz - 0.1 + 0.012 * i), 0.016, 0.002, seg=5)
    objs.append((m.obj('teeth_lo', mats['vc']), 'jaw', 'teeth'))
    # ---- wings: inner + outer membranes with scalloped trailing edges
    wings = {}
    for sx, nm in ((-1, 'L'), (1, 'R')):
        sh = Vector((sx * 0.35, 0.15, 0.4)); el = Vector((sx * 1.5, -0.35, 0.85)); tp = Vector((sx * 3.0, 0.1, 0.5))
        wings[nm] = (sh, el, tp)
        # leading-edge "arm" lofts
        m = K.M()
        m.sweep([(sh.x, sh.y, sh.z, 0.1, 0.1, 0.1), (el.x, el.y, el.z, 0.07, 0.07, 0.07)], sections=8, steps=2, cap0=True, cap1=True)
        objs.append((m.obj('wingarm_%s_inner' % nm, mats['vc']), 'wing_%s_inner' % nm, 'scale'))
        m = K.M()
        m.sweep([(el.x, el.y, el.z, 0.07, 0.07, 0.07), (tp.x, tp.y, tp.z, 0.015, 0.015, 0.015)], sections=8, steps=2, cap0=True, cap1=True)
        objs.append((m.obj('wingarm_%s_outer' % nm, mats['vc']), 'wing_%s_outer' % nm, 'scale'))
        for part, (a, b, nrow, c0, c1, scal) in (('inner', (sh, el, 8, 0.9, 1.35, 2)), ('outer', (el, tp, 16, 1.35, 0.45, 4))):
            rows = []
            for i in range(nrow + 1):
                t = i / nrow
                p = a.lerp(b, t)
                chord = c0 + (c1 - c0) * t
                notch = 1.0 - scal * 0.0
                row = []
                for j in range(8):
                    u = j / 7.0
                    # scallops: the trailing edge dips between "fingers"
                    edge = chord * (1 - 0.28 * abs(math.sin(t * scal * math.pi)) * u ** 2)
                    row.append(Vector((p.x, p.y + 0.12 - edge * u, p.z + 0.05 * math.sin(u * math.pi) - 0.12 * u * (1 - t) * (1 if part == 'outer' else 0.5))))
                rows.append(row)
            m = K.M()
            m.curtain(rows, thickness=0.03)
            objs.append((m.obj('wing_%s_%s' % (nm, part), mats['vc']), 'wing_%s_%s' % (nm, part), 'membrane'))
        # a claw at the elbow
    # ---- dorsal spines (trunk) and neck spines
    m = K.M()
    for i in range(7):
        y = -0.5 + 0.16 * i
        m.sweep([(0, y, 0.4 - 0.04 * abs(i - 3), 0.035, 0.14), (0, y - 0.1, 0.56 - 0.05 * abs(i - 3), 0.006, 0.03)], sections=5, steps=1)
    objs.append((m.obj('spines', mats['vc']), 'body', 'spine'))
    for k in range(4):
        _, y0, z0 = CH[k]; _, y1, z1 = CH[k + 1]
        ym, zm = (y0 + y1) / 2, (z0 + z1) / 2 + 0.24
        m = K.M()
        m.sweep([(0, ym, zm - 0.05, 0.03, 0.12), (0, ym - 0.12, zm + 0.12, 0.006, 0.03)], sections=5, steps=1)
        objs.append((m.obj('nspine%d' % (k + 1), mats['vc']), 'neck_%d' % (k + 1), 'spine'))

    # ---- bones
    bones = [('root', (0, 0, 0), (0, 0.3, 0), None), ('body', (0, 0.0, 0.0), (0, 0, 0.4), 'root')]
    for k in range(4):
        bones.append(('neck_%d' % (k + 1), CH[k], CH[k + 1], 'body' if k == 0 else 'neck_%d' % k))
    bones += [('head', CH[4], (0, CH[4][1] + 0.5, CH[4][2] + 0.05), 'neck_4'), ('jaw', (0, hy + 0.1, hz - 0.2), (0, hy + 1.25, hz - 0.2), 'head')]
    for nm in ('L', 'R'):
        sh, el, tp = wings[nm]
        bones += [('wing_%s_inner' % nm, tuple(sh), tuple(el), 'body'), ('wing_%s_outer' % nm, tuple(el), tuple(tp), 'wing_%s_inner' % nm)]
    bones += [('tail_1', tpts[0][:3], tpts[1][:3], 'body'), ('tail_2', tpts[1][:3], tpts[2][:3], 'tail_1'), ('tail_3', tpts[2][:3], tpts[3][:3], 'tail_2')]

    # ---- weights
    K.weight(trunk, lambda P: {'body': np.ones(len(P))})
    K.rigid_all(objs)
    def wn(P):
        y = P[:, 1]
        t = np.interp(y, [c[1] for c in CH], [0, 1, 2, 3, 4])            # chain parameter (0 = neck base, 4 = head)
        out = {}
        for k in range(1, 5):
            out['neck_%d' % k] = np.clip(1.5 - np.abs(t - (k - 0.5)), 0, 1)
        return out
    K.weight([o for (o, _, tg) in objs if tg == 'neck'][0], wn)
    for nm in ('L', 'R'):
        for part in ('inner', 'outer'):
            ob = [o for (o, _, _) in objs if o.name == 'wing_%s_%s' % (nm, part)][0]
            def ww(P, nm=nm, part=part):
                ax = np.abs(P[:, 0])
                out = 1 - K.hstep(1.25, 1.6, ax)
                if part == 'outer':
                    out = K.hstep(1.25, 1.6, ax)
                return {'wing_%s_inner' % nm: out, 'wing_%s_outer' % nm: 1 - out}
            K.weight(ob, ww)

    # ---- paint
    def zc_of(y):
        return np.interp(y, [c[1] for c in CH] + [CH[4][1] + 1.3], [c[2] for c in CH] + [CH[4][2] - 0.1])
    def scales(P, belly=True):
        y, z = P[:, 1], P[:, 2]
        col = K.mix(K.hexn(SCALE_D), K.hexn(SCALE), K.hstep(0.3, 0.7, K.worley(P, 3.5, 2)))
        if belly:
            col = K.mix(col, K.hexn(BELLY), K.hstep(0.0, -0.12, z - zc_of(y)) * 0.9)
        col = K.mix(col, K.hexn(SCALE_L), K.hstep(0.62, 0.8, K.worley(P, 3.5, 5)) * 0.5)
        return col
    def trunk(P):
        y, z = P[:, 1], P[:, 2]
        col = scales(P, belly=False)
        return K.mix(col, K.hexn(BELLY), K.hstep(0.0, -0.2, z) * 0.9)
    for (o, bone, tag) in objs:
        if tag == 'trunk':
            K.paint(o, trunk)
        elif tag in ('neck', 'scale'):
            K.paint(o, lambda P: scales(P))
        elif tag == 'membrane':
            K.paint(o, lambda P: K.mix(K.hexn(MEMB_D), K.hexn(MEMB), K.hstep(0.2, 0.8, K.vnoise(P, 2.5, 7) * 0.5 + 0.5) * 0.6 + K.hstep(-0.2, -0.8, P[:, 1]) * 0.0))
        elif tag == 'horn':
            K.paint(o, lambda P: K.mix(K.hexn(HORN), K.hexn('#8a7040'), K.hstep(0.3, 0.7, K.vnoise(P, 8.0, 2) * 0.5 + 0.5) * 0.5))
        elif tag == 'eye':
            K.paint(o, lambda P: K.hexn('#ff9a20'))
        elif tag == 'dark':
            K.paint(o, lambda P: K.hexn('#0a0a10'))
        elif tag == 'teeth':
            K.paint(o, lambda P: K.hexn(TEETH))
        elif tag == 'spine':
            K.paint(o, lambda P: K.hexn('#3a5a5a'))
        elif tag == 'spade':
            K.paint(o, lambda P: K.mix(K.hexn(MEMB), K.hexn(MEMB_D), 0.5))
    rig, meshes = K.finalize(objs, bones, mats, {'vc': ('dragon_body', 6600), 'emit': ('dragon_eyes', None)})
    return rig, meshes


if __name__ == '__main__':
    K.run(build, __file__, 'dragon.glb')
