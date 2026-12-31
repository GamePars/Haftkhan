"""Arjang — div general of Mazandaran: dark purple skin, bronze scale armour, horned helmet, red mane, spear.
3.0 m. Rest pose: standing, arms hanging. Run via K.run()."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import common as K
import numpy as np
from mathutils import Vector

SKIN, SKIN_HI, HAIR, HAIR_D = '#5a3040', '#8a4c5c', '#c03018', '#4a1008'
BRONZE, BRONZE_D, GOLD = '#b07a3a', '#5a3a1a', '#e8b848'
SASH, BOOT, STEEL, WOOD = '#a02330', '#2a1a12', '#cfd6de', '#5a3a22'


def build():
    K.reset()
    mats = {'vc': K.material('VC', vc=True), 'metal': K.material('VC_metal', vc=True, metallic=0.85, roughness=0.35)}
    spec = dict(height=3.0, bulk=dict(torso=1.3, arm=1.3, leg=1.2), head_scale=1.15, belly=1.05, jaw=1.2, jawbone=True, voxel=0.028, target=3600, leg_len=0.95)
    H = K.humanoid(mats, spec)
    J, hc, S, HS = H['J'], H['head_c'], H['S'], H['J']['HS']
    objs = list(H['objs'])
    hx, hy, hz = hc
    bones = list(H['bones'])
    wr = (0.19 * 1.3 * S + 0.06 * 1.3 * S, 0.03 * S, J['wrist_z'])   # right wrist (x, y, z)
    # ---- red mane: locks from the back of the head over the shoulders + sideburns (bone 'mane')
    bones.append(('mane', hc, (hx, hy, hz + 0.3 * S), 'head'))
    bones.append(('spear', (wr[0], wr[1], wr[2]), (wr[0], wr[1], wr[2] + 0.3 * S), 'arm_R_fore'))
    m = K.M()
    nz = hz - 0.1 * S
    r0 = 0.14 * HS * S
    for i in range(9):
        ang = math.radians(115 + i * 16.25)            # the back half of the head
        d = Vector((math.sin(ang) * 0.35, -0.4 * math.cos(ang) - 0.25, -0.85)).normalized()
        start = Vector((math.sin(ang) * r0, hy - 0.02 * S + math.cos(ang) * r0 * 0.8, nz - 0.12 * S))
        ln = (0.32 + 0.06 * math.sin(i * 2.3)) * S
        m.sweep([(start.x, start.y, start.z, 0.065 * S, 0.05 * S), (start.x + d.x * ln * 0.5, start.y + d.y * ln * 0.4, start.z - ln * 0.5, 0.075 * S, 0.05 * S),
                (start.x + d.x * ln, start.y + d.y * ln * 0.8, start.z - ln, 0.015 * S, 0.01 * S)], sections=7, steps=2)
    for sx in (-1, 1):                                   # sideburns in front of the ears, down to the jaw
        m.sweep([(hx + sx * 0.13 * HS * S, hy + 0.04 * S, hz + 0.02 * S, 0.04 * S, 0.03 * S), (hx + sx * 0.13 * HS * S, hy + 0.05 * S, hz - 0.12 * S, 0.045 * S, 0.03 * S),
                 (hx + sx * 0.12 * HS * S, hy + 0.04 * S, hz - 0.2 * S, 0.01 * S, 0.008 * S)], sections=7, steps=2)
    objs.append((m.obj('mane', mats['vc']), 'mane', 'hair'))
    # ---- horned helmet: iron dome, two curved horns, gold band, nose guard
    m = K.M()
    m.lathe([(0.0, 0.17 * HS * S), (0.06 * HS * S, 0.165 * HS * S), (0.105 * HS * S, 0.135 * HS * S), (0.135 * HS * S, 0.085 * HS * S), (0.15 * HS * S, 0.035 * HS * S), (0.155 * HS * S, -0.005 * S), (0.145 * HS * S, -0.01 * S)], seg=18, c=(hx, hy - 0.02 * S, hz + 0.045 * S), scale=(1.0, 1.08, 1.0))
    for sx in (-1, 1):
        m.sweep([(hx + sx * 0.09 * S, hy - 0.03 * S, hz + 0.16 * S, 0.045 * S, 0.045 * S), (hx + sx * 0.17 * S, hy - 0.05 * S, hz + 0.22 * S, 0.035 * S, 0.035 * S), (hx + sx * 0.22 * S, hy - 0.03 * S, hz + 0.3 * S, 0.022 * S, 0.022 * S), (hx + sx * 0.235 * S, hy + 0.0, hz + 0.4 * S, 0.006 * S, 0.006 * S)], sections=8, steps=2)
    m.sweep([(hx, hy + 0.13 * S, hz + 0.06 * S, 0.03 * S, 0.012 * S), (hx, hy + 0.15 * S, hz - 0.02 * S, 0.032 * S, 0.012 * S), (hx, hy + 0.155 * S, hz - 0.10 * S, 0.02 * S, 0.01 * S)], sections=6, steps=2)
    objs.append((m.obj('helmet', mats['metal']), 'head', 'iron'))
    m = K.M()
    m.lathe([(0.157 * HS * S, -0.02 * S), (0.162 * HS * S, 0.0), (0.157 * HS * S, 0.025 * S), (0.147 * HS * S, 0.03 * S), (0.147 * HS * S, -0.025 * S)], seg=18, c=(hx, hy - 0.02 * S, hz + 0.045 * S), scale=(1.0, 1.08, 1.0))
    objs.append((m.obj('helmband', mats['metal']), 'head', 'gold'))
    # ---- eyes (glowing red, painted emissive by the engine through VC? no → small dark spheres with a bright core), fangs
    for sx, nm in ((-1, 'L'), (1, 'R')):
        m = K.M()
        m.ball((hx + sx * 0.05 * HS * S, hy + 0.098 * HS * S, hz - 0.005 * S), 0.028 * S, seg=12, ring=8)
        objs.append((m.obj('eye_' + nm, mats['vc']), 'head', 'eye'))
    m = K.M()
    for sx in (-1, 1):
        m.cyl((hx + sx * 0.06 * S, hy + 0.12 * S, hz - 0.11 * S), (hx + sx * 0.065 * S, hy + 0.135 * S, hz - 0.045 * S), 0.018 * S, 0.004 * S, seg=7)
    objs.append((m.obj('fangs', mats['vc']), 'jaw', 'fang'))
    # ---- pauldrons (bronze), belt, wrist rings
    m = K.M()
    for sx in (-1, 1):
        m.lathe([(0.0, 0.12 * S), (0.08 * S, 0.105 * S), (0.125 * S, 0.065 * S), (0.142 * S, 0.0), (0.125 * S, -0.02 * S)], seg=14, c=(sx * J['sw'], -0.02 * S, J['sh'] - 0.06 * S), scale=(1.0, 1.1, 1.0))
    m.lathe([(0.19 * S, -0.05 * S), (0.2 * S, 0.0), (0.19 * S, 0.05 * S), (0.17 * S, 0.06 * S), (0.17 * S, -0.06 * S)], seg=18, c=(0, 0, J['hip'] + 0.02 * S), scale=(1.0, 0.75, 1.0))
    for sx in (-1, 1):
        m.lathe([(0.058 * S, -0.05 * S), (0.06 * S, 0.0), (0.055 * S, 0.05 * S), (0.048 * S, 0.052 * S), (0.048 * S, -0.052 * S)], seg=12, c=(sx * wr[0], wr[1], J['wrist_z'] + 0.07 * S))
    objs.append((m.obj('ironwork', mats['metal']), 'body', 'bronze'))
    # ---- spear: long shaft with a steel leaf blade, held in the right hand (rest: upright)
    m = K.M()
    m.cyl((wr[0], wr[1], wr[2] - 0.7 * S), (wr[0], wr[1], wr[2] + 0.95 * S), 0.03 * S, 0.028 * S, seg=10)
    m.ball((wr[0], wr[1], wr[2] - 0.7 * S), 0.045 * S, seg=8, ring=6)   # butt spike
    objs.append((m.obj('spear_shaft', mats['vc']), 'spear', 'wood'))
    m = K.M()
    zt = wr[2] + 0.95 * S
    m.lathe([(0.0, 0.42 * S), (0.055 * S, 0.3 * S), (0.065 * S, 0.15 * S), (0.04 * S, 0.0), (0.05 * S, -0.06 * S)], seg=8, c=(wr[0], wr[1], zt), scale=(1.0, 0.4, 1.0))
    objs.append((m.obj('spear_blade', mats['metal']), 'spear', 'steel'))
    m = K.M()
    m.lathe([(0.045 * S, -0.1 * S), (0.06 * S, 0.0), (0.045 * S, 0.1 * S)], seg=10, c=(wr[0], wr[1], zt - 0.08 * S))
    objs.append((m.obj('spear_socket', mats['metal']), 'spear', 'gold'))

    # ---- weights
    K.humanoid_weights(objs[0][0], H['masks'])
    K.rigid_all(objs)
    # ---- paint
    def body(P):
        mm = H['masks'](P)
        x, z = P[:, 0], P[:, 2]
        col = np.repeat(np.array([K.hexn(SKIN)]), len(P), axis=0)
        col = K.mix(col, K.hexn(SKIN_HI), (K.vnoise(P, 2.2, 4) * 0.5 + 0.5) * 0.35)
        col = col * (0.8 + 0.2 * K.hstep(0.1 * S, 2.6 * S, z))[:, None]   # darker towards the feet
        col = K.mix(col, K.hexn('#1a0c12'), mm['hips'] * K.hstep(J['hip'] + 0.10 * S, J['hip'] - 0.02 * S, z) * 0.6)   # groin shadow
        # bronze scale armour on the torso (rows of scales)
        armour = mm['torso'] * (1 - K.hstep(J['sh'] - 0.1 * S, J['sh'], z)) * K.hstep(J['hip'] - 0.02 * S, J['hip'] + 0.04 * S, z) * (1 - mm['arm'] * (1 - K.hstep(J['sh'] - 0.25 * S, J['sh'] - 0.18 * S, z)))
        row = z / (0.16 * S) + 0.5                                # staggered scale rows (bold: vertex spacing ≈ 5 cm)
        sr = np.sin(row * math.pi) * 0.5 + 0.5
        sc = np.abs(np.sin((x / (0.2 * S) + (np.floor(row) % 2) * 0.5) * math.pi))
        edge = np.minimum(sr, sc) ** 0.6
        col = K.mix(col, K.hexn(BRONZE_D), armour * (1 - edge))
        col = K.mix(col, K.hexn(BRONZE), armour * edge)
        col = K.mix(col, K.hexn('#c58a4a'), armour * np.clip((edge - 0.8) / 0.2, 0, 1) * (P[:, 1] > 0.0) * 0.6)
        col = K.mix(col, K.hexn(SASH), mm['hips'] * (1 - armour) * (z < J['hip'] + 0.02 * S) * (z > J['hip'] - 0.2 * S) * 0.9 + mm['hips'] * (z < J['hip'] - 0.2 * S) * (z > J['hip'] - 0.5 * S) * 0.0)
        col = K.mix(col, K.hexn(BOOT), mm['boot'])
        col = K.mix(col, K.hexn(BOOT), mm['leg'] * (1 - mm['lower']) * K.hstep(J['hip'] - 0.02 * S, J['hip'] - 0.06 * S, z) * 0.0)
        greave = mm['lower'] * (1 - mm['boot']) * K.hstep(J['knee'] + 0.14 * S, J['knee'] + 0.08 * S, z)
        g_row = np.sin(z / (0.12 * S) * math.pi) * 0.5 + 0.5
        col = K.mix(col, K.hexn('#2c2018'), greave * (1 - g_row ** 0.6))
        col = K.mix(col, K.hexn('#4a3520'), greave * g_row ** 0.6)
        return col
    for (ob, bone, tag) in objs:
        if tag == 'body':
            K.paint(ob, body)
        elif tag == 'hair':
            K.paint(ob, lambda P: K.mix(K.hexn(HAIR_D), K.hexn(HAIR), K.hstep(0.3, 0.7, K.vnoise(P * np.array([[3, 3, 1]]), 1, 3) * 0.5 + 0.5)))
        elif tag == 'iron':
            K.paint(ob, lambda P: K.mix(K.hexn('#4a4a56'), K.hexn('#26262e'), K.hstep(0.3, 0.7, K.vnoise(P, 3, 6) * 0.5 + 0.5) * 0.7))
        elif tag == 'gold':
            K.paint(ob, lambda P: K.hexn(GOLD))
        elif tag == 'bronze':
            K.paint(ob, lambda P: K.mix(K.hexn('#a06a2a'), K.hexn(BRONZE_D), K.hstep(0.3, 0.7, K.vnoise(P, 4, 8) * 0.5 + 0.5) * 0.6))
        elif tag == 'eye':
            K.paint(ob, lambda P: K.mix(K.hexn('#ff3a2a'), K.hexn('#ffd080'), (P[:, 1] > (hy + 0.118 * HS * S)) * 1.0))
        elif tag == 'fang':
            K.paint(ob, lambda P: K.hexn('#f1e8d8'))
        elif tag == 'wood':
            K.paint(ob, lambda P: K.mix(K.hexn(WOOD), K.hexn('#2a180c'), K.hstep(0.3, 0.7, K.vnoise(P * np.array([[2, 2, 12]]), 1, 5) * 0.5 + 0.5) * 0.6))
        elif tag == 'steel':
            K.paint(ob, lambda P: K.hexn(STEEL))
    rig, meshes = K.finalize(objs, bones, mats, {'vc': ('arjang_body', 4800), 'metal': ('arjang_metal', 1100)})
    return rig, meshes


if __name__ == '__main__':
    K.run(build, __file__, 'arjang.glb')
