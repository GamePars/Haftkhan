"""Div soldier (charger in khan 6): red-black skin, small horned helmet, glowing eyes, stone-headed club.
2.2 m. Rest pose: standing, arms hanging, club in the right hand. animateSoldier(S, dt, {run})."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import common as K
import numpy as np
from mathutils import Vector

RED, RED_D, BLACK, BLACK_HI = '#9c2418', '#6a160e', '#1a0d0d', '#2a1a1a'
IRON, IRON_D, STONE, WOOD = '#3a3e46', '#1e2128', '#6e7078', '#4a3018'


def build():
    K.reset()
    mats = {'vc': K.material('VC', vc=True), 'metal': K.material('VC_metal', vc=True, metallic=0.8, roughness=0.4), 'emit': K.material('emit_eye', color='#ff6a3a', emit='#ff4a20', emit_strength=2.5)}
    spec = dict(height=2.2, bulk=dict(torso=1.22, arm=1.25, leg=1.1), head_scale=1.15, belly=1.05, jaw=1.25, jawbone=True, voxel=0.035, target=1500, leg_len=0.95)
    H = K.humanoid(mats, spec)
    J, hc, S, HS = H['J'], H['head_c'], H['S'], H['J']['HS']
    objs = list(H['objs'])
    hx, hy, hz = hc
    bones = list(H['bones'])
    wr = (0.19 * 1.22 * S + 0.06 * 1.25 * S, 0.03 * S, J['wrist_z'])   # right wrist
    # ---- horned helmet: dome, brow band, two small horns
    m = K.M()
    m.lathe([(0.0, 0.17 * HS * S), (0.07 * HS * S, 0.16 * HS * S), (0.12 * HS * S, 0.12 * HS * S), (0.15 * HS * S, 0.06 * HS * S), (0.16 * HS * S, 0.0), (0.15 * HS * S, -0.012 * S)], seg=14, c=(hx, hy - 0.02 * S, hz + 0.05 * S), scale=(1.0, 1.08, 1.0))
    for sx in (-1, 1):
        m.sweep([(hx + sx * 0.1 * S, hy - 0.02 * S, hz + 0.14 * S, 0.035 * S, 0.035 * S), (hx + sx * 0.18 * S, hy - 0.03 * S, hz + 0.2 * S, 0.024 * S, 0.024 * S), (hx + sx * 0.22 * S, hy - 0.02 * S, hz + 0.27 * S, 0.006 * S, 0.006 * S)], sections=7, steps=2)
    objs.append((m.obj('helmet', mats['metal']), 'head', 'iron'))
    # ---- eyes, fangs
    for sx, nm in ((-1, 'L'), (1, 'R')):
        m = K.M()
        m.ball((hx + sx * 0.052 * HS * S, hy + 0.098 * HS * S, hz - 0.005 * S), 0.028 * S, seg=10, ring=6)
        objs.append((m.obj('eye_' + nm, mats['emit']), 'head', 'eye'))
    m = K.M()
    for sx in (-1, 1):
        m.cyl((hx + sx * 0.055 * S, hy + 0.12 * S, hz - 0.1 * S), (hx + sx * 0.06 * S, hy + 0.135 * S, hz - 0.04 * S), 0.018 * S, 0.004 * S, seg=6)
    objs.append((m.obj('fangs', mats['vc']), 'jaw', 'fang'))
    # ---- belt (metal ring) + club (wood shaft + stone head), club bone under the right forearm
    m = K.M()
    m.lathe([(0.17 * S, -0.04 * S), (0.18 * S, 0.0), (0.17 * S, 0.04 * S), (0.155 * S, 0.045 * S), (0.155 * S, -0.045 * S)], seg=12, c=(0, 0, J['hip'] + 0.02 * S), scale=(1.0, 0.75, 1.0))
    objs.append((m.obj('belt', mats['metal']), 'body', 'iron'))
    bones.append(('club', wr, (wr[0], wr[1], wr[2] + 0.3 * S), 'arm_R_fore'))
    m = K.M()
    m.cyl((wr[0], wr[1], wr[2] - 0.4 * S), (wr[0], wr[1], wr[2] + 0.7 * S), 0.032 * S, 0.03 * S, seg=8)
    objs.append((m.obj('club_shaft', mats['vc']), 'club', 'wood'))
    m = K.M()
    top = wr[2] + 0.7 * S
    m.lathe([(0.0, 0.2 * S), (0.09 * S, 0.16 * S), (0.13 * S, 0.06 * S), (0.115 * S, -0.06 * S), (0.06 * S, -0.1 * S), (0.0, -0.1 * S)], seg=10, c=(wr[0], wr[1], top), scale=(1.15, 0.85, 1.0))
    objs.append((m.obj('club_head', mats['vc']), 'club', 'stone'))

    # ---- weights
    K.humanoid_weights(objs[0][0], H['masks'])
    K.rigid_all(objs)

    # ---- paint
    def body(P):
        mm = H['masks'](P)
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        col = np.repeat(np.array([K.hexn(RED)]), len(P), axis=0)
        col = K.mix(col, K.hexn(RED_D), (K.vnoise(P, 2.5, 4) * 0.5 + 0.5) * 0.35)
        back = K.hstep(-0.02 * S, -0.12 * S, y)                                           # back / limbs black
        limbs = K.hstep(J['hip'] + 0.02 * S, J['hip'] - 0.1 * S, z) * 0.8
        col = K.mix(col, K.hexn(BLACK), np.clip(back * 0.85 + limbs, 0, 1) * 0.9)
        col = K.mix(col, K.hexn(BLACK_HI), (K.vnoise(P, 3.0, 7) * 0.5 + 0.5) * 0.25)
        col = K.mix(col, K.hexn('#0a0505'), mm['boot'])
        col = K.mix(col, K.hexn('#2a0a08'), mm['hips'] * 0.7)
        return col
    for (ob, bone, tag) in objs:
        if tag == 'body':
            K.paint(ob, body)
        elif tag == 'iron':
            K.paint(ob, lambda P: K.mix(K.hexn(IRON), K.hexn(IRON_D), K.hstep(0.3, 0.7, K.vnoise(P, 3, 6) * 0.5 + 0.5) * 0.7))
        elif tag == 'fang':
            K.paint(ob, lambda P: K.hexn('#f1e8d8'))
        elif tag == 'wood':
            K.paint(ob, lambda P: K.mix(K.hexn(WOOD), K.hexn('#2a180c'), K.hstep(0.3, 0.7, K.vnoise(P * np.array([[2, 2, 12]]), 1, 5) * 0.5 + 0.5) * 0.6))
        elif tag == 'stone':
            K.paint(ob, lambda P: K.mix(K.hexn(STONE), K.hexn('#3a3c40'), K.hstep(0.3, 0.7, K.vnoise(P, 8, 9) * 0.5 + 0.5) * 0.7))
    rig, meshes = K.finalize(objs, bones, mats, {'vc': ('soldier_body', 1900), 'metal': ('soldier_metal', 300), 'emit': ('soldier_eyes', None)})
    return rig, meshes


if __name__ == '__main__':
    K.run(build, __file__, 'soldier.glb')
