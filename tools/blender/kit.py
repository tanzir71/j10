"""Small modelling kit for the two jets. Blender axes: x right, y forward, z up (glTF export turns this into x right, y up, -z forward)."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

_m = {}
def mat(name, rgb=(.5, .5, .5), rough=.6, metal=0., alpha=1., emit=None, tex=None):
    if name in _m and _m[name].name in bpy.data.materials: return _m[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[srgb(c) for c in rgb], 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    if emit: b.inputs['Emission Color'].default_value = (*[srgb(c) for c in emit], 1); b.inputs['Emission Strength'].default_value = 1
    if tex:
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(tex); m.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
    _m[name] = m; return m
def srgb(c): return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4

def mesh(name, verts, faces, material, smooth=True, angle=40, parent=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate(); me.update()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); me.materials.append(material)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons: p.use_smooth = True
        sharp(me, angle)
    if parent: ob.parent = parent
    return ob
def sharp(me, angle):
    bm = bmesh.new(); bm.from_mesh(me)
    for e in bm.edges: e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(angle))
    bm.to_mesh(me); bm.free()

def loft(name, rings, material, cap=(True, True), closed=True, **k):
    """rings: list of equal-length point lists."""
    n = len(rings[0]); v = [p for r in rings for p in r]; f = []
    for i in range(len(rings) - 1):
        for j in range(n if closed else n - 1):
            a, b = i * n + j, i * n + (j + 1) % n; f.append((a, b, b + n, a + n))
    if cap[0]: f.append(tuple(range(n)))
    if cap[1]: f.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
    return mesh(name, v, f, material, **k)

def ring(y, cx, cz, w, up, dn, ex=2., n=36, exd=None):
    """superellipse section at station y. w half width, up/dn half heights, ex the squareness above, exd below."""
    r = []
    for i in range(n):
        t = 2 * math.pi * i / n; c, s = math.cos(t), math.sin(t); e = 2 / (ex if s >= 0 else (exd or ex))
        r.append((cx + w * abs(c) ** e * (1 if c >= 0 else -1), y, cz + (up if s >= 0 else dn) * abs(s) ** e * (1 if s >= 0 else -1)))
    return r

def smooth_table(rows, m):
    """rows of [station, a, b, c...]: monotone cubic through them, m stations out."""
    a = np.array(rows, float); x = a[:, 0]; d = np.diff(x); out = [np.linspace(x[0], x[-1], m)]
    # keep the given stations, they mark real breaks
    out[0] = np.unique(np.concatenate([out[0], x]))
    for k in range(1, a.shape[1]):
        y = a[:, k]; s = np.diff(y) / d; t = np.zeros(len(x)); t[0], t[-1] = s[0], s[-1]
        for i in range(1, len(x) - 1): t[i] = 0 if s[i - 1] * s[i] <= 0 else 2 * s[i - 1] * s[i] / (s[i - 1] + s[i])
        i = np.clip(np.searchsorted(x, out[0], side='right') - 1, 0, len(d) - 1); h = d[i]; u = (out[0] - x[i]) / h
        out.append((2 * u**3 - 3 * u**2 + 1) * y[i] + (u**3 - 2 * u**2 + u) * h * t[i] + (-2 * u**3 + 3 * u**2) * y[i + 1] + (u**3 - u**2) * h * t[i + 1])
    return np.array(out).T

FOIL = [(0, 0), (.0125, .30), (.05, .56), (.12, .80), (.25, .97), (.4, 1.), (.55, .90), (.7, .67), (.85, .36), (1, .02)]
def wing(name, sections, material, side=1, **k):
    """sections root to tip: (x, y_le, y_te, z, thickness_ratio). y falls aft."""
    rings = []
    for x, le, te, z, t in sections:
        c = le - te; up = [(side * x, le - u * c, z + h * t * c / 2) for u, h in FOIL]; lo = [(side * x, le - u * c, z - h * t * c / 2) for u, h in FOIL[::-1]]
        rings.append(up + lo[:-1])
    return loft(name, rings, material, angle=50, **k)
def fin(name, sections, material, **k):
    """vertical surface. sections bottom to top: (z, y_le, y_te, x, thickness_ratio)"""
    rings = []
    for z, le, te, x, t in sections:
        c = le - te; a = [(x + h * t * c / 2, le - u * c, z) for u, h in FOIL]; b = [(x - h * t * c / 2, le - u * c, z) for u, h in FOIL[::-1]]
        rings.append(a + b[:-1])
    return loft(name, rings, material, angle=50, **k)

def cyl(name, p0, p1, r0, material, r1=None, n=20, cap=True, **k):
    p0, p1 = Vector(p0), Vector(p1); d = (p1 - p0).normalized(); a = d.orthogonal().normalized(); b = d.cross(a); r1 = r0 if r1 is None else r1
    R = [[tuple(p + (a * math.cos(2 * math.pi * i / n) + b * math.sin(2 * math.pi * i / n)) * r) for i in range(n)] for p, r in ((p0, r0), (p1, r1))]
    return loft(name, R, material, cap=(cap, cap), **k)
def tube(name, path, r, material, n=10, sq=None, up=(0, 0, 1), **k):
    """sweep along path; r a radius, or sq=(half width, half height) for a bar with softened corners."""
    P = [Vector(p) for p in path]; R = []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); a = d.cross(Vector(up)); a = (a if a.length > 1e-4 else d.orthogonal()).normalized(); b = a.cross(d)
        if sq: w, h = sq; c = min(w, h) * .35; prof = [(w, h - c), (w - c, h), (-w + c, h), (-w, h - c), (-w, -h + c), (-w + c, -h), (w - c, -h), (w, -h + c)]
        else: prof = [(r * math.cos(2 * math.pi * j / n), r * math.sin(2 * math.pi * j / n)) for j in range(n)]
        R.append([tuple(p + a * u + b * v) for u, v in prof])
    return loft(name, R, material, **k)
def box(name, c, s, material, rot=None, bevel=.004, seg=2, **k):
    """c centre, s full sizes, rot a Matrix or euler tuple in degrees"""
    x, y, z = [q / 2 for q in s]; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(s) * .45), segments=seg, affect='EDGES', profile=.5)
    M = Matrix.Translation(c) @ (rot.to_4x4() if isinstance(rot, Matrix) else euler(rot) if rot else Matrix()); bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(material); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth = True
    sharp(me, 35); 
    if k.get('parent'): ob.parent = k['parent']
    return ob
def euler(r): return (Matrix.Rotation(math.radians(r[2]), 4, 'Z') @ Matrix.Rotation(math.radians(r[1]), 4, 'Y') @ Matrix.Rotation(math.radians(r[0]), 4, 'X'))
def quad(name, corners, material, uv=((0, 0), (1, 0), (1, 1), (0, 1)), **k):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(c) for c in corners], [], [(0, 1, 2, 3)]); me.materials.append(material); l = me.uv_layers.new(name='UVMap')
    for i in range(4): l.data[i].uv = uv[i]
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

def join(name, objs, origin=(0, 0, 0)):
    objs = [o for o in objs if o]; bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name
    o.data.transform(Matrix.Translation(-Vector(origin))); o.location = origin; return o
def empty(name, p):
    e = bpy.data.objects.new(name, None); e.location = p; bpy.context.scene.collection.objects.link(e); return e

def occlusion(objs, reach=1.6, floor=.30, rays=40):
    """soft contact shade into vertex colours: joints, the inside of the nozzle and intakes, under the canopy frame"""
    from mathutils.bvhtree import BVHTree
    V, F = [], []
    for o in bpy.data.objects:
        if o.type != 'MESH' or 'canopy' == o.name: continue
        b = len(V); V += [o.matrix_world @ v.co for v in o.data.vertices]; F += [[b + i for i in p.vertices] for p in o.data.polygons]
    tree = BVHTree.FromPolygons(V, F); rng = np.random.default_rng(1); d = rng.normal(size=(rays, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; D = [Vector(x) for x in d]
    for o in objs:
        me = o.data; c = me.color_attributes.new('ao', 'BYTE_COLOR', 'CORNER'); mw = o.matrix_world; memo = {}
        for p in me.polygons:
            for li in p.loop_indices:
                vi = me.loops[li].vertex_index; n = me.loops[li].normal; key = (vi, round(n.x, 1), round(n.y, 1), round(n.z, 1))
                if key not in memo:
                    P = mw @ me.vertices[vi].co + n * .012 + (mw @ p.center - mw @ me.vertices[vi].co) * .06; s = t = 0
                    for v in D:
                        w = v.dot(n)
                        if w <= .05: continue
                        t += w; h = tree.ray_cast(P, v, reach); s += w * (1 if h[0] is None else (h[3] / reach) ** 1.2 * .6)
                    memo[key] = floor + (1 - floor) * (s / max(t, 1e-6))
                a = memo[key]; c.data[li].color = (a, a, a, 1)
        me.color_attributes.active_color = c

def export(path, objs=None):
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True, export_animations=False, export_image_format='WEBP', export_image_quality=86,
        export_draco_mesh_compression_enable=False, export_extras=False, export_vertex_color='ACTIVE', export_cameras=False, export_lights=False)
def count():
    n = 0
    for o in bpy.data.objects:
        if o.type == 'MESH': o.data.calc_loop_triangles(); n += len(o.data.loop_triangles)
    return n
