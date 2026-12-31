"""Procedural modelling toolkit for Haft Khan 2.2 world props (Blender 4.5, bpy only, no GUI).

Every model is built from bmesh parts, transformed, painted with per-corner vertex colours and joined into ONE mesh
with ONE material ("VC": Vertex Color -> Base Color). One glTF primitive = one draw call in the game, and the
geometry can be instanced. Emissive parts (brew, flames, crystals ...) use the same material: their colour is
stored HDR (channel values > 2); the game's shared prop material decodes that into emissive light.

Conventions: Blender +Y is the model's BACK (the player approaches from -Y); +Z up; 1 unit = 1 m; y = 0 is the
ground; objects are exported with applied transforms; `use_backface_culling` -> single-sided in the game.

Usage in a recipe:
    import lib; lib.begin("ob_log"); ... lib.P.box(...); lib.P.paint(...); lib.finish()
"""
import bpy, bmesh, math, random, os, sys, struct
from mathutils import Vector, Matrix, Euler, noise as mnoise

TAU = math.tau
RNG = random.Random(7)
PARTS = []
COLL = None
VC = None
MATS = {}


# ------------------------------------------------------------------ colours
def _lin(c):
    c = max(0.0, min(1.0, c))
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hexc(h, a=1.0):
    """'#rrggbb' (sRGB) -> linear rgba tuple (Blender colour attributes and glTF factors are linear)."""
    h = h.lstrip('#')
    if len(h) == 3: h = ''.join((c * 2 for c in h))
    return (_lin(int(h[0:2], 16) / 255), _lin(int(h[2:4], 16) / 255), _lin(int(h[4:6], 16) / 255), a)


def lin(r, g, b, a=1.0):
    return (r, g, b, a)


def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 1.0)


def shade(c, k):
    """multiply brightness (linear)"""
    return (c[0] * k, c[1] * k, c[2] * k, c[3])


def warm(c, k):
    """shift toward warm (k>0) or cool (k<0)"""
    return (c[0] * (1 + 0.12 * k), c[1] * (1 + 0.02 * k), c[2] * (1 - 0.16 * k), c[3])


EM = 3.0  # HDR offset that marks emissive vertices (see module doc)


def em(c, k=1.0):
    """emissive vertex colour: linear colour c, glow strength k"""
    return (EM + c[0] * k, EM + c[1] * k, EM + c[2] * k, 1.0)


def is_em(c):
    return c[0] > EM * 0.5


def em_col(c):
    return (c[0] - EM, c[1] - EM, c[2] - EM, 1.0)


# ------------------------------------------------------------------ scene / materials
def begin(name):
    """fresh scene, one collection, the shared VC material. Call before building a model."""
    global PARTS, COLL, VC, RNG
    RNG = random.Random(hash(name) & 0xFFFF)
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)
    for m in list(bpy.data.materials): bpy.data.materials.remove(m)
    for a in list(bpy.data.armatures): bpy.data.armatures.remove(a)
    PARTS = []
    COLL = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(COLL)
    VC = bpy.data.materials.new("VC")
    VC.use_nodes = True
    nt = VC.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    vn = nt.nodes.new("ShaderNodeVertexColor"); vn.layer_name = "Col"
    nt.links.new(vn.outputs["Color"], bsdf.inputs["Base Color"])
    VC.use_backface_culling = True
    VC.roughness = 0.75
    return name


def _register(ob):
    ob.data.materials.append(VC)
    ob.data.color_attributes.new(name="Col", type='FLOAT_COLOR', domain='CORNER')


# ------------------------------------------------------------------ transforms
def M(pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    """TRS matrix: scale, then Euler XYZ rotation (radians), then translate."""
    return Matrix.Translation(Vector(pos)) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))


def T(bm, m, verts=None):
    bmesh.ops.transform(bm, matrix=m, verts=verts or bm.verts)
    return bm


def bevel(bm, offset=0.05, segments=2, geom=None, profile=0.7):
    if offset <= 0: return bm
    bmesh.ops.bevel(bm, geom=geom if geom is not None else list(bm.edges) + list(bm.verts), offset=offset, offset_type='OFFSET', segments=segments,
                    profile=profile, affect='EDGES', clamp_overlap=True, loop_slide=True)
    return bm


def displace(bm, fn):
    """fn(co: Vector) -> Vector offset"""
    for v in bm.verts:
        v.co += fn(v.co)
    return bm


def jitter(bm, amp, freq=1.0, seed=0, along=1.0):
    """organic noise displacement; `along` scales the variation along the part's long (Z) axis"""
    if amp <= 0: return bm
    mnoise.seed_set(seed)
    for v in bm.verts:
        p = Vector((v.co.x * freq, v.co.y * freq, v.co.z * freq * along)) + Vector((seed * 7.1, seed * 3.3, seed * 11.7))
        v.co += Vector((mnoise.noise(p), mnoise.noise(p + Vector((31, 7, 13))), mnoise.noise(p + Vector((5, 17, 29))))) * amp
    return bm


def smooth_shade(bm, smooth=True, sharp_deg=40.0):
    for f in bm.faces: f.smooth = smooth
    thr = math.radians(sharp_deg)
    for e in bm.edges:
        if len(e.link_faces) == 2:
            e.smooth = e.calc_face_angle(0.0) < thr
        else:
            e.smooth = True
    return bm


# ------------------------------------------------------------------ primitives (return bmesh)
def cube():
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); return bm


def cone(r1, r2, h, n=12, caps=True):
    """truncated cone along Z, centred (r1 = bottom, r2 = top)"""
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=n, radius1=r1, radius2=r2, depth=h); return bm


def cyl(r, h, n=12, caps=True):
    return cone(r, r, h, n, caps)


def sphere(r, u=12, v=8):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r); return bm


def ico(r, sub=2):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r); return bm


def torus(R, r, n=16, m=8):
    bm = bmesh.new()
    rings = []
    for i in range(n):
        a = TAU * i / n
        ring = []
        for j in range(m):
            b = TAU * j / m
            ring.append(bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
        rings.append(ring)
    for i in range(n):
        for j in range(m):
            a, b = rings[i], rings[(i + 1) % n]
            bm.faces.new((a[j], a[(j + 1) % m], b[(j + 1) % m], b[j]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def lathe(profile, n=16, close_bottom=True, close_top=True):
    """surface of revolution around Z from a profile [(r, z), ...] (bottom -> top)."""
    bm = bmesh.new()
    verts = [bm.verts.new((r, 0, z)) for r, z in profile]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]
    bmesh.ops.spin(bm, geom=edges + verts, cent=(0, 0, 0), axis=(0, 0, 1), dvec=(0, 0, 0), angle=TAU, steps=n, use_merge=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    # caps
    def cap(z, ccw):
        ring = sorted([v for v in bm.verts if abs(v.co.z - z) < 1e-4], key=lambda v: math.atan2(v.co.y, v.co.x))
        if len(ring) > 2: bm.faces.new(ring if ccw else list(reversed(ring)))
    if close_bottom and profile[0][0] > 1e-4: cap(profile[0][1], False)
    if close_top and profile[-1][0] > 1e-4: cap(profile[-1][1], True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def tube(points, radii, n=8, cap=True, up=Vector((0, 0, 1))):
    """tube along a polyline with per-point radii (branches, tails, ropes, stems)."""
    pts = [Vector(p) for p in points]
    if isinstance(radii, (int, float)): radii = [radii] * len(pts)
    elif len(radii) == 2 and len(pts) > 2:
        radii = [radii[0] + (radii[1] - radii[0]) * i / (len(pts) - 1) for i in range(len(pts))]
    bm = bmesh.new()
    tangents = []
    for i in range(len(pts)):
        a = pts[max(0, i - 1)]; b = pts[min(len(pts) - 1, i + 1)]
        tangents.append((b - a).normalized())
    # parallel-transport frame
    t0 = tangents[0]
    ref = up if abs(t0.dot(up)) < 0.95 else Vector((1, 0, 0))
    u = (ref - t0 * ref.dot(t0)).normalized()
    rings = []
    for i, p in enumerate(pts):
        t = tangents[i]
        u = (u - t * u.dot(t)).normalized()
        v = t.cross(u)
        r = radii[i]
        rings.append([bm.verts.new(p + (u * math.cos(TAU * k / n) + v * math.sin(TAU * k / n)) * r) for k in range(n)])
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if cap:
        if radii[0] > 1e-4: bm.faces.new(list(reversed(rings[0])))
        if radii[-1] > 1e-4: bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def strip(path, widths, thickness=0.02, normal_hint=(0, 0, 1), side=None):
    """flat ribbon (leaf / frond / banner) along a path; closed thin solid (double-sided look)."""
    pts = [Vector(p) for p in path]
    bm = bmesh.new()
    prev = None
    left, right = [], []
    for i, p in enumerate(pts):
        t = (pts[min(len(pts) - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
        nh = Vector(side[i]) if side else Vector(normal_hint)
        s = t.cross(nh).normalized()   # sideways
        nh = s.cross(t).normalized()   # surface normal
        left.append(bm.verts.new(p - s * widths[i] * 0.5)); right.append(bm.verts.new(p + s * widths[i] * 0.5))
    for i in range(len(pts) - 1):
        bm.faces.new((left[i], right[i], right[i + 1], left[i + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if thickness > 0: bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=thickness)
    return bm


def polygon(points_xz, thickness=0.03, plane='XZ'):
    """filled polygon (star, shield, pointed arch) extruded to a thin closed solid."""
    bm = bmesh.new()
    vs = []
    for a, b in points_xz:
        vs.append(bm.verts.new((a, 0, b) if plane == 'XZ' else (0, a, b)))
    bm.faces.new(vs)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if thickness > 0: bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=thickness)
    return bm


def rock(r=0.5, sub=2, amp=0.25, freq=1.4, seed=1, flat_bottom=True, sharp=None, squash=(1, 1, 1)):
    """organic boulder: icosphere + noise; optionally flattened on the ground (y = 0)."""
    bm = ico(r, sub)
    T(bm, M(scale=squash))
    mnoise.seed_set(seed)
    for v in bm.verts:
        p = v.co * freq + Vector((seed * 9.7, 3.1, 7.7))
        n = mnoise.noise(p) * 0.6 + mnoise.noise(p * 2.3 + Vector((3, 1, 5))) * 0.4
        v.co += v.co.normalized() * n * amp * r
    if flat_bottom:
        for v in bm.verts:
            if v.co.z < 0: v.co.z *= 0.25
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def blob(r, sub=2, amp=0.12, freq=1.2, seed=3, squash=(1, 1, 1)):
    """soft foliage blob: icosphere with gentle noise, smooth shaded"""
    bm = rock(r, sub, amp, freq, seed, flat_bottom=False, squash=squash)
    smooth_shade(bm, True, 80)
    return bm


# ------------------------------------------------------------------ part registration + painting
class P:
    """part helpers: P.add(bm, matrix, name, sharp) -> object; P.paint(ob, fn)"""

    @staticmethod
    def add(bm, m=None, name="part", sharp=40.0, smooth=True):
        if m is not None: T(bm, m)
        smooth_shade(bm, smooth, sharp)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me); bm.free()
        me.update()
        ob = bpy.data.objects.new(name, me)
        COLL.objects.link(ob)
        _register(ob)
        PARTS.append(ob)
        return ob

    @staticmethod
    def paint(ob, fn, per_face=False, per_vertex=True):
        """fn(co, normal) -> rgba.
        per_vertex (default): one colour per vertex, evaluated with the averaged vertex normal -> no vertex
        splitting on export (compact files, smooth gradients). per_face=True: one colour per face (crisp
        facets, tiles) -> vertices split per face."""
        me = ob.data
        ca = me.color_attributes["Col"]
        if per_face:
            for poly in me.polygons:
                vs = [me.vertices[vi].co for vi in poly.vertices]
                c = Vector((0, 0, 0))
                for v in vs: c += v
                c /= len(vs)
                n = (vs[1] - vs[0]).cross(vs[2] - vs[0]).normalized() if len(vs) >= 3 else Vector((0, 0, 1))
                col = fn(c, n)
                for li in poly.loop_indices: ca.data[li].color = col
            return ob
        vn = [Vector((0, 0, 0)) for _ in me.vertices]
        for poly in me.polygons:
            vs = [me.vertices[vi].co for vi in poly.vertices]
            if len(vs) < 3: continue
            n = (vs[1] - vs[0]).cross(vs[2] - vs[0])
            for vi in poly.vertices: vn[vi] += n
        for v in vn:
            if v.length > 1e-9: v.normalize()
        cache = {}
        for poly in me.polygons:
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index
                col = cache.get(vi)
                if col is None:
                    col = fn(me.vertices[vi].co, vn[vi]); cache[vi] = col
                ca.data[li].color = col
        return ob


# ------------------------------------------------------------------ painters (return fn(co, n) -> rgba)
def p_uniform(c):
    return lambda co, n: c


def p_gradient(lo, hi, z0, z1):
    """vertical gradient (world z)"""
    d = max(1e-4, z1 - z0)
    return lambda co, n: mix(lo, hi, (co.z - z0) / d)


def p_noise(a, b, scale=1.5, seed=0, octaves=2, contrast=1.0, stretch=(1, 1, 1)):
    """two colours mixed by fractal noise (world space). stretch: (x,y,z) frequency multipliers."""
    mnoise.seed_set(seed + 17)
    sx, sy, sz = (scale * s for s in stretch)

    def f(co, n):
        p = Vector((co.x * sx + seed * 5.3, co.y * sy + seed * 2.9, co.z * sz + seed * 8.1))
        t = mnoise.turbulence(p, octaves, False)
        t = max(0.0, min(1.0, (t - 0.5) * contrast + 0.5))
        return mix(a, b, t)
    return f


def p_bark(base, dark, light=None, scale=3.0, seed=1, along=0.25):
    """vertical streaks: noise stretched along Z"""
    light = light or shade(base, 1.25)
    def f(co, n):
        mnoise.seed_set(seed)
        p = Vector((co.x * scale, co.y * scale, co.z * scale * along)) + Vector((seed * 3.7, 1.3, 0.7))
        t = mnoise.noise(p) * 0.5 + 0.5
        s = mnoise.noise(p * 3.1 + Vector((9, 4, 2))) * 0.5 + 0.5
        c = mix(dark, base, t)
        return mix(c, light, max(0.0, s - 0.6) * 1.6)
    return f


def p_rings(base, dark, center=(0, 0, 0), axis='z', spacing=0.08, wobble=0.0):
    """concentric rings (log ends): colour alternates with distance from the axis"""
    cx, cy, cz = center
    def f(co, n):
        if axis == 'z': r = math.hypot(co.x - cx, co.y - cy)
        elif axis == 'x': r = math.hypot(co.y - cy, co.z - cz)
        else: r = math.hypot(co.x - cx, co.z - cz)
        t = (math.sin(r / spacing * TAU) * 0.5 + 0.5) ** 1.6
        return mix(base, dark, t * 0.8)
    return f


def p_faces(cols, seed=0):
    """per-face random choice from a list of colours (crisp facets, glazed tiles). Use with per_face=True."""
    r = random.Random(seed)
    return lambda co, n: r.choice(cols)


def p_checker(a, b, size, offset=0.0):
    """per-face checker/tile pattern (use with per_face=True)"""
    def f(co, n):
        k = math.floor(co.x / size + offset) + math.floor(co.z / size + offset) + math.floor(co.y / size + offset)
        return a if (k % 2 == 0) else b
    return f


def p_brick(tones, course=0.18, width=0.42, axis='z', seed=0):
    """per-face brick courses (use with per_face=True): running bond along x (or z) with mortar-darkened tones."""
    r = random.Random(seed)
    def f(co, n):
        u = co.x if axis == 'z' else co.z
        row = math.floor((co.z if axis == 'z' else co.y) / course)
        col = math.floor(u / width + 0.5 * (row % 2))
        k = (col * 7 + row * 13 + seed * 5) % 1000
        return tones[k % len(tones)]
    return f


def p_strata(base, dark, period=0.35, seed=0):
    """horizontal sediment bands (rock, sandstone)"""
    def f(co, n):
        t = math.sin(co.z / period * TAU + math.sin(co.x * 1.3 + seed) * 0.8 + math.sin(co.y * 0.9) * 0.5) * 0.5 + 0.5
        return mix(base, dark, t * 0.55)
    return f


def ao(base_fn, z0, z1, amount=0.45):
    """darken the bottom of a part (fake ambient occlusion / grounding)"""
    def f(co, n):
        c = base_fn(co, n)
        k = 1.0 - amount * max(0.0, min(1.0, (z1 - co.z) / max(1e-4, z1 - z0)))
        return (c[0] * k, c[1] * k, c[2] * k, 1)
    return f


def top_light(base_fn, amount=0.2, tint=(1.0, 0.97, 0.9)):
    """sky light on up-facing surfaces"""
    def f(co, n):
        c = base_fn(co, n)
        k = max(0.0, n.z) * amount
        return (c[0] * (1 + k * tint[0] - k), c[1] * (1 + k * tint[1] - k), c[2] * (1 + k * tint[2] - k), 1)
    return f


def cavity(base_fn, amount=0.3, lo=0.0, hi=0.0):
    """darken downward-facing surfaces (undersides of canopies, eaves)"""
    def f(co, n):
        c = base_fn(co, n)
        k = 1.0 - amount * max(0.0, -n.z)
        return (c[0] * k, c[1] * k, c[2] * k, 1)
    return f


def lighten(c, n, amount=0.2, tint=(1.0, 0.97, 0.9)):
    """brighten up-facing surfaces of a finished colour"""
    k = max(0.0, n.z) * amount
    return (c[0] * (1 + k * tint[0]), c[1] * (1 + k * tint[1]), c[2] * (1 + k * tint[2]), 1)


def darken(c, n, amount=0.3):
    """darken downward-facing surfaces of a finished colour"""
    k = 1.0 - amount * max(0.0, -n.z)
    return (c[0] * k, c[1] * k, c[2] * k, 1)


def glow(base_fn, c, k=1.0):
    """emissive blend: mix toward emissive colour (already HDR)"""
    def f(co, n):
        b = base_fn(co, n)
        return (b[0] + c[0] * k, b[1] + c[1] * k, b[2] + c[2] * k, 1)
    return f


# ------------------------------------------------------------------ finish: join, bake, export
def tris(ob):
    me = ob.data
    me.calc_loop_triangles()
    return len(me.loop_triangles)


def finish(out_dir=None, export=True, name=None, rig=None):
    """join all parts into one mesh at the origin, apply transforms; rig(mesh) -> armature for skinned props;
    export <out_dir>/<name>.glb. Returns (mesh object, stats)."""
    objs = [o for o in PARTS if o.name in bpy.data.objects]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name or ob.name; ob.data.name = ob.name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = ob.data
    ca = me.color_attributes.get("Col")
    me.color_attributes.active_color = ca
    try: me.color_attributes.render_color_index = list(me.color_attributes).index(ca)
    except Exception: pass
    for a in me.color_attributes:
        if a.name != "Col": me.color_attributes.remove(a)
    stats = {"tris": tris(ob), "verts": len(me.vertices), "parts": len(objs)}
    arm = rig(ob) if rig else None
    if arm: parent_to(ob, arm)
    bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.data.objects:
        if o.type in ('MESH', 'ARMATURE'): o.select_set(True)
    bpy.context.view_layer.objects.active = arm or ob
    if export:
        path = os.path.join(out_dir, ob.name + ".glb")
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True, export_yup=True, export_animations=False,
                                  export_vertex_color='ACTIVE', export_texcoords=False, export_normals=True, use_selection=True,
                                  export_materials='EXPORT', export_extras=False, export_skins=True, export_influence_nb=4)
        stats["bytes"] = os.path.getsize(path)
        stats["path"] = path
        stats["bones"] = [b.name for b in arm.data.bones] if arm else []
    PARTS.clear()
    return ob, stats


def report(stats):
    print("MODEL", stats.get("path", ""), "tris", stats["tris"], "verts", stats["verts"], "parts", stats["parts"], "bytes", stats.get("bytes", 0))


# ------------------------------------------------------------------ rig helpers
def armature(name, bones):
    """bones: list of (name, head, tail, parent_name). returns the armature object (rest pose = edit pose)."""
    ad = bpy.data.armatures.new(name)
    arm = bpy.data.objects.new(name, ad)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for n, h, t, parent in bones:
        b = ad.edit_bones.new(n); b.head = h; b.tail = t
        if parent: b.parent = eb[parent]
        eb[n] = b
    bpy.ops.object.mode_set(mode='OBJECT')
    arm.show_in_front = True
    arm.data.display_type = 'STICK'
    return arm


def skin(ob, arm, weights):
    """skin a joined mesh: weights = {bone_name: fn(co) -> 0..1}; vertices with no weight go to the first bone
    (the root). Smooth fn() = blends across joints."""
    import mathutils
    groups = {b: ob.vertex_groups.new(name=b) for b in arm.data.bones.keys()}
    order = list(groups.keys())
    for v in ob.data.vertices:
        ws = [(b, max(0.0, min(1.0, fn(v.co)))) for b, fn in weights.items()]
        ws = [(b, w) for b, w in ws if w > 1e-4]
        if not ws: ws = [(order[0], 1.0)]
        tot = sum(w for _, w in ws)
        for b, w in ws: groups[b].add([v.index], w / tot, 'REPLACE')
    ob.vertex_groups.active = groups[order[0]]
    return groups


def weight(ob, bone, fn, rigid=True):
    """create/assign a vertex group `bone`: fn(co) -> weight (0..1)"""
    vg = ob.vertex_groups.get(bone) or ob.vertex_groups.new(name=bone)
    for v in ob.data.vertices:
        w = fn(v.co)
        if w > 1e-4:
            if rigid: vg.add([v.index], 1.0, 'REPLACE')
            else: vg.add([v.index], w, 'REPLACE')
    return vg


def parent_to(ob, arm):
    """skinned prop: mesh parented to the armature + armature modifier (vertex groups name the bones)"""
    ob.parent = arm
    md = ob.modifiers.new("Armature", 'ARMATURE'); md.object = arm


# ------------------------------------------------------------------ out dir / cli
def out_dir(default):
    """output directory: -- <dir> on the command line, else default"""
    if "--" in sys.argv:
        a = sys.argv[sys.argv.index("--") + 1:]
        if a and not a[0].endswith(".glb"): return a[0]
    return default


PROPS = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "game", "src", "assets", "models", "props"))
