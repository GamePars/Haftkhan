"""Div Sepid — «به رنگ شب، چون شیر موی» (black as night, with a lion's mane): 3.8 m, iron helmet, glowing eyes,
fangs, millstone club. Rest pose: standing, arms hanging. Run via K.run()."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import common as K
import numpy as np
from mathutils import Vector

SKIN, SKIN_HI, MANE = '#15121a', '#2b2432', '#e9e2d6'
IRON, IRON_D, GOLD = '#4a505a', '#2a2e36', '#c9962a'
KILT, FOOT, EYE, FANG = '#5a1a1a', '#2a2528', '#ffb347', '#f1e8d8'
STONE = '#8d8f94'


def build():
    K.reset()
    mats = {'vc': K.material('VC', vc=True), 'metal': K.material('VC_metal', vc=True, metallic=0.85, roughness=0.35), 'emit': K.material('emit_eye', color='#ffb347', emit='#ffa030', emit_strength=2.5)}
    spec = dict(height=3.8, bulk=dict(torso=1.36, arm=1.42, leg=1.3), head_scale=1.2, belly=1.15, jaw=1.3, jawbone=True, voxel=0.03, target=4400, leg_len=0.92)
    H = K.humanoid(mats, spec)
    J, hc, S, HS = H['J'], H['head_c'], H['S'], H['J']['HS']
    objs = list(H['objs'])
    hx, hy, hz = hc
    bones = list(H['bones'])
    wr = (0.19 * 1.36 * S + 0.06 * 1.42 * S, 0.03 * S, J['wrist_z'])   # right wrist (x, y, z)
    ex, ey, ez = J['elbow']

    # ---- lion mane «چون شیر موی»: a thick fluted ruff around the neck, long locks over the back and shoulders,
    #      short sideburns in front (no bib on the chest)
    bones.append(('mane', hc, (hx, hy, hz + 0.3 * S), 'head'))
    m = K.M()
    nz = hz - 0.3 * S                                      # collar at the neck base (below the chin: no bib)
    r0 = 0.15 * HS * S
    m.sweep([(0, hy - 0.02 * S, nz + 0.04 * S, r0 * 1.05, r0 * 1.25), (0, hy - 0.02 * S, nz - 0.08 * S, r0 * 1.25, r0 * 1.5), (0, hy - 0.01 * S, nz - 0.18 * S, r0 * 1.4, r0 * 1.75)],
            sections=24, steps=2, cap0=False, cap1=False, shape=lambda a, t: (1.0 - 0.5 * max(0.0, math.sin(a))) * (1.0 + 0.16 * math.sin(13 * a + 2 * t) * (0.3 + 0.7 * t)))   # thin at the front: no bib on the chest
    objs.append((m.obj('mane_ruff', mats['vc']), 'mane', 'mane'))
    for i in range(11):                                   # back half of the head, falling over the shoulders
        ang = math.radians(100 + i * 16)
        d = Vector((math.sin(ang) * 0.35, -0.4 * math.cos(ang) - 0.25, -0.85)).normalized()
        start = Vector((math.sin(ang) * r0 * 1.15, hy - 0.02 * S + math.cos(ang) * r0 * 0.95, nz - 0.1 * S))
        ln = (0.30 + 0.06 * math.sin(i * 2.3)) * S
        m = K.M()
        m.sweep([(start.x, start.y, start.z, 0.075 * S, 0.055 * S), (start.x + d.x * ln * 0.5, start.y + d.y * ln * 0.4, start.z - ln * 0.5, 0.09 * S, 0.055 * S),
                 (start.x + d.x * ln * 0.9, start.y + d.y * ln * 0.8, start.z - ln * 0.95, 0.05 * S, 0.03 * S), (start.x + d.x * ln, start.y + d.y * ln, start.z - ln * 1.15, 0.012 * S, 0.008 * S)], sections=7, steps=2)
        objs.append((m.obj('mane%d' % i, mats['vc']), 'mane', 'mane'))
    for sx in (-1, 1):                                   # sideburns in front of the ears, down to the jaw
        m = K.M()
        m.sweep([(hx + sx * 0.12 * HS * S, hy - 0.01 * S, hz + 0.03 * S, 0.04 * S, 0.03 * S), (hx + sx * 0.14 * HS * S, hy - 0.01 * S, hz - 0.08 * S, 0.05 * S, 0.035 * S),
                 (hx + sx * 0.13 * HS * S, hy - 0.03 * S, hz - 0.16 * S, 0.012 * S, 0.008 * S)], sections=7, steps=2)
        objs.append((m.obj('manefront%d' % (sx + 1), mats['vc']), 'mane', 'mane'))
    m = K.M()   # hair cap between the mane and the helmet
    m.lathe([(0.0, 0.14 * HS * S), (0.07 * HS * S, 0.13 * HS * S), (0.115 * HS * S, 0.09 * HS * S), (0.135 * HS * S, 0.04 * HS * S), (0.14 * HS * S, 0.0), (0.13 * HS * S, -0.01 * S)], seg=18, c=(hx, hy - 0.02 * S, hz + 0.02 * S), scale=(1.0, 1.1, 1.0))
    objs.append((m.obj('haircap', mats['vc']), 'head', 'mane'))
    # ---- iron helmet: dome + brow band + nose guard + spike
    m = K.M()
    m.lathe([(0.0, 0.17 * HS * S), (0.06 * HS * S, 0.165 * HS * S), (0.105 * HS * S, 0.135 * HS * S), (0.135 * HS * S, 0.085 * HS * S), (0.15 * HS * S, 0.035 * HS * S), (0.155 * HS * S, -0.005 * S), (0.145 * HS * S, -0.01 * S)], seg=18, c=(hx, hy - 0.02 * S, hz + 0.045 * S), scale=(1.0, 1.08, 1.0))
    m.sweep([(hx, hy + 0.13 * S, hz + 0.06 * S, 0.03 * S, 0.012 * S), (hx, hy + 0.15 * S, hz - 0.02 * S, 0.032 * S, 0.012 * S), (hx, hy + 0.155 * S, hz - 0.10 * S, 0.02 * S, 0.01 * S)], sections=6, steps=2)   # nose guard
    m.sweep([(hx, hy - 0.02 * S, hz + 0.2 * S, 0.035 * S, 0.035 * S), (hx, hy - 0.03 * S, hz + 0.33 * S, 0.012 * S, 0.012 * S)], sections=8, steps=2)   # spike
    objs.append((m.obj('helmet', mats['metal']), 'head', 'iron'))
    m = K.M()
    m.lathe([(0.157 * HS * S, -0.02 * S), (0.162 * HS * S, 0.0), (0.157 * HS * S, 0.025 * S), (0.147 * HS * S, 0.03 * S), (0.147 * HS * S, -0.025 * S)], seg=18, c=(hx, hy - 0.02 * S, hz + 0.045 * S), scale=(1.0, 1.08, 1.0))
    objs.append((m.obj('helmband', mats['metal']), 'head', 'gold'))
    # ---- eyes (emissive), brows, fangs
    for sx, nm in ((-1, 'L'), (1, 'R')):
        m = K.M()
        m.ball((hx + sx * 0.052 * HS * S, hy + 0.098 * HS * S, hz - 0.005 * S), 0.03 * S, seg=12, ring=8)
        objs.append((m.obj('eye_' + nm, mats['emit']), 'head', 'eye'))
        m = K.M()
        m.sweep([(hx + sx * 0.015 * S, hy + 0.105 * HS * S, hz + 0.045 * S, 0.02 * S, 0.012 * S), (hx + sx * 0.055 * S, hy + 0.112 * HS * S, hz + 0.055 * S, 0.02 * S, 0.012 * S), (hx + sx * 0.095 * S, hy + 0.085 * HS * S, hz + 0.045 * S, 0.008 * S, 0.005 * S)], sections=7, steps=2)
        objs.append((m.obj('brow_' + nm, mats['vc']), 'head', 'mane'))
    m = K.M()   # lower fangs (jaw) + upper tusks (head)
    for sx in (-1, 1):
        m.cyl((hx + sx * 0.06 * S, hy + 0.12 * S, hz - 0.11 * S), (hx + sx * 0.065 * S, hy + 0.135 * S, hz - 0.04 * S), 0.02 * S, 0.004 * S, seg=7)
    objs.append((m.obj('fangs_low', mats['vc']), 'jaw', 'fang'))
    m = K.M()
    for sx in (-1, 1):
        m.cyl((hx + sx * 0.045 * S, hy + 0.13 * S, hz - 0.045 * S), (hx + sx * 0.05 * S, hy + 0.145 * S, hz - 0.085 * S), 0.016 * S, 0.003 * S, seg=7)
    objs.append((m.obj('fangs_up', mats['vc']), 'head', 'fang'))
    # ---- iron belt, wrist bangles, anklets (metal)
    m = K.M()
    m.lathe([(0.175 * S, -0.05 * S), (0.185 * S, 0.0), (0.175 * S, 0.05 * S), (0.16 * S, 0.06 * S), (0.16 * S, -0.06 * S)], seg=18, c=(0, 0, J['hip'] + 0.02 * S), scale=(1.0, 0.75, 1.0))
    m.ell((0, 0.12 * S, J['hip'] + 0.02 * S), (0.06 * S, 0.02 * S, 0.05 * S))
    for sx in (-1, 1):
        m.lathe([(0.055 * S, -0.05 * S), (0.058 * S, 0.0), (0.052 * S, 0.05 * S), (0.046 * S, 0.052 * S), (0.046 * S, -0.052 * S)], seg=12, c=(sx * wr[0], wr[1], J['wrist_z'] + 0.07 * S))
        x = sx * 0.105 * 1.3 * S
        m.lathe([(0.052 * S, -0.04 * S), (0.055 * S, 0.0), (0.05 * S, 0.04 * S), (0.044 * S, 0.042 * S), (0.044 * S, -0.042 * S)], seg=12, c=(x, 0.0, J['ank'] + 0.14 * S))
    objs.append((m.obj('ironwork', mats['metal']), 'body', 'iron'))
    # ---- millstone club: wooden shaft + stone ring with a carved hole (held in the right hand, head up)
    bones.append(('club', wr, (wr[0], wr[1], wr[2] + 0.3 * S), 'arm_R_fore'))
    top = wr[2] + 0.62 * S                               # disc centre
    m = K.M()
    m.cyl((wr[0], wr[1], wr[2] - 0.55 * S), (wr[0], wr[1], wr[2] + 1.0 * S), 0.035 * S, 0.03 * S, seg=10)
    objs.append((m.obj('club_shaft', mats['vc']), 'club', 'wood'))
    m = K.M()
    m.lathe([(0.055 * S, -0.07 * S), (0.26 * S, -0.07 * S), (0.3 * S, -0.045 * S), (0.3 * S, 0.045 * S), (0.26 * S, 0.07 * S), (0.055 * S, 0.07 * S), (0.055 * S, -0.07 * S)],
            seg=22, c=(wr[0], wr[1], top), rot=(math.pi / 2, 0, 0))   # ring plane = XZ (face-on from the front), shaft through the hole
    objs.append((m.obj('millstone', mats['vc']), 'club', 'stone'))
    # ---- tail: thin, with a black tuft (2 bones)
    tz = J['hip'] - 0.05 * S
    t0 = (0, -0.12 * S, tz); t1 = (0, -0.42 * S, tz - 0.45 * S); t2 = (0, -0.62 * S, 0.16 * S)
    bones += [('tail_1', t0, t1, 'body'), ('tail_2', t1, t2, 'tail_1')]
    m = K.M()
    m.sweep([(t0[0], t0[1], t0[2], 0.05 * S, 0.05 * S), (t1[0], t1[1], t1[2], 0.04 * S, 0.04 * S), (t2[0], t2[1], t2[2], 0.03 * S, 0.03 * S)], sections=8, steps=2)
    objs.append((m.obj('tail', mats['vc']), None, 'tail'))
    m = K.M()
    m.ell((t2[0], t2[1] - 0.06 * S, t2[2] + 0.08 * S), (0.07 * S, 0.07 * S, 0.14 * S))
    objs.append((m.obj('tailtuft', mats['vc']), 'tail_2', 'mane'))

    # ---- weights
    K.humanoid_weights(objs[0][0], H['masks'])
    for (ob, bone, tag) in objs[1:]:
        if bone:
            K.rigid(ob, bone)
    def wtail(P):
        y = P[:, 1]
        return {'tail_1': 1 - K.hstep(-0.45 * S, -0.55 * S, -y), 'tail_2': K.hstep(-0.45 * S, -0.55 * S, -y)}
    K.weight(objs[-2][0], wtail)

    # ---- paint
    def body(P):
        mm = H['masks'](P)
        col = np.repeat(np.array([K.hexn(SKIN)]), len(P), axis=0)
        n = K.vnoise(P, 2.2, 4) * 0.5 + 0.5
        col = K.mix(col, K.hexn(SKIN_HI), n * 0.35)
        belly = mm['torso'] * K.hstep(-0.02, 0.1, P[:, 1]) * K.hstep(J['hip'] + 0.3 * S, J['hip'], P[:, 2])
        col = K.mix(col, K.hexn('#241d2c'), belly * 0.6)
        kilt = (P[:, 2] < J['hip'] + 0.02 * S) * (P[:, 2] > J['hip'] - 0.55 * S) * (1 - mm['arm'] - mm['hand'])
        col = K.mix(col, K.hexn(KILT), kilt)
        col = K.mix(col, K.hexn(KILT), K.rosettes(P, 1.0 / S, 0.4, seed=8) * kilt * 0.5)
        col = K.mix(col, K.hexn(FOOT), mm['boot'])
        return col
    for (ob, bone, tag) in objs:
        n = ob.name
        if tag == 'body':
            K.paint(ob, body)
        elif tag == 'mane':
            K.paint(ob, lambda P: K.mix(K.hexn(MANE), K.hexn('#b8b0a4'), K.hstep(0.5, 0.9, K.vnoise(P * np.array([[3, 3, 1]]), 1, 3) * 0.5 + 0.5) * 0.5))
        elif tag == 'iron':
            K.paint(ob, lambda P: K.mix(K.hexn(IRON), K.hexn(IRON_D), K.hstep(0.3, 0.7, K.vnoise(P, 3, 6) * 0.5 + 0.5) * 0.7))
        elif tag == 'gold':
            K.paint(ob, lambda P: K.hexn(GOLD))
        elif tag == 'wood':
            K.paint(ob, lambda P: K.mix(K.hexn('#5a3a22'), K.hexn('#2a180c'), K.hstep(0.3, 0.7, K.vnoise(P * np.array([[2, 2, 12]]), 1, 5) * 0.5 + 0.5) * 0.6))
        elif tag == 'stone':
            def stone(P):
                col = K.mix(K.hexn(STONE), K.hexn('#5a5c60'), K.hstep(0.3, 0.7, K.vnoise(P, 6, 9) * 0.5 + 0.5) * 0.7)
                ang = np.arctan2(P[:, 2] - top, P[:, 0] - wr[0])
                rad = np.hypot(P[:, 2] - top, P[:, 0] - wr[0])
                groove = np.clip((np.abs(np.sin(ang * 9)) - 0.75) / 0.25, 0, 1) * K.hstep(0.09 * S, 0.12 * S, rad)   # radial dressing grooves
                ring = K.hstep(0.2 * S, 0.17 * S, rad) * K.hstep(0.14 * S, 0.17 * S, rad)
                return K.mix(K.mix(col, K.hexn('#3a3c40'), np.maximum(groove, ring) * 0.8), K.hexn('#2a2c30'), 1 - K.hstep(0.06 * S, 0.085 * S, rad))
            K.paint(ob, stone)
        elif tag == 'fang':
            K.paint(ob, lambda P: K.hexn(FANG))
    rig = K.armature('rig', bones)
    all_objs = [o for (o, _, _) in objs]
    K.bind(all_objs, rig)
    K.upright(rig)
    is_m = lambda o: o.data.materials[0] is mats['metal']
    vc = [o for (o, _, _) in objs if o.data.materials[0] is mats['vc']]
    mt = [o for (o, _, _) in objs if is_m(o)]
    em = [o for (o, _, _) in objs if o.data.materials[0] is mats['emit']]
    skin = K.merge(vc, 'div_body', target=6450)
    metal = K.merge(mt, 'div_metal', target=1200)
    eyes = K.merge(em, 'div_eyes')
    for ob in (skin, metal, eyes):
        if not any(m.type == 'ARMATURE' for m in ob.modifiers):
            md = ob.modifiers.new('Armature', 'ARMATURE'); md.object = rig; ob.parent = rig
    return rig, [skin, metal, eyes]


if __name__ == '__main__':
    K.run(build, __file__, 'div_sepid.glb')
