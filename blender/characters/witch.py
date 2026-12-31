"""زنِ جادو (the witch) — two forms on one rig in one file:
  form_fair — the beauty: violet-teal silk robes, gold jewels and tiara, long dark hair, glowing orb in the right hand;
  form_hag  — the aged crone: greenish skin, hooked nose, hump, dark robe, straggly grey hair.
2.4 m. Rest pose: standing, arms hanging. Bones: root, body, head, jaw, hair_1..2, arm_L/R_upper/fore, veil_1..3 (train)."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import common as K
import numpy as np
from mathutils import Vector

SPEC = dict(height=2.4, bulk=dict(torso=1.0, arm=0.85, leg=0.8), head_scale=1.0, belly=1.0, jaw=0.9, jawbone=True, voxel=0.025, target=1500, bare=True)
FAIR = dict(skin='#f7dcc6', skin_d='#e0b89c', robe='#7a4cc8', robe_2='#2aa8a0', hem='#b08ae8', hair='#1a1230', hair_d='#0a0616', lip='#c03858', metal='#e8c050')
HAG = dict(skin='#8a9a78', skin_d='#5e6c52', robe='#3a1a40', robe_2='#4a2238', hem='#2a1030', hair='#d0ccc4', hair_d='#908880', lip='#4a3a3a', metal='#8a8070')


def form(mats, kind):
    """build one form; returns objs [(ob, bone, tag)] and the humanoid dict."""
    C = FAIR if kind == 'fair' else HAG
    H = K.humanoid(mats, SPEC)
    J, hc, S, HS = H['J'], H['head_c'], H['S'], H['J']['HS']
    hx, hy, hz = hc
    objs = list(H['objs'])
    m = K.M()
    # ---- robe: fluted silk from the waist to the ground (bone body); the train is a separate curtain
    top = J['hip'] + 0.12 * S
    hem_r = (0.5 if kind == 'fair' else 0.46) * S
    m.sweep([(0, 0, 0.025, hem_r * 0.9, hem_r * 0.95), (0, -0.02 * S, 0.3 * S, hem_r * 0.98, hem_r * 1.02), (0, -0.01 * S, 0.62 * S, hem_r * 0.72, hem_r * 0.75),
             (0, 0.0, 0.9 * S, hem_r * 0.5, hem_r * 0.5), (0, 0.0, top, 0.16 * S, 0.13 * S)], sections=28, steps=2, cap0=False, cap1=False,
            shape=lambda a, t: 1.0 + (0.11 if kind == 'fair' else 0.14) * math.sin(14 * a) * (1 - t) + 0.03 * math.sin(5 * a + 3 * t))
    objs.append((m.obj('robe', mats['vc']), 'body', 'robe'))
    # ---- train (veil_1..3): a curtain on the ground behind the robe
    m = K.M()
    rows = []
    for i in range(8):
        t = i / 7.0
        y = -0.25 * S - t * (1.3 * S if kind == 'fair' else 0.9 * S)
        w = hem_r * (0.85 + 0.35 * t)
        row = []
        for j in range(9):
            u = (j / 8.0 - 0.5) * 2
            z = 0.02 + 0.025 * t * math.sin(u * 5 + t * 6) + 0.03 * t * t * u * u + 0.015 * (1 - abs(u)) * t
            row.append(Vector((u * w, y, z)))
        rows.append(row)
    m.curtain(rows, thickness=0.015)
    objs.append((m.obj('train', mats['vc']), None, 'train'))
    # ---- hair: a long sheet down the back (hair_1 upper, hair_2 lower)
    m = K.M()
    if kind == 'fair':
        m.sweep([(hx, hy - 0.06 * S, hz + 0.08 * S, 0.13 * S, 0.1 * S), (hx, hy - 0.12 * S, hz - 0.1 * S, 0.17 * S, 0.07 * S), (hx, hy - 0.16 * S, hz - 0.35 * S, 0.19 * S, 0.06 * S),
                 (hx, hy - 0.17 * S, hz - 0.6 * S, 0.2 * S, 0.06 * S), (hx, hy - 0.15 * S, hz - 0.82 * S, 0.17 * S, 0.04 * S)], sections=16, steps=2, cap0=True, cap1=True, shape=lambda a, t: 1.0 + 0.12 * math.sin(7 * a + 4 * t) * t)
    else:
        m.sweep([(hx, hy - 0.05 * S, hz + 0.06 * S, 0.12 * S, 0.08 * S), (hx, hy - 0.14 * S, hz - 0.12 * S, 0.15 * S, 0.06 * S), (hx, hy - 0.18 * S, hz - 0.4 * S, 0.12 * S, 0.04 * S),
                 (hx, hy - 0.2 * S, hz - 0.62 * S, 0.08 * S, 0.03 * S), (hx, hy - 0.22 * S, hz - 0.72 * S, 0.03 * S, 0.015 * S)], sections=10, steps=2, cap0=True, cap1=True, shape=lambda a, t: 1.0 + 0.2 * math.sin(9 * a + 5 * t) * t)
        for i in range(5):   # straggly locks
            sx = -1 if i % 2 else 1
            m.sweep([(hx + sx * 0.08 * S, hy - 0.06 * S, hz + 0.02 * S, 0.015 * S, 0.01 * S), (hx + sx * (0.12 + 0.03 * i) * S, hy - 0.1 * S, hz - 0.18 * S, 0.012 * S, 0.008 * S), (hx + sx * (0.1 + 0.04 * i) * S, hy - 0.08 * S, hz - 0.32 * S, 0.005 * S, 0.003 * S)], sections=6, steps=2)
    objs.append((m.obj('hair', mats['vc']), None, 'hair'))
    # ---- face details: mouth; hag: hooked nose + wart
    m = K.M()
    if kind == 'fair':
        m.sweep([(hx - 0.03 * S, hy + 0.1 * S, hz - 0.075 * S, 0.008 * S, 0.008 * S), (hx, hy + 0.105 * S, hz - 0.08 * S, 0.012 * S, 0.008 * S), (hx + 0.03 * S, hy + 0.1 * S, hz - 0.075 * S, 0.008 * S, 0.008 * S)], sections=6, steps=2)
        objs.append((m.obj('lips', mats['vc']), 'head', 'lip'))
    else:
        m.sweep([(hx, hy + 0.09 * S, hz + 0.02 * S, 0.022 * S, 0.02 * S), (hx, hy + 0.13 * S, hz - 0.02 * S, 0.02 * S, 0.02 * S), (hx, hy + 0.14 * S, hz - 0.07 * S, 0.014 * S, 0.014 * S), (hx, hy + 0.125 * S, hz - 0.095 * S, 0.006 * S, 0.006 * S)], sections=7, steps=2)
        m.ball((hx - 0.05 * S, hy + 0.1 * S, hz - 0.03 * S), 0.014 * S, seg=8, ring=6)
        m.ball((hx + 0.06 * S, hy + 0.09 * S, hz - 0.1 * S), 0.02 * S, seg=8, ring=6)   # wart on the chin
        objs.append((m.obj('nose', mats['vc']), 'head', 'skin'))
    # ---- eyes
    for sx, nm in ((-1, 'L'), (1, 'R')):
        m = K.M()
        m.ball((hx + sx * 0.038 * S, hy + 0.095 * S, hz - 0.0 * S), 0.02 * S, seg=10, ring=6)
        objs.append((m.obj('eye_' + nm, mats['emit']), 'head', 'eye'))
    # ---- hump for the hag (rigid to body)
    if kind == 'hag':
        m = K.M()
        m.ell((0, -0.1 * S, J['sh'] - 0.25 * S), (0.14 * S, 0.1 * S, 0.16 * S), seg=12, ring=8)
        objs.append((m.obj('hump', mats['vc']), 'body', 'robe'))
    # ---- jewellery for the fair form: tiara, necklace, belt
    if kind == 'fair':
        m = K.M()
        m.lathe([(0.1 * S, -0.01 * S), (0.105 * S, 0.0), (0.1 * S, 0.02 * S), (0.095 * S, 0.025 * S), (0.095 * S, -0.01 * S)], seg=16, c=(hx, hy - 0.01 * S, hz + 0.07 * S), scale=(1.0, 1.1, 1.0))
        m.ell((hx, hy + 0.1 * S, hz + 0.075 * S), (0.02 * S, 0.012 * S, 0.025 * S))
        m.sweep([(hx - 0.1 * S, hy + 0.04 * S, J['sh'] - 0.02 * S, 0.012 * S, 0.012 * S), (hx, hy + 0.1 * S, J['sh'] - 0.08 * S, 0.012 * S, 0.012 * S), (hx + 0.1 * S, hy + 0.04 * S, J['sh'] - 0.02 * S, 0.012 * S, 0.012 * S)], sections=6, steps=2)
        m.ball((hx, hy + 0.1 * S, J['sh'] - 0.09 * S), 0.02 * S, seg=8, ring=6)
        objs.append((m.obj('jewels', mats['metal']), 'body', 'gold'))
    # ---- orb in the right hand (emissive)
    wr = (0.19 * 1.0 * S + 0.06 * 0.85 * S, 0.03 * S, J['wrist_z'])
    if kind == 'fair':
        m = K.M()
        m.ball((wr[0] + 0.02 * S, wr[1] + 0.02 * S, wr[2] - 0.1 * S), 0.055 * S, seg=12, ring=8)
        objs.append((m.obj('orb', mats['orb']), 'arm_R_fore', 'orb'))

    # ---- weights
    K.humanoid_weights(objs[0][0], H['masks'], leg_bones=False)
    K.rigid_all(objs)
    ob = [o for (o, _, tg) in objs if tg == 'train'][0]
    def wtrain(P):
        t = (-P[:, 1] - 0.25 * S) / (1.0 * S)
        return {'veil_1': 1 - K.hstep(0.3, 0.45, t), 'veil_2': K.hstep(0.3, 0.45, t) * (1 - K.hstep(0.62, 0.78, t)), 'veil_3': K.hstep(0.62, 0.78, t)}
    K.weight(ob, wtrain)
    ob = [o for (o, _, tg) in objs if tg == 'hair'][0]
    def whair(P):
        z = P[:, 2]
        return {'head': 1 - K.hstep(hz - 0.12 * S, hz - 0.2 * S, z), 'hair_1': K.hstep(hz - 0.12 * S, hz - 0.2 * S, z) * (1 - K.hstep(hz - 0.4 * S, hz - 0.48 * S, z)), 'hair_2': K.hstep(hz - 0.4 * S, hz - 0.48 * S, z)}
    K.weight(ob, whair)

    # ---- paint
    def body(P):
        mm = H['masks'](P)
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        col = np.repeat(np.array([K.hexn(C['skin'])]), len(P), axis=0)
        col = K.mix(col, K.hexn(C['skin_d']), (K.vnoise(P, 3.0, 4) * 0.5 + 0.5) * 0.35)
        sleeve = (mm['arm'] - mm['hand']).clip(0, 1) + mm['torso'] * (1 - K.hstep(J['sh'] + 0.03 * S, J['sh'] + 0.07 * S, z))
        col = K.mix(col, K.hexn(C['robe']), sleeve * 0.95)            # bodice + sleeves
        col = K.mix(col, K.hexn(C['robe_2']), sleeve * K.hstep(-0.02 * S, -0.12 * S, y) * 0.6)   # darker back panel
        cheek = mm['head'] * K.hstep(0.025 * S, 0.012 * S, np.hypot(x - hx - 0.06 * S, z - (hz - 0.03 * S))) + mm['head'] * K.hstep(0.025 * S, 0.012 * S, np.hypot(x - hx + 0.06 * S, z - (hz - 0.03 * S)))
        col = K.mix(col, K.hexn(C['lip']), cheek * 0.35 * (1 if kind == 'fair' else 0.5))
        return col
    for (o, bone, tag) in objs:
        if tag == 'body':
            K.paint(o, body)
        elif tag == 'robe':
            def robe(P):
                t = K.hstep(top, 0.05, P[:, 2])
                col = K.mix(K.hexn(C['robe']), K.hexn(C['robe_2']), (K.fbm(P * np.array([[1.2, 1.2, 0.5]]), 2.5, 3, octaves=2) * 0.5 + 0.5) * 0.6)
                col = K.mix(col, K.hexn(C['hem']), K.hstep(0.22, 0.0, P[:, 2]) * 0.8)
                if kind == 'fair':   # gold stars on the hem
                    col = K.mix(col, K.hexn(C['metal']), K.rosettes(P, 3.0, 0.22, seed=5) * K.hstep(0.6, 0.3, P[:, 2]) * 0.9)
                return col
            K.paint(o, robe)
        elif tag == 'train':
            def train(P):
                t = K.hstep(0.25 * S, 1.5 * S, -P[:, 1])
                col = K.mix(K.hexn(C['robe_2']), K.hexn(C['hem']), t * 0.6)
                return K.mix(col, K.hexn(C['robe']), (K.vnoise(P, 3.0, 8) * 0.5 + 0.5) * 0.4)
            K.paint(o, train)
        elif tag == 'hair':
            def hair(P):
                return K.mix(K.hexn(C['hair_d']), K.hexn(C['hair']), K.hstep(0.3, 0.7, K.fbm(P * np.array([[3, 3, 0.6]]), 6.0, 2, octaves=2)) * (0.6 if kind == 'fair' else 0.3))
            K.paint(o, hair)
        elif tag == 'lip':
            K.paint(o, lambda P: K.hexn(C['lip']))
        elif tag == 'skin':
            K.paint(o, lambda P: K.hexn(C['skin_d']))
        elif tag == 'eye':
            K.paint(o, lambda P: K.hexn('#3a2a5a' if kind == 'fair' else '#2a1a10'))
        elif tag == 'gold':
            K.paint(o, lambda P: K.hexn('#f0c860'))
        elif tag == 'orb':
            K.paint(o, lambda P: K.hexn('#c060ff'))
    return objs, H


def build():
    K.reset()
    mats = {'vc': K.material('VC', vc=True), 'metal': K.material('VC_metal', vc=True, metallic=0.7, roughness=0.3), 'emit': K.material('emit_eye', color='#3a2a5a', emit='#000000', emit_strength=0.0), 'orb': K.material('emit_orb', color='#c060ff', emit='#a040ff', emit_strength=3.0)}
    objs_f, H = form(mats, 'fair')
    objs_h, _ = form(mats, 'hag')
    hc, hy, hz = H['head_c'], H['head_c'][1], H['head_c'][2]
    J, S = H['J'], H['S']
    bones = list(H['bones'])
    bones += [('hair_1', (hc[0], hy - 0.1, hz), (hc[0], hy - 0.14, hz - 0.3 * S), 'head'), ('hair_2', (hc[0], hy - 0.14, hz - 0.3 * S), (hc[0], hy - 0.16, hz - 0.62 * S), 'hair_1')]
    bones += [('veil_1', (0, -0.25 * S, 0.6 * S), (0, -0.65 * S, 0.1), 'body'), ('veil_2', (0, -0.65 * S, 0.1), (0, -1.05 * S, 0.05), 'veil_1'), ('veil_3', (0, -1.05 * S, 0.05), (0, -1.45 * S, 0.05), 'veil_2')]
    rig = K.armature('rig', bones)
    all_objs = [o for (o, _, _) in objs_f] + [o for (o, _, _) in objs_h]
    K.bind(all_objs, rig)
    K.upright(rig)
    is_m = lambda o: o.data.materials[0] is mats['metal']
    is_e = lambda o: o.data.materials[0] is mats['emit']
    is_o = lambda o: o.data.materials[0] is mats['orb']
    groups = [
        ('witch_fair_body', [o for (o, _, _) in objs_f if o.data.materials[0] is mats['vc']], 2000),
        ('witch_fair_metal', [o for (o, _, _) in objs_f if is_m(o)], 250),
        ('witch_fair_eyes', [o for (o, _, _) in objs_f if is_e(o)], None),
        ('witch_hag_body', [o for (o, _, _) in objs_h if o.data.materials[0] is mats['vc']], 1900),
        ('witch_hag_eyes', [o for (o, _, _) in objs_h if is_e(o)], None),
        ('witch_orb', [o for (o, _, _) in objs_f if is_o(o)], 150),
    ]
    meshes = []
    for name, grp, target in groups:
        if not grp:
            continue
        ob = K.merge(grp, name, target=target)
        if not any(m.type == 'ARMATURE' for m in ob.modifiers):
            md = ob.modifiers.new('Armature', 'ARMATURE'); md.object = rig; ob.parent = rig
        meshes.append(ob)
    return rig, meshes


if __name__ == '__main__':
    K.run(build, __file__, 'witch.glb')
