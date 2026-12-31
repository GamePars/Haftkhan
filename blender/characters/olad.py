"""Olad, young border lord (اولاد، سرایندهٔ مرز): steel scale mail, conical helmet with a plume and nose guard,
bracers, a small round shield, and a lasso (کمند) in the right hand. 2.2 m. Rest pose: standing, arms hanging,
the lasso hanging from the right hand. animateOlad(O, dt, {swing}) twirls it."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import common as K
import numpy as np
from mathutils import Vector

SKIN, SKIN_D = '#e6b48c', '#c89060'
STEEL, STEEL_D, LEATHER, BOOT = '#c0ccd8', '#262a32', '#5a3a22', '#2a1a12'
ROPE, ROPE_D, GOLD, PLUME = '#c8a060', '#8a6a34', '#d8a840', '#b0242a'


def build():
    K.reset()
    mats = {'vc': K.material('VC', vc=True), 'metal': K.material('VC_metal', vc=True, metallic=0.8, roughness=0.4), 'emit': K.material('emit_eye', color='#2a1a10', emit='#000000', emit_strength=0.0)}
    spec = dict(height=2.2, bulk=dict(torso=1.05, arm=1.0, leg=1.0), head_scale=1.0, belly=1.0, jaw=1.1, jawbone=True, voxel=0.022, target=3300, leg_len=1.0)
    H = K.humanoid(mats, spec)
    J, hc, S, HS = H['J'], H['head_c'], H['S'], H['J']['HS']
    objs = list(H['objs'])
    hx, hy, hz = hc
    bones = list(H['bones'])
    wr = (0.19 * 1.05 * S + 0.06 * 1.0 * S, 0.03 * S, J['wrist_z'])   # right wrist
    wl = (-wr[0], wr[1], wr[2])
    # ---- conical helmet with a brim, nose guard, spike and a red plume
    bones.append(('plume', (hx, hy - 0.03 * S, hz + 0.26 * S), (hx, hy - 0.03 * S, hz + 0.5 * S), 'head'))
    m = K.M()
    m.lathe([(0.0, 0.24 * S), (0.06 * S, 0.21 * S), (0.12 * S, 0.13 * S), (0.16 * S, 0.04 * S), (0.17 * S, 0.0), (0.165 * S, -0.012 * S), (0.135 * S, -0.012 * S), (0.13 * S, 0.0), (0.13 * S, -0.03 * S), (0.12 * S, -0.035 * S)], seg=16, c=(hx, hy - 0.02 * S, hz + 0.05 * S), scale=(1.0, 1.1, 1.0))
    m.sweep([(hx, hy + 0.125 * S, hz + 0.08 * S, 0.028 * S, 0.012 * S), (hx, hy + 0.145 * S, hz - 0.02 * S, 0.03 * S, 0.012 * S), (hx, hy + 0.15 * S, hz - 0.11 * S, 0.018 * S, 0.01 * S)], sections=6, steps=2)   # nose guard
    objs.append((m.obj('helmet', mats['metal']), 'head', 'steel'))
    m = K.M()
    m.sweep([(hx, hy - 0.03 * S, hz + 0.26 * S, 0.03 * S, 0.02 * S), (hx, hy - 0.07 * S, hz + 0.36 * S, 0.06 * S, 0.03 * S), (hx, hy - 0.1 * S, hz + 0.48 * S, 0.05 * S, 0.02 * S), (hx, hy - 0.08 * S, hz + 0.58 * S, 0.006 * S, 0.004 * S)], sections=8, steps=2)
    objs.append((m.obj('plume', mats['vc']), 'plume', 'plume'))
    # ---- eyes (dark) + brows
    for sx, nm in ((-1, 'L'), (1, 'R')):
        m = K.M()
        m.ball((hx + sx * 0.04 * S, hy + 0.098 * S, hz - 0.005 * S), 0.022 * S, seg=10, ring=6)
        objs.append((m.obj('eye_' + nm, mats['emit']), 'head', 'eye'))
    m = K.M()
    for sx in (-1, 1):
        m.sweep([(hx + sx * 0.015 * S, hy + 0.1 * S, hz + 0.04 * S, 0.016 * S, 0.008 * S), (hx + sx * 0.06 * S, hy + 0.095 * S, hz + 0.045 * S, 0.014 * S, 0.008 * S)], sections=6, steps=1)
    objs.append((m.obj('brows', mats['vc']), 'head', 'hair'))
    # ---- bracers, belt with a gold buckle, a round shield strapped to the left forearm
    m = K.M()
    for sx, w in ((-1, wl), (1, wr)):
        m.lathe([(0.062 * S, -0.07 * S), (0.066 * S, 0.0), (0.06 * S, 0.07 * S), (0.05 * S, 0.072 * S), (0.05 * S, -0.072 * S)], seg=12, c=(w[0], w[1], w[2] + 0.075 * S))
    m.lathe([(0.15 * S, -0.035 * S), (0.16 * S, 0.0), (0.15 * S, 0.035 * S), (0.14 * S, 0.038 * S), (0.14 * S, -0.038 * S)], seg=16, c=(0, 0, J['hip'] + 0.03 * S), scale=(1.0, 0.78, 1.0))
    objs.append((m.obj('ironwork', mats['metal']), 'body', 'bronze'))
    m = K.M()
    m.lathe([(0.0, 0.03 * S), (0.06 * S, 0.025 * S), (0.11 * S, 0.0), (0.11 * S, -0.015 * S), (0.0, -0.02 * S)], seg=14, c=(wl[0] - 0.07 * S, wl[1], wl[2] + 0.16 * S), rot=(math.pi / 2, 0, 0.25))
    objs.append((m.obj('shield', mats['metal']), 'arm_L_fore', 'shield'))
    m = K.M()
    m.ell((0, 0.1 * S, J['hip'] + 0.03 * S), (0.04 * S, 0.015 * S, 0.035 * S))
    objs.append((m.obj('buckle', mats['metal']), 'body', 'gold'))
    # ---- lasso: honda at the hand, a standing part, and a big loop (bone 'lasso' under the right forearm)
    bones.append(('lasso', wr, (wr[0], wr[1], wr[2] - 0.3 * S), 'arm_R_fore'))
    m = K.M()
    c = Vector((wr[0] + 0.1 * S, wr[1] + 0.28 * S, wr[2] - 0.52 * S))
    v = Vector((0, 0.55, 0.84)).normalized()
    r = 0.26 * S
    ring = [c + Vector((math.cos(a) * r, 0, 0)) + v * (math.sin(a) * r) for a in [k * 2 * math.pi / 20 for k in range(21)]]
    m.sweep([(p.x, p.y, p.z, 0.012 * S, 0.012 * S) for p in ring], sections=5, steps=1, cap0=True, cap1=True)
    top = c + v * r
    m.sweep([(wr[0], wr[1], wr[2] - 0.04 * S, 0.012 * S, 0.012 * S), (wr[0] + 0.03 * S, wr[1] + 0.1 * S, wr[2] - 0.16 * S, 0.012 * S, 0.012 * S), (top.x - 0.04 * S, top.y - 0.05 * S, top.z + 0.1 * S, 0.012 * S, 0.012 * S), (top.x, top.y, top.z, 0.012 * S, 0.012 * S)], sections=5, steps=2)
    objs.append((m.obj('lasso', mats['vc']), 'lasso', 'rope'))

    # ---- weights
    K.humanoid_weights(objs[0][0], H['masks'])
    K.rigid_all(objs)

    # ---- paint
    def scales(col, mask, P, row_h=0.14 * S, col_w=0.18 * S, light=STEEL, dark=STEEL_D):
        x, z = P[:, 0], P[:, 2]
        row = z / row_h + 0.5
        sr = np.sin(row * math.pi) * 0.5 + 0.5
        sc = np.abs(np.sin((x / col_w + (np.floor(row) % 2) * 0.5) * math.pi))
        edge = np.minimum(sr, sc) ** 0.6
        col = K.mix(col, K.hexn(dark), mask * (1 - edge))
        return K.mix(col, K.hexn(light), mask * edge)
    def body(P):
        mm = H['masks'](P)
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        col = np.repeat(np.array([K.hexn(SKIN)]), len(P), axis=0)
        col = K.mix(col, K.hexn(SKIN_D), (K.vnoise(P, 2.5, 4) * 0.5 + 0.5) * 0.3)
        col = col * (0.78 + 0.22 * K.hstep(0.1 * S, 2.0 * S, z))[:, None]
        mail = mm['torso'] * (1 - K.hstep(J['sh'] - 0.12 * S, J['sh'] - 0.05 * S, z)) * K.hstep(J['hip'] - 0.25 * S, J['hip'] - 0.18 * S, z) * (1 - mm['arm'])
        mail = np.maximum(mail, mm['hips'] * (1 - mm['arm']) * K.hstep(J['hip'] - 0.5 * S, J['hip'] - 0.42 * S, z) * 0.9)   # mail skirt
        col = scales(col, mail, P)
        col = K.mix(col, K.hexn(LEATHER), mm['torso'] * (1 - mail) * 0.6 + mm['hips'] * (1 - mail) * K.hstep(J['hip'] - 0.2 * S, J['hip'] - 0.3 * S, z))
        col = K.mix(col, K.hexn(LEATHER), mm['leg'] * (1 - mm['boot']) * 0.85)
        col = K.mix(col, K.hexn(BOOT), mm['boot'])
        return col
    for (ob, bone, tag) in objs:
        if tag == 'body':
            K.paint(ob, body)
        elif tag == 'steel':
            K.paint(ob, lambda P: K.mix(K.hexn(STEEL), K.hexn('#5a5e66'), K.hstep(0.3, 0.7, K.vnoise(P, 3, 6) * 0.5 + 0.5) * 0.6))
        elif tag == 'bronze':
            K.paint(ob, lambda P: K.mix(K.hexn('#6a5a3a'), K.hexn('#3a2a14'), K.hstep(0.3, 0.7, K.vnoise(P, 4, 8) * 0.5 + 0.5) * 0.5))
        elif tag == 'gold':
            K.paint(ob, lambda P: K.hexn(GOLD))
        elif tag == 'shield':
            scx, scz = wl[0] - 0.07 * S, wl[2] + 0.16 * S
            K.paint(ob, lambda P: (lambda rr: K.mix(K.mix(K.hexn('#8a5a2a'), K.hexn(GOLD), 1 - K.hstep(0.028 * S, 0.04 * S, rr)), K.hexn(STEEL), K.hstep(0.09 * S, 0.1 * S, rr)))(np.hypot(P[:, 0] - scx, P[:, 2] - scz)))
        elif tag == 'plume':
            K.paint(ob, lambda P: K.mix(K.hexn(PLUME), K.hexn('#6a1418'), K.hstep(0.3, 0.7, K.vnoise(P * np.array([[6, 6, 2]]), 1, 3) * 0.5 + 0.5)))
        elif tag == 'hair':
            K.paint(ob, lambda P: K.hexn('#3a2414'))
        elif tag == 'eye':
            K.paint(ob, lambda P: K.hexn('#120c08'))
        elif tag == 'rope':
            K.paint(ob, lambda P: K.mix(K.hexn(ROPE), K.hexn(ROPE_D), K.hstep(0.4, 0.6, np.sin((P[:, 0] + P[:, 1] + P[:, 2]) * 60.0) * 0.5 + 0.5)))
    rig, meshes = K.finalize(objs, bones, mats, {'vc': ('olad_body', 4200), 'metal': ('olad_metal', 750), 'emit': ('olad_eyes', None)})
    return rig, meshes


if __name__ == '__main__':
    K.run(build, __file__, 'olad.glb')
