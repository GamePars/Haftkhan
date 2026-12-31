"""Shared toolkit for the Haft Khan character builds (Blender 4.5 LTS, background mode).

Conventions (ART_UX_BIBLE_2.2 §7): metres, Z up, the model faces +Y in Blender (= -Z in three.js, the game's
forward direction), +X is the model's right side, origin on the ground between the feet.

Rigging convention: bones are created limb-aligned for automatic (bone-heat) weights, then re-oriented to point
straight up with roll 0 (`Rig.upright()`). Every bone's rest frame relative to its parent is then the identity
(X lateral, Y up, Z back in three.js), so `Rig.rot(name, x, y, z)` and direct `.rotation.x` writes behave exactly
like the legacy group rigs (game.js sets `hero.armR.up.rotation.x` and lion obstacle legs directly).

Usage from a model script (run with `blender --background --factory-startup --python-exit-code 1 --python x.py -- out.glb
[--render DIR]`):  `sys.path.insert(0, dirname(__file__)); import common as K`.
"""
import bpy, bmesh, math, os, sys, time
import numpy as np
from mathutils import Vector, Matrix, Quaternion

UP = Vector((0, 0, 1))


# ------------------------------------------------------------------ scene / materials
def reset():
    """Empty scene and datablocks (no default cube / light / camera) + a World (Workbench renders black without one)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    w = bpy.data.worlds.new('hk_world')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.36, 0.58, 0.86, 1)
    w.color = (0.42, 0.62, 0.86)
    bpy.context.scene.world = w
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.armatures, bpy.data.cameras, bpy.data.lights,
                 bpy.data.worlds, bpy.data.images, bpy.data.actions):
        for b in list(coll):
            if b.users == 0:
                coll.remove(b)


def _lin(c):
    c = c / 255.0 if c > 1.0 else c
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hexc(h, a=1.0):
    """'#e8b84a' → linear RGBA tuple (Principled base colours and glTF factors are linear)."""
    h = h.lstrip('#')
    return (_lin(int(h[0:2], 16)), _lin(int(h[2:4], 16)), _lin(int(h[4:6], 16)), a)


def hexn(h):
    """'#e8b84a' → numpy RGB array (linear) for the paint callbacks."""
    return np.array(hexc(h)[:3], dtype=np.float64)


def material(name, color=None, metallic=0.0, roughness=0.6, emit=None, emit_strength=1.0, vc=False, double=False):
    """Principled material. Name hints consumed by gfx/stylize.js: metal_*, emit_*, glass_*, norim_*.
    vc=True links a Vertex Color node (layer "Col") to Base Color → exports COLOR_0."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hexc(color) if isinstance(color, str) else (color or (1, 1, 1, 1))
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = roughness
    if emit is not None:
        b.inputs["Emission Color"].default_value = hexc(emit) if isinstance(emit, str) else emit
        b.inputs["Emission Strength"].default_value = emit_strength
    if vc:
        attr = nt.nodes.new("ShaderNodeVertexColor")
        attr.layer_name = "Col"
        b.inputs["Base Color"].default_value = (1, 1, 1, 1)
        nt.links.new(attr.outputs["Color"], b.inputs["Base Color"])
    m.use_backface_culling = not double
    return m


# ------------------------------------------------------------------ mesh building (bmesh)
def _mat(c, r=None, rot=None):
    """translation @ rotation @ scale. rot: 4x4 Matrix, Quaternion or (rx, ry, rz) Euler XYZ tuple."""
    M = Matrix.Translation(Vector(c))
    if rot is not None:
        if isinstance(rot, Matrix):
            R = rot
        elif isinstance(rot, Quaternion):
            R = rot.to_matrix().to_4x4()
        else:
            R = Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')
        M = M @ R
    if r is not None:
        M = M @ Matrix.Diagonal((r[0], r[1], r[2], 1.0))
    return M


def _zrot(d):
    """rotation matrix mapping +Z onto direction d."""
    d = Vector(d).normalized()
    return Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()


def _cr(p0, p1, p2, p3, t):
    """Catmull-Rom interpolation (works on tuples / Vectors of any length)."""
    t2, t3 = t * t, t * t * t
    n = len(p1)
    return tuple(0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2
                        + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3) for i in range(n))


def _dense(ctrl, steps):
    """Catmull-Rom through control tuples; returns len = (n-1)*steps + 1 samples (end points clamped)."""
    P = [tuple(float(v) for v in p) for p in ctrl]
    if len(P) == 2:
        return [tuple(P[0][i] + (P[1][i] - P[0][i]) * k / steps for i in range(len(P[0]))) for k in range(steps + 1)]
    n = len(P)
    ext = [P[0]] + P + [P[-1]]
    out = []
    for i in range(1, n):
        for k in range(steps):
            out.append(_cr(ext[i - 1], ext[i], ext[i + 1], ext[i + 2], k / steps))
    out.append(P[-1])
    return out


class M:
    """Accumulates primitives into one bmesh; `obj()` makes an object. Positions in metres, world (object at origin)."""

    def __init__(self):
        self.bm = bmesh.new()

    def _xform(self, verts, c, r=None, rot=None):
        bmesh.ops.transform(self.bm, matrix=_mat(c, r, rot), verts=verts)

    def ell(self, c, r, rot=None, seg=16, ring=10):
        """ellipsoid: c centre, r radii (x, y, z), rot optional (Euler tuple, Quaternion or Matrix)."""
        v = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=ring, radius=1.0)['verts']
        self._xform(v, c, r, rot)
        return v

    def ball(self, c, rad, seg=16, ring=10):
        return self.ell(c, (rad, rad, rad), None, seg, ring)

    def box(self, c, size, rot=None):
        v = bmesh.ops.create_cube(self.bm, size=1.0)['verts']
        self._xform(v, c, size, rot)
        return v

    def cyl(self, p0, p1, r0, r1=None, seg=12, cap=True):
        """truncated cone from p0 (radius r0) to p1 (radius r1), capped with n-gons."""
        r1 = r0 if r1 is None else r1
        p0, p1 = Vector(p0), Vector(p1)
        d = p1 - p0
        Mx = Matrix.Translation((p0 + p1) * 0.5) @ _zrot(d)
        return bmesh.ops.create_cone(self.bm, cap_ends=cap, cap_tris=False, segments=seg, radius1=r0, radius2=r1, depth=d.length, matrix=Mx)['verts']

    def sweep(self, ctrl, sections=12, steps=3, cap0=True, cap1=True, ncap=3, ref=UP, power=2.0, shape=None):
        """Loft a cross-section along a Catmull-Rom curve.
        ctrl: [(x, y, z, rx, ry), ...] or [(x, y, z, rx, r_up, r_down), ...] (asymmetric: ry = radius along +U, r_down
        along -U); rx is the lateral radius. power: superellipse exponent (2 = ellipse, >2 boxier).
        ref: a vector that is 'up' for the cross-section (switched when parallel to the tangent).
        shape(angle, t) → radial multiplier (flutes / ridges along the sweep; t = 0..1 along the curve)."""
        D = _dense(ctrl, steps)
        asy = len(ctrl[0]) == 6
        n = len(D)
        P = [Vector(d[:3]) for d in D]
        T = []
        for i in range(n):
            T.append((P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized())
        r = Vector(ref)
        if abs(T[0].dot(r)) > 0.95:
            r = Vector((0, 1, 0)) if abs(T[0].dot(Vector((0, 1, 0)))) < 0.9 else Vector((1, 0, 0))
        S = [(T[0].cross(r)).normalized()]
        U = [S[0].cross(T[0])]
        for i in range(1, n):
            q = T[i - 1].rotation_difference(T[i])
            s = (q @ S[-1]).normalized()
            S.append(s)
            U.append(s.cross(T[i]))
        ringv = []
        pe = 2.0 / power
        for i in range(n):
            rx = max(D[i][3], 1e-4)
            ru = max(D[i][4], 1e-4) if asy else rx
            rd = max(D[i][5], 1e-4) if asy else ru
            ring = []
            for k in range(sections):
                a = 2 * math.pi * k / sections
                ca, sa = math.cos(a), math.sin(a)
                c1 = math.copysign(abs(ca) ** pe, ca)
                s1 = math.copysign(abs(sa) ** pe, sa)
                rr = ru if s1 >= 0 else rd
                ks = shape(a, i / (n - 1)) if shape else 1.0
                ring.append(self.bm.verts.new(P[i] + (S[i] * (rx * c1) + U[i] * (rr * s1)) * ks))
            ringv.append(ring)
        self._rings(ringv, cap0, cap1, T[0], T[-1], D[0][3], D[0][4], D[-1][3], D[-1][4], ncap)
        return ringv

    def _rings(self, ringv, cap0, cap1, t0, t1, rx0, ry0, rx1, ry1, ncap):
        """connect consecutive rings with quads; dome (or n-gon) caps at both ends so the shell is closed."""
        bm = self.bm
        k0 = len(ringv[0])
        for i in range(len(ringv) - 1):
            a, b = ringv[i], ringv[i + 1]
            for k in range(k0):
                bm.faces.new((a[k], a[(k + 1) % k0], b[(k + 1) % k0], b[k]))
        for cap, ring, t, rad, sgn in ((cap0, ringv[0], t0, (rx0 + ry0) * 0.5, -1), (cap1, ringv[-1], t1, (rx1 + ry1) * 0.5, 1)):
            if not cap:
                bm.faces.new(ring)
                continue
            ctr = Vector((0, 0, 0))
            for v in ring:
                ctr += v.co
            ctr /= k0
            prev = ring
            for j in range(1, ncap):
                ph = (j / ncap) * math.pi / 2
                c = ctr + t * (sgn * rad * math.sin(ph))
                cur = [bm.verts.new(c + (v.co - ctr) * math.cos(ph)) for v in ring]
                for k in range(k0):
                    bm.faces.new((prev[k], prev[(k + 1) % k0], cur[(k + 1) % k0], cur[k]))
                prev = cur
            pole = bm.verts.new(ctr + t * (sgn * rad))
            for k in range(k0):
                bm.faces.new((prev[k], prev[(k + 1) % k0], pole))

    def lathe(self, profile, seg=16, c=(0, 0, 0), scale=(1, 1, 1), rot=None, closed_ends=True):
        """revolve a (radius, z) profile around Z at c; scale=(sx, sy, sz); rot applied about c."""
        bm = self.bm
        c = Vector(c)
        rings = []
        for (r, z) in profile:
            rings.append([bm.verts.new((c.x + r * scale[0] * math.cos(a), c.y + r * scale[1] * math.sin(a), c.z + z * scale[2]))
                          for a in (2 * math.pi * k / seg for k in range(seg))])
        for i in range(len(rings) - 1):
            a, b = rings[i], rings[i + 1]
            for k in range(seg):
                bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
        if closed_ends:
            for ring, z in ((rings[0], profile[0][1]), (rings[-1], profile[-1][1])):
                ctr = bm.verts.new((c.x, c.y, c.z + z * scale[2]))
                for k in range(seg):
                    tri = (ring[k], ring[(k + 1) % seg], ctr)
                    bm.faces.new(tri if ring is rings[-1] else tri[::-1])
        v = [vv for ring in rings for vv in ring]
        if rot is not None:   # rotate about the lathe centre c
            R = rot if isinstance(rot, Matrix) else Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')
            bmesh.ops.transform(self.bm, matrix=Matrix.Translation(c) @ R @ Matrix.Translation(-c), verts=v)
        return rings

    def curtain(self, grid, thickness=0.02, close_u=False):
        """thin closed shell from a grid[i][j] of points (i: along, j: across) — hair sheets, capes, blankets."""
        bm = self.bm
        R, C = len(grid), len(grid[0])

        def nrm(i, j):
            du = grid[(i + 1) % R][j] - grid[(i - 1) % R][j] if close_u else grid[min(i + 1, R - 1)][j] - grid[max(i - 1, 0)][j]
            dv = grid[i][min(j + 1, C - 1)] - grid[i][max(j - 1, 0)]
            n = du.cross(dv)
            return n.normalized() if n.length > 1e-9 else Vector((0, 0, 1))

        outer = [[bm.verts.new(grid[i][j]) for j in range(C)] for i in range(R)]
        inner = [[bm.verts.new(grid[i][j] - nrm(i, j) * thickness) for j in range(C)] for i in range(R)]
        rows = R if close_u else R - 1
        for i in range(rows):
            i2 = (i + 1) % R
            for j in range(C - 1):
                bm.faces.new((outer[i][j], outer[i][j + 1], outer[i2][j + 1], outer[i2][j]))
                bm.faces.new((inner[i][j], inner[i2][j], inner[i2][j + 1], inner[i][j + 1]))
        if not close_u:
            for i in (0, R - 1):
                for j in range(C - 1):
                    bm.faces.new((outer[i][j], outer[i][j + 1], inner[i][j + 1], inner[i][j]))
        for j in (0, C - 1):
            for i in range(rows):
                i2 = (i + 1) % R
                bm.faces.new((outer[i][j], inner[i][j], inner[i2][j], outer[i2][j]))
        return outer

    def grid(self, c, size, n=8, rot=None):
        """subdivided plane (x by y) at c facing +Z."""
        nx, ny = n if isinstance(n, tuple) else (n, n)
        verts = [[self.bm.verts.new((c[0] - size[0] / 2 + size[0] * i / nx, c[1] - size[1] / 2 + size[1] * j / ny, c[2]))
                  for j in range(ny + 1)] for i in range(nx + 1)]
        for i in range(nx):
            for j in range(ny):
                self.bm.faces.new((verts[i][j], verts[i + 1][j], verts[i + 1][j + 1], verts[i][j + 1]))
        if rot is not None:
            self._xform([v for col in verts for v in col], (c[0], c[1], c[2]), None, rot)
        return verts

    def obj(self, name, mat, smooth=True, sharp_angle=None, recalc=True):
        me = bpy.data.meshes.new(name)
        if recalc:
            bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        self.bm.to_mesh(me)
        self.bm.free()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        if mat is not None:
            me.materials.append(mat)
        shade(ob, smooth, sharp_angle)
        return ob


def act(ob):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


def shade(ob, smooth=True, sharp_angle=None):
    """smooth shading; with sharp_angle (degrees) edges above the angle stay crisp (autosmooth)."""
    act(ob)
    if smooth:
        if sharp_angle is None:
            bpy.ops.object.shade_smooth()
        else:
            bpy.ops.object.shade_smooth_by_angle(angle=math.radians(sharp_angle))
    else:
        bpy.ops.object.shade_flat()


# ------------------------------------------------------------------ sculpt pass: union → remesh → smooth → decimate
def sculpt(ob, voxel, smooth_iters=6, target=None, smooth_factor=0.5, volume=True):
    """Union of overlapping shells (voxel remesh), Laplacian smoothing, then decimate to `target` triangles."""
    act(ob)
    me = ob.data
    me.remesh_voxel_size = voxel
    me.remesh_voxel_adaptivity = 0
    me.use_remesh_fix_poles = True
    bpy.ops.object.voxel_remesh()
    if smooth_iters > 0:
        md = ob.modifiers.new('smooth', 'LAPLACIANSMOOTH')
        md.iterations = smooth_iters
        md.lambda_factor = smooth_factor
        md.use_volume_preserve = volume
        bpy.ops.object.modifier_apply(modifier=md.name)
    tris = sum(len(p.vertices) - 2 for p in me.polygons)
    if target is not None and tris > target:
        md = ob.modifiers.new('dec', 'DECIMATE')
        md.decimate_type = 'COLLAPSE'
        md.ratio = target / tris
        md.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=md.name)
    shade(ob, True)
    return tri_count(ob)


def decimate(ob, target):
    tris = tri_count(ob)
    if tris <= target:
        return tris
    act(ob)
    md = ob.modifiers.new('dec', 'DECIMATE')
    md.decimate_type = 'COLLAPSE'
    md.ratio = target / tris
    md.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=md.name)
    return tri_count(ob)


def tri_count(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def merge(objs, name, target=None):
    """join objects into one mesh object (keeps vertex groups), remove unused material slots."""
    objs = [o for o in objs if o and o.name in bpy.data.objects]
    act(objs[0])
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    ob.data.name = name
    bpy.ops.object.material_slot_remove_unused()
    if target is not None:
        decimate(ob, target)
    return ob


# ------------------------------------------------------------------ vertex colours (numpy)
def paint(ob, fn, layer='Col'):
    """create/overwrite a POINT colour attribute from fn(P) — P: (N,3) float64 positions → (N,3) linear RGB."""
    me = ob.data
    n = len(me.vertices)
    co = np.zeros(n * 3)
    me.vertices.foreach_get('co', co)
    col = np.clip(np.asarray(fn(co.reshape(n, 3)), dtype=np.float64), 0, 1)
    if col.ndim == 1:
        col = np.repeat(col[None, :], n, axis=0)
    rgba = np.ones((n, 4))
    rgba[:, :3] = col
    if layer in ob.data.color_attributes:
        ob.data.color_attributes.remove(ob.data.color_attributes[layer])
    at = me.color_attributes.new(name=layer, type='FLOAT_COLOR', domain='POINT')
    at.data.foreach_set('color', rgba.ravel())
    ob.data.color_attributes.active_color = at
    ob.data.color_attributes.render_color_index = 0
    return at


def paint_indexed(objs, fn, bone_attr='bone'):
    """per-object colour: paint each object with fn(P, tag) and remember its bone for rigid skinning."""
    for ob, bone, tag in objs:
        paint(ob, lambda P, t=tag: fn(P, t))
        ob['_bone'] = bone


def hstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def _hash(ix, iy, iz, seed):
    h = (ix.astype(np.int64) * 73856093) ^ (iy.astype(np.int64) * 19349663) ^ (iz.astype(np.int64) * 83492791) ^ (int(seed) * 2654435761)
    h = (h ^ (h >> 13)) * 1274126177
    h = h ^ (h >> 16)
    return (h & 0xFFFFFF).astype(np.float64) / float(0x1000000)


def vnoise(P, freq, seed=0):
    """lattice value noise in [-1,1] (trilinear, smooth), vectorised over P (N,3)."""
    Q = P * freq
    i = np.floor(Q)
    f = Q - i
    f = f * f * (3 - 2 * f)
    ix, iy, iz = i[:, 0], i[:, 1], i[:, 2]
    c = _hash(ix, iy, iz, seed)
    out = np.zeros(len(P))
    w = np.zeros(len(P))
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                wgt = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                out += wgt * _hash(ix + dx, iy + dy, iz + dz, seed)
    return out * 2 - 1


def fbm(P, freq, seed=0, octaves=3, gain=0.5):
    s = np.zeros(len(P))
    a = 1.0
    for o in range(octaves):
        s += a * vnoise(P, freq * (2 ** o), seed + 17 * o)
        a *= gain
    return s / sum(gain ** o for o in range(octaves))


def worley(P, freq, seed=0, jitter=0.9):
    """F1 distance to jittered feature points on a 3D grid of cell size 1/freq → (N,) distances in cell units."""
    Q = P * freq
    i = np.floor(Q)
    best = np.full(len(P), 1e9)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                cx, cy, cz = i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz
                px = cx + 0.5 + jitter * (_hash(cx, cy, cz, seed) - 0.5)
                py = cy + 0.5 + jitter * (_hash(cx, cy, cz, seed + 101) - 0.5)
                pz = cz + 0.5 + jitter * (_hash(cx, cy, cz, seed + 202) - 0.5)
                d = (Q[:, 0] - px) ** 2 + (Q[:, 1] - py) ** 2 + (Q[:, 2] - pz) ** 2
                best = np.minimum(best, d)
    return np.sqrt(best)


def cellid(P, freq, seed=0):
    """id of the grid cell containing each point (for per-cell random values such as rosette sizes)."""
    i = np.floor(P * freq)
    return _hash(i[:, 0], i[:, 1], i[:, 2], seed)


def rosettes(P, freq, size, soft=0.12, seed=0, jitter=0.9, stretch=(1, 1, 1)):
    """spot mask (1 inside a spot) from Worley F1: spots of radius `size` (in cell units, 0..0.7)."""
    Q = P * np.array(stretch)
    f1 = worley(Q, freq, seed, jitter)
    sz = size * (0.6 + 0.8 * cellid(Q, freq, seed + 5))
    return 1 - hstep(sz - soft, sz + soft, f1)


def mix(a, b, k):
    """a, b colours (3,) or (N,3), k (N,) or scalar → blended (N,3)."""
    a = np.asarray(a, dtype=np.float64)
    b = np.asarray(b, dtype=np.float64)
    k = np.asarray(k, dtype=np.float64)
    if k.ndim == 2 or k.ndim == 0:
        return a * (1 - k) + b * k
    k = k[:, None]
    return a * (1 - k) + b * k


def fbm_col(a, b, P, freq, seed=0, octaves=2):
    k = (fbm(P, freq, seed, octaves) * 0.5 + 0.5)
    return mix(a, b, k)


def gyroid(P, freq):
    """TPMS gyroid pattern in [-1,1] — used for ornamental lattice (girih-like bands)."""
    Q = P * freq
    return np.sin(Q[:, 0]) * np.cos(Q[:, 1]) + np.sin(Q[:, 1]) * np.cos(Q[:, 2]) + np.sin(Q[:, 2]) * np.cos(Q[:, 0])


# ------------------------------------------------------------------ rigging
def armature(name, bones):
    """bones: list of (name, head, tail, parent). Returns the armature object (limb-aligned for skinning)."""
    ad = bpy.data.armatures.new(name)
    ob = bpy.data.objects.new(name, ad)
    bpy.context.scene.collection.objects.link(ob)
    act(ob)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for (n, h, t, p) in bones:
        b = ad.edit_bones.new(n)
        b.head = Vector(h)
        b.tail = Vector(t)
        b.roll = 0.0
        if p:
            b.parent = eb[p]
            b.use_connect = False
        eb[n] = b
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob


def auto_weights(meshes, rig):
    """parent_set(ARMATURE_AUTO); verifies every bone group got weights, otherwise falls back to envelope weights."""
    for o in meshes:
        act(o)
    for o in meshes:
        o.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    for o in meshes:
        groups = {g.index: 0.0 for g in o.vertex_groups}
        for v in o.data.vertices:
            for ge in v.groups:
                groups[ge.group] += ge.weight
        if not groups or min(groups.values()) <= 1e-6:
            print('AUTO-WEIGHTS incomplete on', o.name, {o.vertex_groups[i].name: round(w, 2) for i, w in groups.items() if w <= 1e-6})
            return False
    return True


def envelope_weights(meshes, rig):
    for o in meshes:
        act(o)
    for o in meshes:
        o.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_ENVELOPE')


def rigid(ob, bone):
    """bind a whole object to one bone (weight 1)."""
    if ob.name not in bpy.data.objects:
        return
    for g in list(ob.vertex_groups):
        ob.vertex_groups.remove(g)
    ob.vertex_groups.new(name=bone).add(range(len(ob.data.vertices)), 1.0, 'REPLACE')


def lock_weights(ob, mask_fn, bone):
    """force vertices where mask_fn(P) is True to 100% `bone` (keeps props / clothing rigid on top of auto weights)."""
    me = ob.data
    n = len(me.vertices)
    co = np.zeros(n * 3)
    me.vertices.foreach_get('co', co)
    sel = np.nonzero(np.asarray(mask_fn(co.reshape(n, 3)), dtype=bool))[0]
    if len(sel) == 0:
        return
    vg = ob.vertex_groups[bone] if bone in ob.vertex_groups else ob.vertex_groups.new(name=bone)
    # remove those vertices from all other groups, then add full weight
    for g in ob.vertex_groups:
        for i in sel:
            if g.index != vg.index:
                try:
                    g.remove([int(i)])
                except RuntimeError:
                    pass
    vg.add([int(i) for i in sel], 1.0, 'REPLACE')


def has_weights(ob):
    return bool(ob.vertex_groups) and any(v.groups for v in ob.data.vertices)


def weight(ob, fn):
    """analytic skin weights: fn(P) → {bone: (N,) weights} (P = (N,3) rest positions). Normalised, pruned (<0.02),
    at most 4 influences, every vertex bound (falls back to its strongest bone)."""
    me = ob.data
    n = len(me.vertices)
    co = np.zeros(n * 3)
    me.vertices.foreach_get('co', co)
    W = fn(co.reshape(n, 3))
    names = list(W)
    M = np.zeros((n, len(names)))
    for j, k in enumerate(names):
        w = np.asarray(W[k], dtype=np.float64)
        M[:, j] = w if w.ndim == 1 else w[:, 0]
    raw = M.copy()
    M = np.where(M < 0.02, 0.0, M)
    empty = M.sum(axis=1) <= 1e-9
    M[empty, raw[empty].argmax(axis=1)] = 1.0
    order = np.argsort(-M, axis=1)
    for r in range(4, M.shape[1]):
        M[np.arange(n), order[:, r]] = 0.0
    M /= M.sum(axis=1, keepdims=True)
    for g in list(ob.vertex_groups):
        ob.vertex_groups.remove(g)
    for j, k in enumerate(names):
        idx = np.nonzero(M[:, j] > 0)[0]
        if len(idx):
            vg = ob.vertex_groups.new(name=k)
            for i in idx:
                vg.add([int(i)], float(M[i, j]), 'REPLACE')
    return M


def bind(objs, rig):
    """ensure every object has the armature modifier and is parented to the rig (no double parenting)."""
    for ob in objs:
        act(ob)
        if ob.parent != rig:
            mw = ob.matrix_world.copy()
            ob.parent = rig
            ob.parent_type = 'OBJECT'
            ob.matrix_parent_inverse = rig.matrix_world.inverted()
            ob.matrix_world = mw
        if not any(m.type == 'ARMATURE' and m.object == rig for m in ob.modifiers):
            md = ob.modifiers.new('Armature', 'ARMATURE')
            md.object = rig
            md.use_vertex_groups = True


def upright(rig):
    """point every bone straight up with roll 0 (keep heads) → identity rest frames relative to the parents."""
    act(rig)
    bpy.ops.object.mode_set(mode='EDIT')
    for b in rig.data.edit_bones:
        b.tail = b.head + Vector((0, 0, 0.12))
        b.roll = 0.0
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.context.view_layer.update()


# ------------------------------------------------------------------ export
def export(path, rig=None):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    kwargs = dict(filepath=path, export_format='GLB', export_apply=True, export_yup=True, export_animations=False,
                  export_vertex_color='ACTIVE', export_texcoords=False, export_normals=True, use_selection=False,
                  export_materials='EXPORT', export_extras=False, export_skins=True)
    try:
        bpy.ops.export_scene.gltf(**kwargs)
    except TypeError:
        kwargs.pop('export_vertex_color')
        kwargs['export_vertex_color'] = 'ACTIVE'
        bpy.ops.export_scene.gltf(**kwargs)
    return os.path.getsize(path)


def report(path):
    """(tris, verts, bytes, bones) from the written glb."""
    import json, struct
    b = open(path, 'rb').read()
    ln = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + ln])
    tris = 0
    verts = 0
    for m in j['meshes']:
        for p in m['primitives']:
            acc = j['accessors'][p['indices']] if 'indices' in p else j['accessors'][p['attributes']['POSITION']]
            tris += acc['count'] // 3
            verts += j['accessors'][p['attributes']['POSITION']]['count']
    bones = [j['nodes'][n]['name'] for s in j.get('skins', []) for n in s['joints']]
    return tris, verts, len(b), bones


# ------------------------------------------------------------------ in-Blender preview (software GL / Cycles CPU)
def _render_setup(scene, engine):
    scene.render.engine = engine
    scene.render.image_settings.file_format = 'PNG'
    scene.render.film_transparent = False
    if engine == 'CYCLES':
        scene.cycles.samples = 24
        scene.cycles.device = 'CPU'
        scene.cycles.use_denoising = True
        scene.cycles.max_bounces = 4
        scene.render.resolution_percentage = 100
        scene.view_settings.view_transform = 'AgX'
        w = bpy.data.worlds.new('preview_world')
        scene.world = w
        w.use_nodes = True
        bg = w.node_tree.nodes['Background']
        bg.inputs[0].default_value = (0.36, 0.58, 0.86, 1)
        bg.inputs[1].default_value = 0.9
    else:
        scene.view_settings.view_transform = 'Standard'
        sh = scene.display.shading
        sh.light = 'STUDIO'
        sh.studio_light = 'Default'
        sh.studiolight_rotate_z = math.radians(-30)
        sh.show_specular_highlight = True
        sh.color_type = 'VERTEX'
        sh.show_shadows = True
        sh.shadow_intensity = 0.5
        sh.show_cavity = True
        sh.cavity_type = 'WORLD'
        sh.cavity_ridge_factor = 0.6
        sh.cavity_valley_factor = 1.2
        sh.show_object_outline = True
        sh.object_outline_color = (0.09, 0.05, 0.04)
        sh.background_type = 'WORLD'


VIEWS = {'front': (180, 8), 'back': (0, 8), 'right': (90, 5), 'left': (-90, 5), 'q34': (135, 12), 'q34b': (40, 12),
         'game': (12, 26), 'top': (0, 80)}


def sheet(out_png, views=('front', 'right', 'back', 'q34', 'game', 'left'), res=320, engine='BLENDER_WORKBENCH', lens=50, pad=1.08, floor=True, focus=None):
    """render `views` of the whole scene into one contact sheet (Blender's Workbench with vertex colours, or Cycles CPU)."""
    import numpy as np
    scene = bpy.context.scene
    objs = [o for o in scene.objects if o.type in ('MESH', 'ARMATURE') and not o.hide_render and not o.name.startswith('pv_')]
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in objs:
        if o.type != 'MESH':
            continue
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        pts += [mw @ v.co for v in me.vertices]
        ev.to_mesh_clear()
    if not pts:
        return None
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (lo + hi) * 0.5
    radius = max((hi - lo).length * 0.5, 0.3)
    if focus:   # (center, radius): frame a region (close-ups)
        center, radius = Vector(focus[0]), focus[1]
    cam_d = bpy.data.cameras.new('pv_cam')
    cam_d.lens = lens
    cam = bpy.data.objects.new('pv_cam', cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam
    fov = 2 * math.atan(cam_d.sensor_width * 0.5 / lens)
    dist = radius * pad / math.sin(fov * 0.5)
    if floor and engine == 'CYCLES':
        fme = bpy.data.meshes.new('pv_floor')
        fme.from_pydata([(-20, -20, lo.z), (20, -20, lo.z), (20, 20, lo.z), (-20, 20, lo.z)], [], [(0, 1, 2, 3)])
        fm = material('pv_floor_mat', '#9fbf72', roughness=1.0)
        fme.materials.append(fm)
        fl = bpy.data.objects.new('pv_floor', fme)
        scene.collection.objects.link(fl)
        sun_d = bpy.data.lights.new('pv_sun', 'SUN')
        sun_d.energy = 3.2
        sun_d.angle = math.radians(8)
        sun = bpy.data.objects.new('pv_sun', sun_d)
        scene.collection.objects.link(sun)
        sun.rotation_euler = (math.radians(50), 0, math.radians(-125))
    _render_setup(scene, engine)
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    tiles = []
    for i, v in enumerate(views):
        yaw, pitch = (VIEWS[v] if isinstance(v, str) else v)
        th, ph = math.radians(yaw), math.radians(pitch)
        cam.location = center + Vector((math.cos(ph) * math.sin(th), -math.cos(ph) * math.cos(th), math.sin(ph))) * dist
        cam.rotation_euler = (math.pi / 2 - ph, 0, th)
        scene.render.filepath = out_png + f'.part{i}.png'
        bpy.context.view_layer.update()
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(scene.render.filepath, check_existing=False)
        im.colorspace_settings.name = 'Non-Color'
        px = np.zeros(res * res * 4, dtype=np.float32)
        im.pixels.foreach_get(px)
        bpy.data.images.remove(im)
        if os.path.exists(scene.render.filepath):
            os.remove(scene.render.filepath)
        tiles.append(px.reshape(res, res, 4))
    n = len(tiles)
    cols = 3 if n not in (2, 4) else 2
    rows = (n + cols - 1) // cols
    S = np.ones((rows * res, cols * res, 4), dtype=np.float32)  # Blender pixel rows run bottom-up: fill rows inverted
    for i, t in enumerate(tiles):
        r, c = (rows - 1) - (i // cols), i % cols
        S[r * res:(r + 1) * res, c * res:(c + 1) * res] = t
    out = bpy.data.images.new('sheet', S.shape[1], S.shape[0], alpha=True)
    out.colorspace_settings.name = 'Non-Color'
    out.pixels.foreach_set(S.ravel())
    out.filepath_raw = out_png
    out.file_format = 'PNG'
    out.save()
    bpy.data.images.remove(out)
    bpy.data.objects.remove(cam)
    bpy.data.cameras.remove(cam_d)
    if engine == 'CYCLES':
        for o in ('pv_floor', 'pv_sun'):
            if o in bpy.data.objects:
                bpy.data.objects.remove(bpy.data.objects[o])
    return out_png


OPT = {}


def argv(default_glb=None):
    """args after '--' (dash-free: Blender keeps parsing '--xxx' options): <out.glb> [render=DIR] [cy] [views=a,b]
    [res=320] [noexport] [norender]; returns (glb, render_dir, flags)."""
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    pos = [x for x in a if '=' not in x and not x.endswith('.blend')]
    glb = pos[0] if pos and (pos[0].endswith('.glb') or default_glb is None or '/' in pos[0]) else default_glb
    OPT.clear()
    for x in a:
        if '=' in x:
            k, v = x.split('=', 1)
            OPT[k] = v
    flags = [x for x in a if '=' not in x and x is not (pos[0] if pos else None)]
    rdir = OPT.get('render') if OPT.get('render') != '-' else None
    if rdir is None and 'norender' not in flags and glb:
        rdir = '/tmp/hk-blender-preview'
    return glb, (os.path.abspath(rdir) if rdir else None), flags


def run(build, script_file, default_name):
    """entry point: build() → glb + optional preview sheets (Workbench always, Cycles with 'cy')."""
    glb, rdir, flags = argv(default_glb=default_name)
    t0 = time.time()
    reset()
    rig, meshes = build()
    if 'noexport' not in flags and glb:
        size = export(glb)
        tris, verts, size, bones = report(glb)
        print(f'EXPORTED {glb}: tris={tris} verts={verts} bytes={size} bones={len(bones)} time={time.time() - t0:.1f}s')
        print('BONES', ' '.join(bones))
    if rdir:
        os.makedirs(rdir, exist_ok=True)
        name = os.path.splitext(os.path.basename(glb or script_file))[0]
        for o in bpy.data.objects:   # hide=<prefix,prefix> — keep some meshes out of the sheets (e.g. the other witch form)
            if any(o.name.startswith(p) for p in OPT.get('hide', '').split(',') if p):
                o.hide_render = True
        views = tuple(OPT.get('views', 'front,right,back,q34,game,left').split(','))
        res = int(OPT.get('res', 320))
        focus = None
        if 'focus' in OPT:   # focus=x,y,z,r
            f = [float(v) for v in OPT['focus'].split(',')]
            focus = (f[:3], f[3])
        t1 = time.time()
        p = sheet(os.path.join(rdir, name + '-wb.png'), views=views, res=res, focus=focus)
        print('SHEET', p, f'{time.time() - t1:.1f}s')
        if 'cy' in flags:
            p = sheet(os.path.join(rdir, name + '-cy.png'), views=views, res=max(260, int(res * 0.9)), engine='CYCLES', focus=focus)
            print('SHEET', p, f'{time.time() - t1:.1f}s')
    return rig, meshes


# ------------------------------------------------------------------ reusable character parts
def scale_mesh(ob, s):
    """scale a mesh's vertices about the origin (after the parts are built, before painting)."""
    if s != 1.0:
        ob.data.transform(Matrix.Scale(s, 4))


def humanoid(mats, spec):
    """Standing biped built at 1.8 m (then scaled to spec['height']), facing +Y, arms hanging, legs straight.
    spec: { height, bulk: {torso, arm, leg}, head_scale, belly, jaw (big lower jaw), neck_len, lean (torso bent fwd),
            bare (no feet), leg_len, hunch }.
    Returns dict: objs [(ob, None, 'body')] (single sculpted mass), bones [(name, head, tail, parent)] (scaled),
    masks(P) → {head, jaw, arm, fore, hand, leg, lower, boot, torso, hips} soft masks in scaled coordinates."""
    bt = spec.get('bulk', {})
    B = lambda k: bt.get(k, 1.0)
    S = spec.get('height', 1.8) / 1.8
    HS = spec.get('head_scale', 1.0)
    lean = spec.get('lean', 0.0)
    belly = spec.get('belly', 1.0)
    ll = spec.get('leg_len', 1.0)
    m = M()
    # joints (unit scale, pre-lean)
    hip = 0.95 * ll
    knee = 0.50 * ll
    ank = 0.09 * ll
    sh = 1.42
    nk = spec.get('neck_len', 0.12)
    sw = 0.21 * B('torso')
    # ---- legs + feet
    if not spec.get('bare'):
        for sx in (-1, 1):
            x = sx * 0.105 * B('leg')
            m.sweep([(x, 0, hip + 0.06, 0.088 * B('leg'), 0.09 * B('leg')), (x, 0, 0.78 * ll, 0.078 * B('leg'), 0.08 * B('leg')), (x, 0.005, 0.62 * ll, 0.066 * B('leg'), 0.07 * B('leg')),
                     (x, 0.01, knee, 0.058 * B('leg'), 0.062 * B('leg')), (x, 0.005, 0.40 * ll, 0.05 * B('leg'), 0.052 * B('leg')), (x, 0.0, 0.2 * ll, 0.042 * B('leg'), 0.045 * B('leg')), (x, 0.0, ank + 0.02, 0.04 * B('leg'), 0.042 * B('leg'))], sections=12, steps=2, cap1=False)
            m.sweep([(x, -0.03, ank + 0.03, 0.042 * B('leg'), 0.045 * B('leg')), (x, 0.08, ank + 0.0, 0.045 * B('leg'), 0.04 * B('leg')), (x, 0.2 * B('leg'), 0.02, 0.012, 0.01)], sections=10, steps=2)
    # ---- pelvis + torso loft (front / back radii), bent forward by `lean`
    def tz(z):
        return z
    ty = lambda z: -lean * (z - hip) ** 1.6 * 0.5
    m.ell((0, 0, hip + 0.02), (0.16 * B('torso'), 0.11 * B('torso'), 0.09 * B('torso')))
    T = spec.get('torso') or [(hip, 0.15, 0.10 * belly, 0.10), (hip + 0.14, 0.155, 0.11 * belly, 0.105), (hip + 0.30, 0.19, 0.13 * belly, 0.11), (hip + 0.43, 0.21, 0.12, 0.10), (sh, 0.17 * B('torso'), 0.09, 0.08)]
    ctrl = []
    for (z, rx, rf, rb) in T:
        ctrl.append((0, ty(z), z, rx * B('torso'), rf * belly if rf > 0 else rf, rb * belly if rb > 0 else rb))
    # upward sweep: U = +Y, so the 5th value is the front radius and the 6th the back radius
    m.sweep(ctrl, sections=18, steps=2, power=2.3)
    for sx in (-1, 1):
        m.ell((sx * 0.085 * B('torso'), ty(hip + 0.34) + 0.085, hip + 0.33), (0.09 * B('torso'), 0.05, 0.075))        # pec
        m.ell((sx * 0.09 * B('torso'), ty(hip + 0.33) - 0.085, hip + 0.31), (0.09 * B('torso'), 0.05, 0.09))          # back
        m.ell((sx * sw, ty(sh), sh - 0.02), (0.075 * B('arm'), 0.08 * B('arm'), 0.075 * B('arm')))                  # deltoid
    m.sweep([(0, ty(sh - 0.02), sh - 0.02, 0.085 * B('torso'), 0.08 * B('torso')), (0, ty(sh), sh + nk * 0.5, 0.062 * B('torso'), 0.06 * B('torso')), (0, ty(sh) + 0.01, sh + nk + 0.05, 0.058 * B('torso'), 0.058 * B('torso'))], sections=12, steps=2, cap1=False)
    # ---- head (scaled about its centre) + face
    hc = (0, ty(sh) + 0.01, sh + nk + 0.15 * HS)
    hv = []
    hv += m.ell(hc, (0.095, 0.105, 0.105), seg=16, ring=12)
    jaw = spec.get('jaw', 1.0)
    hv += m.ell((hc[0], hc[1] + 0.065, hc[2] - 0.045), (0.078, 0.065 * jaw, 0.08))
    hv += m.ell((hc[0], hc[1] + 0.07, hc[2] - 0.11), (0.06 * jaw, 0.05 * jaw, 0.04))
    hv += m.ell((hc[0], hc[1] + 0.05, hc[2] - 0.075), (0.085 * jaw, 0.075 * jaw, 0.05 * jaw))   # lower jaw block
    hv += [v for ring in m.sweep([(hc[0], hc[1] + 0.10, hc[2] + 0.03, 0.02, 0.015), (hc[0], hc[1] + 0.13, hc[2] - 0.02, 0.024, 0.022), (hc[0], hc[1] + 0.145, hc[2] - 0.045, 0.026, 0.02)], sections=8, steps=2) for v in ring]
    for sx in (-1, 1):
        hv += m.ell((hc[0] + sx * 0.07, hc[1] + 0.045, hc[2] - 0.045), (0.045, 0.045, 0.042))
        hv += m.ell((hc[0] + sx * 0.113, hc[1] - 0.005, hc[2]), (0.02, 0.018, 0.038))
    import bmesh
    bmesh.ops.transform(m.bm, matrix=Matrix.Translation(Vector(hc)) @ Matrix.Scale(HS, 4) @ Matrix.Translation(-Vector(hc)), verts=list(set(v for v in hv)))
    # ---- arms + hands
    if not spec.get('noarms'):
        for sx in (-1, 1):
            e = (sx * (0.19 * B('torso') + 0.045 * B('arm')), ty(sh) + 0.01, sh - 0.28)
            w = (sx * (0.19 * B('torso') + 0.06 * B('arm')), ty(sh) + 0.03, sh - 0.50)
            m.sweep([(sx * 0.19 * B('torso'), ty(sh), sh - 0.02, 0.08 * B('arm'), 0.08 * B('arm')), (sx * (0.19 * B('torso') + 0.03 * B('arm')), ty(sh) + 0.005, sh - 0.14, 0.068 * B('arm'), 0.068 * B('arm')),
                     (e[0], e[1], e[2], 0.058 * B('arm'), 0.058 * B('arm')), (sx * (0.19 * B('torso') + 0.055 * B('arm')), ty(sh) + 0.025, sh - 0.40, 0.056 * B('arm'), 0.056 * B('arm')), (w[0], w[1], w[2], 0.044 * B('arm'), 0.044 * B('arm'))], sections=10, steps=2, cap1=False)
            m.ell((sx * (w[0] + 0.005 * B('arm')), w[1] + 0.02, w[2] - 0.06), (0.04 * B('arm'), 0.05 * B('arm'), 0.058 * B('arm')))
    body = m.obj('body', mats['vc'])
    K_sculpt(body, spec)
    scale_mesh(body, S)
    tz_ = np.array([c[2] for c in ctrl]) * S
    trx = np.array([c[3] for c in ctrl]) * S
    J = dict(hip=hip * S, knee=knee * S, ank=ank * S, sh=sh * S, sw=sw * S, head_c=(hc[0] * S, hc[1] * S, hc[2] * S), elbow=(0.235 * B('arm') * S, (ty(sh) + 0.01) * S, (sh - 0.28) * S), wrist_z=(sh - 0.50) * S, S=S, HS=HS, B=B, lean=lean, ll=ll, torso_z=tz_, torso_rx=trx)
    bones = [('root', (0, 0, 0), (0, 0.3 * S, 0), None), ('body', (0, 0, J['hip']), (0, ty(hip) * S, J['hip'] + 0.2 * S), 'root'),
             ('head', (0, ty(sh) * S, sh * S), (0, ty(sh) * S + 0.02 * S, sh * S + 0.3 * S), 'body')]
    if spec.get('jawbone'):
        bones.append(('jaw', (hc[0] * S, (hc[1] + 0.05) * S, (hc[2] - 0.07) * S), (hc[0] * S, (hc[1] + 0.14) * S, (hc[2] - 0.075) * S), 'head'))
    for sx, nm in ((-1, 'L'), (1, 'R')):
        ex, ey, ez = J['elbow']
        bones += [('arm_%s_upper' % nm, (sx * 0.19 * B('torso') * S, ty(sh) * S, (sh - 0.02) * S), (sx * ex, ey, ez), 'body'),
                  ('arm_%s_fore' % nm, (sx * ex, ey, ez), (sx * (0.19 * B('torso') + 0.06 * B('arm')) * S, (ty(sh) + 0.03) * S, J['wrist_z']), 'arm_%s_upper' % nm)]
        if not spec.get('bare'):
            x = sx * 0.105 * B('leg') * S
            bones += [('leg_%s_upper' % nm, (x, 0, hip * S), (x, 0.01 * S, knee * S), 'body'), ('leg_%s_lower' % nm, (x, 0.01 * S, knee * S), (x, 0, ank * S), 'leg_%s_upper' % nm)]

    def masks(P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        hc_z = J['head_c'][2]
        head = hstep(sh * S - 0.02 * S, sh * S + 0.04 * S, z)
        tw = np.interp(z, J['torso_z'], J['torso_rx'])      # torso half-width at this height
        arm = hstep(tw + 0.025 * S, tw + 0.06 * S, x) * hstep(J['wrist_z'] - 0.12 * S, J['wrist_z'] - 0.05 * S, z) * (1 - head) if not spec.get('bare') else np.zeros(len(P))
        hand = hstep(J['sw'] * 0.9, J['sw'] * 1.0, x) * (z < J['wrist_z'] - 0.03 * S) * (z > J['wrist_z'] - 0.16 * S)
        if spec.get('bare'):
            hand = hstep(J['sw'] * 0.9, J['sw'] * 1.0, x) * (z < J['wrist_z'] - 0.03 * S) * (z > J['wrist_z'] - 0.16 * S)
        fore = arm * (1 - hstep(J['elbow'][2] - 0.06 * S, J['elbow'][2] + 0.06 * S, z))
        leg = hstep(J['hip'] + 0.08 * S, J['hip'] - 0.02 * S, z) * (1 - arm - hand)
        lower = leg * hstep(J['knee'] + 0.08 * S, J['knee'] - 0.08 * S, z)
        boot = hstep(J['ank'] + 0.12 * S, J['ank'] + 0.04 * S, z)
        torso = hstep(J['hip'] - 0.02 * S, J['hip'] + 0.10 * S, z) * np.maximum(0, 1 - arm - hand - head)
        jaw = np.zeros(len(P))
        if spec.get('jawbone'):
            jaw = head * hstep(hc_z - 0.03 * S * J['HS'], hc_z - 0.08 * S * J['HS'], z) * (y > J['head_c'][1] + 0.03 * S * J['HS'])
        return dict(head=head, arm=arm, fore=fore, hand=hand, leg=leg, lower=lower, boot=boot, torso=torso, hips=1 - leg - torso - arm - hand - head, jaw=jaw)
    return dict(objs=[(body, None, 'body')], bones=bones, masks=masks, J=J, S=S, head_c=J['head_c'])


def K_sculpt(body, spec):
    sculpt(body, spec.get('voxel', 0.022), smooth_iters=6, target=spec.get('target', 3800))


def humanoid_weights(ob, masks, extra=None, leg_bones=True):
    """standard biped skin weights from the humanoid masks (plus optional extra bone weights from extra(P) → {bone: w}).
    leg_bones=False: legless (robed) bodies — the leg mask folds into the body bone."""
    def w(P):
        mm = masks(P)
        base = mm['torso'] + mm['hips'] * 0.35 + (0 if leg_bones else mm['leg'] + mm['lower'])
        out = {'body': np.maximum(0, base), 'head': mm['head'] * (1 - mm['jaw'])}
        if 'jaw' in (extra or {}) or mm['jaw'].max() > 0:
            out['jaw'] = mm['jaw']
        out['arm_L_upper'] = mm['arm'] * (1 - mm['fore'] / np.maximum(mm['arm'], 1e-6)) * (P[:, 0] < 0)
        out['arm_R_upper'] = mm['arm'] * (1 - mm['fore'] / np.maximum(mm['arm'], 1e-6)) * (P[:, 0] > 0)
        out['arm_L_fore'] = mm['fore'] * (P[:, 0] < 0) + mm['hand'] * (P[:, 0] < 0)
        out['arm_R_fore'] = mm['fore'] * (P[:, 0] > 0) + mm['hand'] * (P[:, 0] > 0)
        if leg_bones:
            out['leg_L_upper'] = mm['leg'] * (1 - mm['lower'] / np.maximum(mm['leg'], 1e-6)) * (P[:, 0] < 0)
            out['leg_R_upper'] = mm['leg'] * (1 - mm['lower'] / np.maximum(mm['leg'], 1e-6)) * (P[:, 0] > 0)
            out['leg_L_lower'] = mm['lower'] * (P[:, 0] < 0)
            out['leg_R_lower'] = mm['lower'] * (P[:, 0] > 0)
        if extra:
            for k, v in extra(P, mm).items():
                out[k] = np.maximum(out.get(k, 0), v)
        return out
    weight(ob, w)


def finalize(objs, bones, mats, names, target_default=None):
    """armature → bind → upright → merge the objects by material into one skinned mesh per material.
    names: {material_key: (mesh_name, tri_target or None)}; objects are matched by their first material."""
    rig = armature('rig', bones)
    all_objs = [o for (o, _, _) in objs]
    bind(all_objs, rig)
    upright(rig)
    meshes = []
    groups = {key: [o for (o, _, _) in objs if o.data.materials[0] is mat] for key, mat in mats.items()}   # before any merge
    for key, mat in mats.items():
        group = groups[key]
        if not group:
            continue
        name, target = names[key]
        ob = merge(group, name, target=target if target else target_default)
        if not any(m.type == 'ARMATURE' for m in ob.modifiers):
            md = ob.modifiers.new('Armature', 'ARMATURE')
            md.object = rig
            ob.parent = rig
        meshes.append(ob)
    return rig, meshes


def rigid_all(objs, skip=('body',)):
    """rigid-bind every tagged object (bone given) — call after the main body weights."""
    for (ob, bone, tag) in objs:
        if bone and ob.name not in bpy.data.objects:
            continue
        if bone:
            rigid(ob, bone)


def quadruped(mats, spec):
    """Standing quadruped facing +Y (head at +Y, feet on z = 0), built to size directly (metres).
    spec: { L (nose→rump length), Hh (withers height), bulk, leg_len (0..1.2), neck_ang (rad from horizontal), neck_len,
            head_scale, muzzle, wool (bumpy body), leg_bones (2 = upper/lower, 1 = single), voxel, target, belly, leg_r }
    Returns dict: objs [(body_ob, None, 'body')], bones, masks(P) → {head, jaw, neck, leg_FL/FR/BL/BR, lower_*, torso, tail},
    J (joints), HR (head radius)."""
    L, Hh = spec['L'], spec['Hh']
    bulk = spec.get('bulk', 1.0)
    ll = spec.get('leg_len', 1.0)
    hs = spec.get('head_scale', 1.0)
    muz = spec.get('muzzle', 1.0)
    hw = 0.13 * L * bulk                      # half-width of the barrel
    zc = 0.72 * Hh                            # barrel centre height
    ru, rd = 0.24 * Hh * spec.get('belly', 1.0), 0.22 * Hh
    y_ch, y_rp = 0.33 * L, -0.42 * L          # chest / rump
    sh_y, hp_y = 0.27 * L, -0.36 * L
    sh_z, kn_z = 0.68 * Hh * ll, 0.36 * Hh * ll
    na = spec.get('neck_ang', 0.8)
    nl = spec.get('neck_len', 0.22 * L)
    n0 = Vector((0, y_ch - 0.02 * L, zc + ru * 0.5))
    n1 = n0 + Vector((0, math.cos(na), math.sin(na))) * nl
    hr = 0.075 * L * hs                       # head radius
    hc = n1 + Vector((0, 0.5 * hr, 0.35 * hr))    # head centre
    m = M()
    # ---- barrel (rump → chest), asymmetric (back / belly)
    if spec.get('wool'):
        m.sweep([(0, y_rp, zc, hw * 0.75, ru * 0.75, rd * 0.8), (0, y_rp + 0.12 * L, zc, hw * 1.05, ru * 1.1, rd * 1.1),
                 (0, -0.05 * L, zc - 0.02 * Hh, hw * 1.15, ru * 1.1, rd * 1.2), (0, y_ch - 0.1 * L, zc, hw * 1.1, ru * 1.1, rd * 1.05),
                 (0, y_ch, zc + 0.02 * Hh, hw * 0.95, ru, rd * 0.9)], sections=20, steps=2)
        for i in range(spec.get('lumps', 22)):   # wool lumps around the barrel (golden-angle spiral)
            a = i * 2.399963
            yy = y_rp + 0.1 * L + (i / float(spec.get('lumps', 22))) * (y_ch - y_rp - 0.2 * L)
            rr = hr * spec.get('lump_r', 1.3)
            m.ell((math.sin(a) * hw * 1.0, yy, zc + math.cos(a) * ru * 0.9), (rr, rr * 1.1, rr), seg=8, ring=6)
    else:
        m.sweep([(0, y_rp, zc, hw * 0.8, ru * 0.85, rd * 0.85), (0, y_rp + 0.12 * L, zc, hw * 1.02, ru * 1.0, rd * 1.1),
                 (0, -0.05 * L, zc - 0.02 * Hh, hw * 0.86, ru * 1.0, rd * 1.2), (0, y_ch - 0.1 * L, zc, hw * 1.05, ru * 1.15, rd * 1.2),
                 (0, y_ch, zc + 0.02 * Hh, hw * 0.95, ru * 1.05, rd * 1.0)], sections=20, steps=2)
        for sx in (-1, 1):   # shoulder / thigh masses
            m.ell((sx * hw * 0.72, sh_y, zc - 0.08 * Hh), (hw * 0.7, 0.15 * L, 0.24 * Hh))
            m.ell((sx * hw * 0.8, hp_y, zc - 0.1 * Hh), (hw * 0.78, 0.18 * L, 0.3 * Hh))
    # ---- neck + head
    m.sweep([(0, y_ch - 0.06 * L, zc + ru * 0.4, hw * 0.8, hw * 0.8), (n0.x, n0.y, n0.z, hw * 0.62, hw * 0.62), (n1.x, n1.y, n1.z, hr * 0.9, hr * 0.9)], sections=14, steps=2, cap0=False, cap1=False)
    hv = []
    hv += m.ell(hc, (hr, hr * 1.05, hr * 0.95), seg=16, ring=12)
    hv += m.ell((hc.x, hc.y + hr * 0.55 * muz, hc.z - hr * 0.25), (hr * 0.55, hr * 0.75 * muz, hr * 0.55))           # muzzle
    hv += m.ell((hc.x, hc.y + hr * 1.1 * muz, hc.z - hr * 0.2), (hr * 0.42, hr * 0.4, hr * 0.35))                      # nose
    hv += m.ell((hc.x, hc.y + hr * 0.4, hc.z - hr * 0.75), (hr * 0.75, hr * 0.75 * muz, hr * 0.35))                   # jaw block
    for sx in (-1, 1):
        hv += m.ell((hc.x + sx * hr * 0.8, hc.y - hr * 0.2, hc.z + hr * 0.2), (hr * 0.3, hr * 0.3, hr * 0.3)) if spec.get('cheek') else []
    import bmesh
    bmesh.ops.transform(m.bm, matrix=Matrix.Translation(hc) @ Matrix.Scale(hs, 4) @ Matrix.Translation(-hc), verts=list(set(v for v in hv)))
    # ---- legs
    legs = {}
    for sx, side in ((-1, 'L'), (1, 'R')):
        for front, pos in ((True, 'F'), (False, 'B')):
            x = sx * hw * 0.85
            if front:
                piv = (x, sh_y, sh_z); knee = (x, sh_y + 0.02 * L, kn_z); foot = (x, sh_y - 0.01 * L, 0.0)
            else:
                piv = (x, hp_y, sh_z); knee = (x, hp_y + 0.06 * L, kn_z); foot = (x, hp_y - 0.02 * L, 0.0)
            legs[pos + side] = (piv, knee, foot)
            lr = 0.055 * L * bulk * spec.get('leg_r', 1.0) * (0.75 if spec.get('wool') else 1.0)
            m.sweep([(piv[0], piv[1], piv[2] + 0.08 * Hh, lr * 1.5, lr * 1.6), (piv[0], piv[1], piv[2] - 0.02 * Hh, lr * 1.25, lr * 1.35),
                     (knee[0], knee[1], knee[2], lr * 0.95, lr * 1.0), (foot[0], foot[1], foot[2] + 0.03, lr * 0.8, lr * 0.9)], sections=10, steps=2, cap0=False)
            m.sweep([(foot[0], foot[1] - 0.02 * L, foot[2] + 0.05, lr * 0.85, lr * 0.9), (foot[0], foot[1] + 0.045 * L, foot[2] + 0.03, lr * 0.9, lr * 0.8), (foot[0], foot[1] + 0.07 * L, foot[2] + 0.01, 0.01, 0.01)], sections=8, steps=2)
    body = m.obj('body', mats['vc'])
    sculpt(body, spec.get('voxel', 0.03), smooth_iters=spec.get('smooth', 5), target=spec.get('target', 3000))
    # ---- tail (separate thin loft, weighted by its own parameter)
    tail_len = spec.get('tail_len', 0.3 * L)
    t0 = (0, y_rp - 0.02 * L, zc + ru * 0.3)
    tdir = Vector((0, -1.0, spec.get('tail_drop', 0.6))).normalized()
    t2 = tuple(Vector(t0) + tdir * tail_len)
    t1 = tuple(Vector(t0) + tdir * tail_len * 0.5)
    if spec.get('tail_mesh', True):
        tr = 0.016 * L * bulk
        m = K.M() if False else M()
        m.sweep([(t0[0], t0[1], t0[2], tr * 1.1, tr * 1.1), (t1[0], t1[1], t1[2], tr * 0.85, tr * 0.85), (t2[0], t2[1], t2[2], tr * 0.6, tr * 0.6)], sections=8, steps=2, cap0=False)
        tail_ob = m.obj('tail', mats['vc'])
    else:
        tail_ob = None
    # ---- bones
    nb1 = n0 + Vector((0, math.cos(na), math.sin(na))) * nl
    bones = [('root', (0, 0, 0), (0, 0.3, 0), None),
             ('body', (0, -0.05 * L, zc), (0, -0.05 * L, zc + 0.3), 'root'),
             ('neck', (n0.x, n0.y, n0.z), (nb1.x, nb1.y, nb1.z), 'body'),
             ('head', (n1.x, n1.y, n1.z), (hc.x, hc.y, hc.z + hr * 1.5), 'neck')]
    if spec.get('jawbone', True):
        bones.append(('jaw', (hc.x, hc.y - hr * 0.3, hc.z - hr * 0.6), (hc.x, hc.y + hr * 1.1 * muz, hc.z - hr * 0.6), 'head'))
    for pos, side in (('F', 'L'), ('F', 'R'), ('B', 'L'), ('B', 'R')):
        piv, knee, foot = legs[pos + side]
        nm = 'leg_%s%s' % (pos, side)
        if spec.get('leg_bones', 2) == 2:
            bones += [(nm + '_upper', piv, knee, 'body'), (nm + '_lower', knee, foot, nm + '_upper')]
        else:
            bones.append((nm, (piv[0], piv[1], 0.0), (piv[0], piv[1], 0.3), 'body'))
    tb = spec.get('tail_bones', 2)
    if tb == 2:
        bones += [('tail_1', t0, t1, 'body'), ('tail_2', t1, t2, 'tail_1')]
    elif tb == 1:
        bones.append(('tail', t0, t2, 'body'))
    hw_l = hw * 0.85

    def masks(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        ax = np.abs(x)
        neck_dir = np.array([0, math.cos(na), math.sin(na)])
        t = ((P - np.array(n0)) @ neck_dir) / nl
        head = hstep(0.85, 1.1, t)
        neck = (1 - head) * hstep(-0.25, 0.1, t)
        out = dict(head=head, neck=neck)
        out['jaw'] = head * hstep(hc[2] - hr * 0.35, hc[2] - hr * 0.6, z) * (y > hc[1] - hr * 0.2) if spec.get('jawbone', True) else np.zeros(len(P))
        legsum = np.zeros(len(P))
        for pos, side in (('F', 'L'), ('F', 'R'), ('B', 'L'), ('B', 'R')):
            piv, knee, foot = legs[pos + side]
            sgn = (x < 0) if side == 'L' else (x > 0)
            lat = hstep(hw_l * 0.55, hw_l * 0.9, ax)
            fy = hstep(piv[1] - 0.17 * L, piv[1] - 0.12 * L, y) * (1 - hstep(piv[1] + 0.12 * L, piv[1] + 0.17 * L, y))
            leg = lat * hstep(0.78 * Hh, 0.55 * Hh, z) * fy * sgn
            leg *= 1 - neck - head
            out['leg_' + pos + side] = leg
            out['lower_' + pos + side] = leg * hstep(kn_z + 0.06 * Hh, kn_z - 0.04 * Hh, z) if spec.get('leg_bones', 2) == 2 else np.zeros(len(P))
            legsum = np.maximum(legsum, leg)
        tail = hstep(y_rp - 0.0 * L, y_rp - 0.06 * L, -y) * hstep(0.45 * Hh, 0.6 * Hh, z)
        out['tail'] = tail
        out['torso'] = np.clip(1 - head - neck - legsum - tail, 0, 1)
        return out
    J = dict(hc=tuple(hc), hr=hr, hw=hw, zc=zc, L=L, Hh=Hh, legs=legs, n0=tuple(n0), n1=tuple(n1), y_rp=y_rp, y_ch=y_ch, sh_y=sh_y, hp_y=hp_y, kn_z=kn_z, ru=ru, rd=rd, t0=t0, t2=t2, tdir=tuple(tdir), tail_len=tail_len, bulk=bulk)
    objs = [(body, None, 'body')] + ([(tail_ob, None, 'tail')] if tail_ob else [])
    return dict(objs=objs, bones=bones, masks=masks, J=J)


def quadruped_weights(objs, masks, leg_bones=2, J=None):
    """skin weights for a quadruped: the body blob from its masks, the tail object by its own parameter."""
    ob = objs[0][0]
    def w(P):
        mm = masks(P)
        out = {'body': np.maximum(mm['torso'], mm['tail'] * 0.3), 'neck': mm['neck'], 'head': mm['head'] * (1 - mm['jaw'])}
        if mm['jaw'].max() > 0:
            out['jaw'] = mm['jaw']
        for pos, side in (('F', 'L'), ('F', 'R'), ('B', 'L'), ('B', 'R')):
            nm = 'leg_' + pos + side
            if leg_bones == 2:
                up = mm[nm] * (1 - mm['lower_' + pos + side] / np.maximum(mm[nm], 1e-6))
                out[nm + '_upper'] = up
                out[nm + '_lower'] = mm['lower_' + pos + side]
            else:
                out[nm] = mm[nm]
        return out
    weight(ob, w)
    if J and len(objs) > 1 and objs[1][2] == 'tail':
        t0 = np.array(J['t0']); td = np.array(J['tdir'])
        def wt(P):
            t = ((P - t0) @ td) / J['tail_len']
            if leg_bones == 2 and J.get('tail_bones', 2) == 2:
                return {'tail_1': 1 - hstep(0.42, 0.58, t), 'tail_2': hstep(0.42, 0.58, t)}
            return {'tail': np.ones(len(P))}
        weight(objs[1][0], wt)
