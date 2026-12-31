"""Male lion of the grove (شیرِ بیشه): golden coat, dark fluted mane, amber eyes, tufted tail.
1.35 m at the shoulder, 2.4 m long (nose → rump). Rest pose: standing, facing +Y. Run / crouch via animateLion()."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import common as K
import numpy as np
from mathutils import Vector

COAT, COAT_D, BELLY, MUZ = '#d9a95a', '#b07a32', '#efe2c4', '#f3ead6'
MANE_D, MANE, MANE_L, DARK = '#5a2a10', '#a86a2c', '#d09040', '#1a0e08'


def build():
    K.reset()
    mats = {'vc': K.material('VC', vc=True), 'emit': K.material('emit_eye', color='#ffb347', emit='#ffa030', emit_strength=2.5)}
    H = K.quadruped(mats, dict(L=2.4, Hh=1.35, bulk=1.15, leg_len=1.0, leg_r=1.35, neck_ang=0.5, neck_len=0.26 * 2.4, head_scale=1.0, muzzle=0.9, cheek=True, voxel=0.025, target=2900, tail_len=0.4 * 2.4, tail_drop=1.0))
    J = H['J']
    hc, hr, L = J['hc'], J['hr'], J['L']
    objs = list(H['objs'])   # body + tail
    bones = list(H['bones'])
    n0, n1 = Vector(J['n0']), Vector(J['n1'])
    axis = (n1 - n0).normalized()

    # ---- mane: a thick fluted ruff from behind the ears down over the chest (follows the neck)
    bones.append(('mane', tuple(n1), tuple(n1 + axis * 0.3), 'neck'))
    m = K.M()
    def mane_pt(d, r_up, r_dn, lat=1.0):
        p = n1 + axis * d
        return (p.x, p.y, p.z, r_up * lat, r_dn * lat)
    m.sweep([mane_pt(-0.06, 0.4, 0.42), mane_pt(-0.26, 0.5, 0.54), mane_pt(-0.52, 0.56, 0.6), mane_pt(-0.74, 0.5, 0.52)],
            sections=28, steps=2, cap0=False, cap1=False, shape=lambda a, t: 1.0 + 0.14 * math.sin(11 * a + 3 * t) * (0.4 + 0.6 * t))
    for i in range(10):   # longer locks hanging over the chest and shoulders
        ang = math.radians(200 + i * 14)
        d = Vector((math.sin(ang) * 0.5, 0.35 * math.cos(ang) + 0.55, -0.75)).normalized()
        st = n1 + axis * (-0.66) + Vector((math.sin(ang) * 0.44, math.cos(ang) * 0.3 - 0.22, 0.0))
        ln = 0.32 + 0.08 * math.sin(i * 2.1)
        m.sweep([(st.x, st.y, st.z, 0.07, 0.05), (st.x + d.x * ln * 0.5, st.y + d.y * ln * 0.4, st.z - ln * 0.5, 0.085, 0.05), (st.x + d.x * ln, st.y + d.y * ln * 0.8, st.z - ln, 0.012, 0.008)], sections=7, steps=2)
    objs.append((m.obj('mane', mats['vc']), 'mane', 'mane'))
    # ---- ears (round, dark backs), eyes, brows, nose, mouth
    m = K.M()
    for sx in (-1, 1):
        m.ell((hc[0] + sx * hr * 0.6, hc[1] - hr * 0.12, hc[2] + hr * 0.82), (hr * 0.32, hr * 0.2, hr * 0.36))
    objs.append((m.obj('ears', mats['vc']), 'head', 'ear'))
    for sx in (-1, 1):
        m = K.M()
        m.ball((hc[0] + sx * hr * 0.46, hc[1] + hr * 0.78, hc[2] + hr * 0.18), hr * 0.15, seg=10, ring=6)
        objs.append((m.obj('eye_%d' % (sx + 1), mats['emit']), 'head', 'eye'))
    m = K.M()
    for sx in (-1, 1):
        m.sweep([(hc[0] + sx * hr * 0.2, hc[1] + hr * 0.82, hc[2] + hr * 0.38, hr * 0.12, hr * 0.07), (hc[0] + sx * hr * 0.5, hc[1] + hr * 0.8, hc[2] + hr * 0.42, hr * 0.11, hr * 0.07), (hc[0] + sx * hr * 0.75, hc[1] + hr * 0.62, hc[2] + hr * 0.34, hr * 0.05, hr * 0.03)], sections=7, steps=2)
    objs.append((m.obj('brows', mats['vc']), 'head', 'dark'))
    m = K.M()
    m.ell((hc[0], hc[1] + hr * 1.25, hc[2] - hr * 0.12), (hr * 0.3, hr * 0.2, hr * 0.18), seg=10, ring=8)         # nose
    m.sweep([(hc[0], hc[1] + hr * 1.1, hc[2] - hr * 0.42, hr * 0.14, hr * 0.04), (hc[0], hc[1] + hr * 0.75, hc[2] - hr * 0.52, hr * 0.1, hr * 0.04), (hc[0], hc[1] + hr * 0.35, hc[2] - hr * 0.5, hr * 0.08, hr * 0.03)], sections=6, steps=2)   # mouth line
    objs.append((m.obj('nose', mats['vc']), 'jaw', 'dark'))
    # ---- tail tuft
    t2 = J['t2']
    m = K.M()
    m.ell((t2[0], t2[1] - 0.03, t2[2] + 0.02), (0.055, 0.12, 0.09), seg=10, ring=8)
    objs.append((m.obj('tailtuft', mats['vc']), 'tail_2', 'tuft'))

    # ---- weights
    K.quadruped_weights(objs, H['masks'], J=J)
    K.rigid_all(objs)

    # ---- paint
    zc, Hh = J['zc'], J['Hh']
    def body(P):
        mm = H['masks'](P)
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        col = np.repeat(np.array([K.hexn(COAT)]), len(P), axis=0)
        col = K.mix(col, K.hexn(COAT_D), K.hstep(zc + 0.08 * Hh, zc + 0.28 * Hh, z) * 0.7)              # darker back
        under = K.hstep(zc - 0.02 * Hh, zc - 0.3 * Hh, z) * np.maximum(mm['torso'], mm['neck'])
        col = K.mix(col, K.hexn(BELLY), under * 0.8)                                                     # pale belly / inner legs
        col = K.mix(col, K.hexn(COAT_D), (K.vnoise(P, 5.0, 2) * 0.5 + 0.5) * 0.25)                     # mottling
        face = mm['head'] * K.hstep(hc[1] - hr * 0.1, hc[1] + hr * 0.5, y) * (1 - mm['jaw'] * 0.0)
        col = K.mix(col, K.hexn(MUZ), face * 0.85)                                                        # pale muzzle
        col = K.mix(col, K.hexn(MUZ), mm['jaw'] * 0.9)                                                     # white chin
        col = K.mix(col, K.hexn(DARK), np.clip((mm['lower_FL'] + mm['lower_FR'] + mm['lower_BL'] + mm['lower_BR']) * K.hstep(0.08, 0.0, z) * 0.25, 0, 1))  # paw shading
        return col
    for (ob, bone, tag) in objs:
        if tag == 'body':
            K.paint(ob, body)
        elif tag == 'mane':
            K.paint(ob, lambda P: K.mix(K.mix(K.hexn(MANE_D), K.hexn(MANE), K.hstep(0.4, 0.6, K.fbm(P * np.array([[1.0, 1.0, 0.45]]), 5.0, 3, octaves=2))), K.hexn(MANE_L), K.hstep(0.62, 0.75, K.fbm(P * np.array([[1.0, 1.0, 0.45]]), 5.0, 3, octaves=2))))
        elif tag == 'ear':
            K.paint(ob, lambda P: K.mix(K.hexn(MUZ), K.hexn(DARK), (P[:, 1] < (hc[1] - hr * 0.12)) * 0.8))
        elif tag == 'dark':
            K.paint(ob, lambda P: K.hexn(DARK))
        elif tag == 'tuft':
            K.paint(ob, lambda P: K.hexn(MANE_D))
        elif tag == 'tail':
            K.paint(ob, lambda P: K.mix(K.hexn(COAT), K.hexn(COAT_D), K.hstep(-0.6, -1.0, P[:, 1])))
    rig, meshes = K.finalize(objs, bones, mats, {'vc': ('lion_body', 4650), 'emit': ('lion_eyes', None)})
    return rig, meshes


if __name__ == '__main__':
    K.run(build, __file__, 'lion.glb')
