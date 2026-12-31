"""Guide sheep «میش راهنما» (پر از آب، نیک‌رو): cream fleece, dark face and legs, a water skin on its back.
0.9 m tall. Rest pose: standing, facing +Y. animateSheep(S, t) trots the legs and bobs the head."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import common as K
import numpy as np
from mathutils import Vector

WOOL, WOOL_D, FACE, HOOF, SKIN = '#f3ede2', '#d9d0bf', '#4a3428', '#1a1210', '#8a5a34'


def build():
    K.reset()
    mats = {'vc': K.material('VC', vc=True), 'emit': K.material('emit_eye', color='#3a2a1a', emit='#000000', emit_strength=0.0)}
    H = K.quadruped(mats, dict(L=1.1, Hh=0.6, bulk=1.25, leg_len=0.5, leg_r=1.5, neck_ang=0.6, neck_len=0.15, head_scale=1.1, muzzle=0.8,
                               wool=True, cheek=False, leg_bones=1, tail_bones=1, tail_mesh=False, tail_len=0.16, voxel=0.025, target=1000, belly=1.1, smooth=2, lumps=26, lump_r=1.5))
    J = H['J']
    hc, hr, L = J['hc'], J['hr'], J['L']
    objs = list(H['objs'])
    bones = list(H['bones'])
    # ---- ears (drooping), eyes, tail puff
    m = K.M()
    for sx in (-1, 1):
        m.ell((hc[0] + sx * hr * 0.95, hc[1] - hr * 0.05, hc[2] - hr * 0.15), (hr * 0.6, hr * 0.32, hr * 0.2))
    objs.append((m.obj('ears', mats['vc']), 'head', 'face'))
    for sx in (-1, 1):
        m = K.M()
        m.ball((hc[0] + sx * hr * 0.48, hc[1] + hr * 0.74, hc[2] + hr * 0.2), hr * 0.14, seg=10, ring=6)
        objs.append((m.obj('eye_%d' % (sx + 1), mats['emit']), 'head', 'eye'))
    m = K.M()
    m.ell((hc[0], hc[1] + hr * 1.0, hc[2] - hr * 0.05), (hr * 0.3, hr * 0.2, hr * 0.15), seg=10, ring=8)   # nose
    objs.append((m.obj('nose', mats['vc']), 'head', 'face'))
    t0 = Vector(J['t0'])
    m = K.M()
    m.ell((t0.x, t0.y - 0.06, t0.z - 0.02), (0.07, 0.08, 0.08), seg=10, ring=8)
    objs.append((m.obj('tailpuff', mats['vc']), 'tail', 'wool'))
    # ---- water skin (a small leather waterskin) strapped on the back: «پر از آب»
    by, bz = -0.1 * L, J['zc'] + 0.24 * J['Hh'] + 0.12
    m = K.M()
    m.ell((0, by, bz), (0.12, 0.22, 0.11), seg=14, ring=10)
    m.cyl((0, by + 0.2, bz + 0.02), (0, by + 0.24, bz + 0.06), 0.025, 0.02, seg=8)
    objs.append((m.obj('waterskin', mats['vc']), 'body', 'skin'))
    m = K.M()
    for sx in (-1, 1):   # straps
        m.sweep([(sx * 0.1, by - 0.05, bz, 0.015, 0.012), (sx * 0.17, by - 0.03, bz - 0.12, 0.015, 0.012), (sx * 0.2, by, J['zc'] + 0.02, 0.015, 0.012), (sx * 0.14, by + 0.03, J['zc'] - 0.2, 0.015, 0.012)], sections=6, steps=2, cap0=False, cap1=False)
    objs.append((m.obj('straps', mats['vc']), 'body', 'strap'))

    # ---- weights
    K.quadruped_weights(objs, H['masks'], leg_bones=1, J=J)
    K.rigid_all(objs)

    # ---- paint
    zc, Hh = J['zc'], J['Hh']
    def body(P):
        mm = H['masks'](P)
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        col = np.repeat(np.array([K.hexn(WOOL)]), len(P), axis=0)
        col = K.mix(col, K.hexn(WOOL_D), K.hstep(0.62, 0.9, K.worley(P, 9.0, 4)) * 0.9)                     # curly wool cells
        col = K.mix(col, K.hexn(WOOL_D), K.hstep(0.55, 0.85, K.vnoise(P, 7.0, 4) * 0.5 + 0.5) * 0.4)      # wool shading
        legs = mm['leg_FL'] + mm['leg_FR'] + mm['leg_BL'] + mm['leg_BR']
        col = K.mix(col, K.hexn(FACE), legs * 0.9)
        col = K.mix(col, K.hexn(HOOF), legs * K.hstep(0.08, 0.03, z))
        face = mm['head'] * K.hstep(hc[1] + hr * 0.05, hc[1] + hr * 0.4, y)
        col = K.mix(col, K.hexn(FACE), face * 0.95)
        col = K.mix(col, K.hexn(WOOL), mm['head'] * (1 - face) * 0.9)   # woolly poll
        col = K.mix(col, K.hexn(WOOL), mm['neck'] * 0.9)                 # woolly neck
        return col
    for (ob, bone, tag) in objs:
        if tag == 'body':
            K.paint(ob, body)
        elif tag == 'face':
            K.paint(ob, lambda P: K.hexn(FACE))
        elif tag == 'eye':
            K.paint(ob, lambda P: K.hexn('#120c08'))
        elif tag == 'wool':
            K.paint(ob, lambda P: K.mix(K.hexn(WOOL), K.hexn(WOOL_D), K.hstep(0.5, 0.8, K.vnoise(P, 10.0, 1) * 0.5 + 0.5) * 0.6))
        elif tag == 'skin':
            K.paint(ob, lambda P: K.mix(K.hexn(SKIN), K.hexn('#5a3a1c'), K.hstep(0.3, 0.7, K.vnoise(P, 12.0, 3) * 0.5 + 0.5) * 0.5))
        elif tag == 'strap':
            K.paint(ob, lambda P: K.hexn('#3a2414'))
    rig, meshes = K.finalize(objs, bones, mats, {'vc': ('sheep_body', 1250), 'emit': ('sheep_eyes', None)})
    return rig, meshes


if __name__ == '__main__':
    K.run(build, __file__, 'sheep.glb')
