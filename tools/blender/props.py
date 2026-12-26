"""Build the outside of the two propeller planes. First paint them: python props_paint.py SKIN_DIR
Then: blender -b --factory-startup -P props.py -- SKIN_DIR OUT_DIR
Stations are metres from the nose tip, heights are metres above the ground with wheels down. Shapes are read off photos of Bangladesh Air Force planes by eye and scaled to the published length, span and height. They are not factory data."""
import sys, os, math, bpy, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; import kit, atlas
from mathutils import Matrix, Vector
SKIN, OUT = (sys.argv[sys.argv.index('--') + 1:] + ['.', '.'])[:2] if '--' in sys.argv else ('.', '.')

def put_uv(ob, f):
    """f(vertex, face normal): (band, a, b)"""
    me = ob.data; l = me.uv_layers.new(name='UVMap') if not me.uv_layers else me.uv_layers[0]
    for p in me.polygons:
        for i in p.loop_indices: x, y = atlas.uv(ID, *f(me.vertices[me.loops[i].vertex_index].co, p.normal, p.center)); l.data[i].uv = (x / atlas.N, 1 - y / atlas.N)
    return ob
def round_(v, n, c):                                                   # bodies: the side view, and the top or belly strip where the skin lies flat
    side = abs(n.x) > .34 or abs(n.y) > .8; return (('left' if (n.x if abs(n.x) > .05 else c.x) < 0 else 'right'), -v.y, v.z) if side else ('top' if n.z > 0 else 'belly', -v.y, v.x)
def flat_(v, n, c): return ('left' if n.x < 0 else 'right', -v.y, v.z)

class Hull:
    """A fuselage from rows of [station, centre height, half width, up, down]. It can tell where its skin is, so windows can lie on it."""
    def __init__(h, rows, ex, exd, m, n=52, stations=74): h.t = smooth_table(rows, stations); h.ex, h.exd = ex, exd; h.o = put_uv(loft('fus', [ring(-r[0], 0, r[1], *[max(q, .004) for q in r[2:5]], ex, n, exd) for r in h.t], m, angle=60), round_)
    def at(h, s): return [np.interp(s, h.t[:, 0], h.t[:, k]) for k in range(1, 5)]
    def x(h, s, z):
        zc, w, up, dn = h.at(s); q = (z - zc) / (up if z > zc else dn); e = h.ex if z > zc else h.exd; return w * max(0, 1 - min(1, abs(q)) ** e) ** (1 / e)
    def side(h, s, z, sd): return Vector((sd * h.x(s, z), -s, z))
    def front(h, x, z, a, b):                                           # where the windscreen reaches this height, x from the middle
        for _ in range(30):
            m = (a + b) / 2; zc, w, up, dn = h.at(m); t = zc + up * max(0, 1 - min(1, abs(x) / w) ** h.ex) ** (1 / h.ex)
            if t < z: a = m
            else: b = m
        return Vector((x, -b, z))
    def pane(h, corners, m, f, lift=.010, k=7, soft=0):
        """a window: four corners, bent to follow the skin. soft: how round the corners are"""
        a, b, c, d = [np.array(q, float) for q in corners]; q = lambda u, w: .5 + (u - .5) * math.sqrt(1 - soft * (2 * w - 1) ** 2 * (2 * u - 1) ** 2); at = lambda u, v: (1 - v) * ((1 - u) * a + u * b) + v * ((1 - u) * d + u * c); L = np.linspace(0, 1, k); G = [[f(*at(q(u, v), q(v, u))) for u in L] for v in L]; V = []
        for i in range(k):
            for j in range(k):
                n = (G[i][min(j + 1, k - 1)] - G[i][max(j - 1, 0)]).cross(G[min(i + 1, k - 1)][j] - G[max(i - 1, 0)][j]); n.normalize(); p = G[i][j]; n = -n if n.dot(p - Vector((0, p.y - .4 if p.y > -4 else p.y, h.at(-p.y)[0]))) < 0 else n; V.append(p + n * lift)
        return mesh('pane', V, [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(k - 1) for j in range(k - 1)], m, angle=80)

def foil(u): return 2 * 5 * (.2969 * math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1015 * u ** 4) + .012 * u
def slab(name, secs, a, b, m, side=1, up=False):
    """a piece of a wing between two shares of its chord. secs: (span, leading station, trailing station, height or x, thickness ratio[, hinge share]). a, b: shares, or 'h' for the hinge."""
    R = []
    for q in secs:
        x, le, te, z, t = q[:5]; c = te - le; A, B = [q[5] if w == 'h' else w for w in (a, b)]; U = [A + (B - A) * w for w in ([0, .008, .03, .08, .17, .3, .45, .62, .8, 1] if A == 0 else [0, .25, .6, 1])]
        hi = [(le + u * c, foil(u) * t * c / 2) for u in U]; pts = hi + [(s, -h) for s, h in hi[::-1]][0 if A else 0:]
        R.append([(z + h, -s, x) if up else (side * x, -s, z + h) for s, h in pts])
    return loft(name, R, m, angle=48)
def between(secs, x0, x1):
    """the part of a wing from x0 to x1"""
    S = np.array(secs, float); at = lambda x: tuple(float(np.interp(x, S[:, 0], S[:, k])) for k in range(S.shape[1])); return [at(x0)] + [tuple(r) for r in S if x0 + 1e-6 < r[0] < x1 - 1e-6] + [at(x1)]
def wheel(x, s, r, w, M):
    y = -s; q = w * .28; prof = [(-w / 2, r * .62), (-w / 2, r - q), (-w / 2 + q * .4, r - q * .3), (-w / 2 + q, r), (w / 2 - q, r), (w / 2 - q * .4, r - q * .3), (w / 2, r - q), (w / 2, r * .62)]
    return [loft('t', [[(x + a, y + rr * math.cos(t), r + rr * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 28, endpoint=False)] for a, rr in prof], M['rub']), cyl('h', (x - w / 2 + .02, y, r), (x + w / 2 - .02, y, r), r * .6, M['steel'], n=22), cyl('hub', (x - w / 2 - .005, y, r), (x + w / 2 + .005, y, r), r * .2, M['steel'], n=14)]
def blades(n, R, chord, sweep, root, m, y, x, z):
    """clockwise seen from behind. chord, sweep: lists over the radius. The blade is thick and steep at the hub, thin and flat at the tip."""
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n; rad, tan = Vector((math.sin(a), 0, math.cos(a))), Vector((math.cos(a), 0, -math.sin(a))); R_ = []
        for f in (0, .1, .25, .45, .65, .82, .94, 1):
            r = root + (R - root) * f; c = float(np.interp(f, *chord)); t = float(np.interp(f, (0, .15, .5, 1), (.42, .16, .09, .05))); p = math.radians(float(np.interp(f, (0, .4, 1), (64, 46, 30)))); d = tan * math.cos(p) + Vector((0, 1, 0)) * math.sin(p); u = d.cross(rad); o = Vector((x, y, z)) + rad * r - tan * float(np.interp(f, *sweep))
            R_.append([tuple(o + d * c * (.45 - q) + u * h * t * c) for q, h in ((0, 0), (.12, .4), (.35, .5), (.7, .32), (1, .02), (.7, -.18), (.35, -.28), (.12, -.24))])
        out.append(loft('blade', R_, m, angle=60))
    return out
def spinner(x, y, z, r, l, m, back=.25):                                 # y: the propeller's plane
    return loft('spin', [[(x + q * r * math.cos(t), y + d, z + q * r * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 28, endpoint=False)] for d, q in [(-back, .96)] + [(l * math.sin(a) - 0, math.cos(a) ** .8) for a in np.linspace(0, 1.52, 11)] + [(l, .02)]], m, angle=70)
def finish(path, cg, parts, extras):
    for name, v in parts.items():
        objs, piv = v if isinstance(v, tuple) else (v, (0, -cg[0], cg[1])); o = join(name, objs, piv); o.location = (piv[0], piv[1] + cg[0], piv[2] - cg[1])
    bpy.context.view_layer.update(); occlusion([bpy.data.objects[k] for k in parts if k != 'gear' and not k.startswith('prop')], reach=2.2, rays=36)
    for name, p in {'ground': (0, cg[0], 0), **dict(extras)}.items(): empty(name, (p[0], -p[1] + cg[0], p[2] - cg[1]))
    print(os.path.basename(path), 'triangles', count()); export(path); print(round(os.path.getsize(path) / 1e3), 'kB')
def materials(spin):
    return dict(skin=mat('skin', rough=.52, tex=f'{SKIN}/{ID}.png'), dark=mat('dark', (.07, .075, .08), .8), soot=mat('soot', (.085, .078, .072), .9), rub=mat('rubber', (.05, .05, .055), .85), steel=mat('gear', (.66, .68, .68), .45, .2), win=mat('window', (.045, .06, .07), .06), frame=mat('frame', (.40, .45, .48), .5), blade=mat('blade', (.09, .095, .10), .45), spin=mat('spinner', *spin))
def start(id, spin): global ID; ID = id; reset(); kit._m.clear(); return materials(spin)

# ------------------------------------------------------------------ C-130J, the short one
def c130j():
    M = start('c130j', ((.13, .135, .14), .4)); S = M['skin']
    H = Hull([[0, 2.22, .02, .02, .02], [.12, 2.24, .34, .32, .34], [.4, 2.26, .66, .50, .58], [.8, 2.28, .97, .62, .80], [1.35, 2.32, 1.32, .76, 1.07], [1.85, 2.42, 1.58, 1.14, 1.34], [2.35, 2.48, 1.77, 1.60, 1.50], [3.1, 2.55, 1.98, 1.94, 1.68], [4.2, 2.60, 2.12, 2.05, 1.92], [5.5, 2.62, 2.16, 2.04, 2.01], [17.6, 2.62, 2.16, 2.04, 2.01], [19.7, 2.72, 2.12, 1.94, 1.62], [21.3, 2.95, 1.93, 1.69, 1.24], [23.5, 3.40, 1.42, 1.20, .66], [24.9, 3.75, 1.02, .82, .27], [27.4, 4.10, .52, .38, .20], [29.3, 4.26, .22, .15, .12], [29.79, 4.30, .05, .05, .05]], 2.15, 2.7, S)
    B = [H.o]
    for sd in (-1, 1):
        f, g = (lambda s, z, sd=sd: H.side(s, z, sd)), (lambda x, z, sd=sd: H.front(sd * x, z, 1.2, 3.2))
        for c in ([(2.56, 3.44), (3.14, 3.46), (3.14, 4.02), (2.68, 4.00)], [(1.98, 3.34), (2.48, 3.42), (2.60, 3.98), (2.30, 3.84)], [(1.62, 2.86), (1.95, 2.86), (1.98, 3.20), (1.76, 3.16)]): B.append(H.pane(c, M['win'], f))
        for c in ([(.04, 3.20), (.56, 3.20), (.52, 3.86), (.04, 3.90)], [(.63, 3.20), (1.10, 3.20), (.98, 3.76), (.59, 3.84)], [(.05, 3.98), (.46, 3.95), (.42, 4.24), (.05, 4.27)]): B.append(H.pane(c, M['win'], g))
        B.append(H.pane([(17.36, 2.18), (17.74, 2.18), (17.74, 2.54), (17.36, 2.54)], M['win'], f))
        for s, z in ((5.2, 3.05), (6.9, 3.05), (15.6, 3.05)): B.append(H.pane([(s - .14, z - .14), (s + .14, z - .14), (s + .14, z + .14), (s - .14, z + .14)], M['win'], f, soft=.48))
        # the long blister that holds the main wheels
        B.append(put_uv(loft('sp', [ring(-s, sd * x, z, w, u, d, 2.4, 28, 2.8) for s, x, z, w, u, d in ((8.95, 1.75, 1.55, .05, .05, .05), (9.3, 1.85, 1.52, .42, .34, .40), (10.2, 1.95, 1.50, .66, .66, .74), (11.4, 1.98, 1.50, .76, .84, .90), (15.0, 1.98, 1.50, .76, .84, .90), (16.4, 1.92, 1.56, .62, .66, .84), (17.4, 1.85, 1.66, .34, .30, .50), (17.8, 1.8, 1.7, .05, .05, .05))], S), round_))
    W = [(0, 11.30, 16.18, 4.36, .175, .745), (2.1, 11.30, 16.18, 4.36, .175, .745), (5.2, 11.36, 16.15, 4.49, .168, .745), (19.7, 11.94, 14.55, 5.12, .125, .745), (20.05, 12.06, 14.50, 5.135, .10, .745), (20.2, 12.40, 14.30, 5.14, .045, .745)]
    wing_ = lambda o: put_uv(o, lambda v, n, c: ('wing', min(abs(v.x), 20.15), -v.y - 11.30)); N = {}
    for sd, k in ((-1, 'l'), (1, 'r')):
        B.append(wing_(slab('w', W, 0, 'h', S, sd)))
        for x0, x1 in ((0, 2.4), (13.25, 13.4), (19.55, 20.2)): B.append(wing_(slab('wt', between(W, x0, x1), 'h', 1, S, sd)))
        q = between(W, 2.42, 13.2); N['flap_' + k] = ([wing_(slab('f', q, 'h', 1, S, sd))], (sd * 2.42, -(q[0][1] + .745 * (q[0][2] - q[0][1])), q[0][3])); q = between(W, 13.42, 19.52); N['elevon_' + k] = ([wing_(slab('e', q, 'h', 1, S, sd))], (sd * 13.42, -(q[0][1] + .745 * (q[0][2] - q[0][1])), q[0][3]))
    # the hump that carries the wing over the fuselage
    B.append(put_uv(loft('hump', [ring(-s, 0, 4.2, w, u, .5, 2.6, 30) for s, w, u in ((10.6, .3, .30), (11.0, 1.2, .50), (11.6, 1.75, .66), (13.5, 1.8, .70), (15.8, 1.6, .60), (17.0, 1.1, .48), (18.2, .3, .30))], S), round_))
    for i, (x, z) in enumerate(((-10.16, 4.08), (-4.95, 3.86), (4.95, 3.86), (10.16, 4.08))):
        nac = lambda v, n, c: ('nac', -v.y - 9.02, z + .62 - v.z)
        B.append(put_uv(loft('nac', [ring(-s, x, z + dz, w, u, d, 2.3, 30, 2.5) for s, dz, w, u, d in ((9.02, 0, .47, .45, .46), (9.12, 0, .53, .51, .66), (9.6, 0, .61, .57, .86), (10.6, 0, .64, .60, .92), (11.8, .02, .62, .58, .86), (13.2, .05, .55, .42, .64), (14.6, .10, .40, .22, .44), (15.5, .12, .30, .14, .30))], S), nac))
        B += [loft('mouth', [ring(-s, x, z - .60 + dz, w, h, h, 3, 24) for s, dz, w, h in ((9.00, 0, .36, .13), (9.10, 0, .34, .115))], M['dark'], cap=(True, True)), cyl('pipe', (x, -15.3, z + .08), (x, -15.72, z + .06), .21, M['soot'], .19, 20)]
        B.append(cyl('ring', (x, -8.86, z), (x, -9.03, z), .40, M['dark'], .44, 24)); N[f'prop_{i}'] = ([spinner(x, -8.80, z, .41, .78, M['spin'], .08)] + blades(6, 2.057, ((0, .2, .55, .85, 1), (.24, .36, .44, .34, .16)), ((0, .4, .7, 1), (0, -.05, .02, .34)), .34, M['blade'], -8.80, x, z), (x, -8.80, z))
    F = [(4.30, 18.2, 29.42, 0, .030), (4.72, 20.3, 29.36, 0, .040), (5.10, 23.0, 29.30, 0, .085), (5.5, 23.56, 29.24, 0, .115), (8.5, 25.22, 28.76, 0, .125), (11.0, 26.60, 28.36, 0, .125), (11.55, 27.0, 28.27, 0, .10), (11.70, 27.4, 28.2, 0, .05)]; F = [(*f, (28.05 - f[1]) / (f[2] - f[1]) if f[2] > 28.3 else .82) for f in F]
    B.append(put_uv(slab('fin', F, 0, 'h', S, up=True), flat_)); N['rudder'] = ([put_uv(slab('ru', F[1:], 'h', 1, S, up=True), flat_)], (0, -28.05, 4.72))
    T = [(.15, 24.55, 29.30, 4.42, .11, .68), (7.7, 26.42, 28.92, 4.42, .10, .68), (7.95, 26.75, 28.85, 4.42, .07, .68), (8.02, 27.1, 28.7, 4.42, .03, .68)]
    for sd, k in ((-1, 'l'), (1, 'r')):
        def tail(v, n, c): x = abs(v.x); le, te = [float(np.interp(x, [t[0] for t in T], [t[j] for t in T])) for j in (1, 2)]; return ('tail', (-v.y - le) / (te - le), min(1, x / 8.02))
        B.append(put_uv(slab('t', T, 0, 'h', S, sd), tail)); q = between(T, .24, 7.98); N['elevator_' + k] = ([put_uv(slab('el', q, 'h', 1, S, sd), tail)], (sd * .24, -(q[0][1] + .68 * (q[0][2] - q[0][1])), 4.42))
    G = [cyl('leg', (0, -3.35, 1.3), (0, -3.47, .5), .09, M['steel'], n=14), cyl('ax', (-.36, -3.47, .49), (.36, -3.47, .49), .05, M['steel']), *wheel(-.27, 3.47, .49, .27, M), *wheel(.27, 3.47, .49, .27, M)]
    for sd in (-1, 1):
        for s in (12.47, 14.0): G += [*wheel(sd * 2.12, s, .71, .50, M), cyl('ml', (sd * 1.75, -s, 1.6), (sd * 1.75, -s, .7), .11, M['steel'], n=14), cyl('ma', (sd * 1.72, -s, .71), (sd * 2.1, -s, .71), .08, M['steel'], n=12)]
        d = box('md', (sd * 2.72, -13.24, .86), (.06, 3.2, .74), S, (0, sd * 8, 0), .02); put_uv(d, flat_); d2 = box('nd', (sd * .42, -3.0, .82), (.03, 1.5, .40), S, (0, sd * 6, 0), .01); put_uv(d2, flat_); G += [d, d2]
    for a, b, r in (((0, -12.0, 4.9), (0, -12.1, 5.15), .02), ((0, -7.0, 4.62), (0, -7.1, 4.95), .02), ((0, -6.2, .62), (0, -6.3, .40), .05), ((0, -22.2, 4.6), (0, -22.35, 5.0), .02)): B.append(cyl('ant', a, b, r, M['frame'], n=8))
    finish(f'{OUT}/c130j.glb', (12.75, 2.60), {'body': B, **N, 'gear': G}, [('nozzle_0', (-4.95, 15.72, 3.92)), ('nozzle_1', (4.95, 15.72, 3.92)), ('tip_l', (-20.2, 13.4, 5.14)), ('tip_r', (20.2, 13.4, 5.14)), ('beacon', (0, 27.9, 11.8))])

# ------------------------------------------------------------------ L-410 UVP-E20
def l410():
    M = start('l410', ((.74, .75, .76), .22, .9)); S = M['skin']
    H = Hull([[0, 1.26, .02, .02, .02], [.12, 1.26, .17, .15, .16], [.5, 1.24, .38, .31, .41], [1.35, 1.28, .67, .51, .56], [1.85, 1.34, .81, .69, .68], [2.47, 1.50, .93, 1.13, .87], [2.9, 1.58, .98, 1.16, .96], [3.7, 1.64, 1.02, 1.16, 1.02], [7.3, 1.66, 1.04, 1.16, 1.04], [8.6, 1.72, 1.0, 1.13, 1.03], [10.17, 1.95, .80, 1.0, .97], [11.6, 2.18, .52, .80, .72], [13.0, 2.32, .20, .48, .33], [13.35, 2.35, .06, .2, .15]], 2.3, 2.6, S)
    B = [H.o]
    for sd in (-1, 1):
        f, g = (lambda s, z, sd=sd: H.side(s, z, sd)), (lambda x, z, sd=sd: H.front(sd * x, z, 1.7, 3.0)); q = .025
        B.append(H.pane([(3.02, 2.08), (3.46, 2.10), (3.46, 2.42), (3.04, 2.42)], M['win'], f)); B.append(H.pane([(2.40, 2.05), (2.92, 2.07), (2.92, 2.42), (2.62, 2.36)], M['win'], f)); B.append(H.pane([(.03, 2.09), (.60, 2.09), (.50, 2.50), (.03, 2.56)], M['win'], g))
        for s in (4.3, 4.88, 5.42, 5.95, 6.48, 7.0, 7.5) + ((7.98, 8.46) if sd > 0 else (9.35,)): B.append(H.pane([(s - .13, 1.67), (s + .13, 1.67), (s + .13, 2.03), (s - .13, 2.03)], M['win'], f, soft=.36))
        B.append(put_uv(loft('sp', [ring(-s, sd * x, z, w, u, d, 2.2, 24) for s, x, z, w, u, d in ((4.65, .95, .86, .03, .03, .03), (5.0, 1.05, .86, .34, .14, .16), (5.6, 1.12, .88, .50, .22, .24), (6.3, 1.12, .90, .52, .24, .24), (6.9, 1.06, .88, .38, .18, .20), (7.35, .95, .84, .03, .03, .03))], S), lambda v, n, c, sd=sd: ('left' if sd < 0 else 'right', min(max(-v.y, 5.2), 7.0), min(v.z, .78))))
    W = [(0, 5.20, 7.45, 2.93, .18, .74), (1.0, 5.20, 7.45, 2.93, .18, .74), (2.42, 5.22, 7.32, 2.97, .175, .74), (9.5, 5.46, 6.74, 3.19, .12, .74), (9.74, 5.48, 6.72, 3.20, .12, .74)]
    def wing_(o):
        def f(v, n, c): x = abs(v.x); le, te = [float(np.interp(x, [t[0] for t in W], [t[j] for t in W])) for j in (1, 2)]; return ('wing', min(x, 9.95), 2.5 * (-v.y - le) / (te - le))
        return put_uv(o, f)
    N = {}
    for sd, k in ((-1, 'l'), (1, 'r')):
        B.append(wing_(slab('w', W, 0, 'h', S, sd)))
        for x0, x1 in ((0, 1.05), (5.92, 5.98), (9.5, 9.74)): B.append(wing_(slab('wt', between(W, x0, x1), 'h', 1, S, sd)))
        q = between(W, 1.07, 5.90); N['flap_' + k] = ([wing_(slab('f', q, 'h', 1, S, sd))], (sd * 1.07, -(q[0][1] + .74 * (q[0][2] - q[0][1])), q[0][3])); q = between(W, 6.0, 9.48); N['elevon_' + k] = ([wing_(slab('e', q, 'h', 1, S, sd))], (sd * 6.0, -(q[0][1] + .74 * (q[0][2] - q[0][1])), q[0][3]))
        B.append(put_uv(loft('tank', [ring(-s, sd * 9.93, z, r, r, r, 2, 26) for s, r, z in ((4.55, .02, 3.20), (4.62, .10, 3.20), (4.8, .19, 3.20), (5.1, .27, 3.20), (5.5, .305, 3.20), (6.0, .30, 3.20), (6.5, .24, 3.21), (7.0, .13, 3.23), (7.38, .02, 3.25))], S), lambda v, n, c: ('tank', -v.y - 4.55, 3.52 - v.z)))
        x, z = sd * 2.42, 2.45
        B.append(put_uv(loft('nac', [ring(-s, x, z + dz, w, u, d, 2.3, 28) for s, dz, w, u, d in ((3.62, 0, .25, .24, .25), (3.75, 0, .33, .32, .34), (4.2, 0, .41, .40, .50), (4.8, .02, .42, .42, .50), (5.5, .10, .38, .36, .44), (6.2, .25, .28, .24, .36), (6.9, .40, .10, .10, .16))], S), lambda v, n, c: ('nac', -v.y - 3.62, 2.87 - v.z)))
        B.append(put_uv(loft('chin', [ring(-s, x, zz, w, h, h, 2.2, 22) for s, zz, w, h in ((3.95, 2.02, .22, .15), (4.05, 2.01, .27, .20), (4.5, 2.02, .27, .20), (5.0, 2.08, .16, .12), (5.35, 2.14, .03, .03))], S), lambda v, n, c: ('nac', .2 + (-v.y - 3.95) * .2, .3))); B.append(loft('in', [ring(-s, x, 2.02, .18, .11, .11, 2.2, 20) for s in (3.935, 3.96)], M['dark']))
        for o in (-1, 1): B.append(box('ex', (x + o * .44, -4.32, 2.50), (.16, .30, .22), M['soot'], (0, 0, -o * 24), .03))
        N[f'prop_{0 if sd < 0 else 1}'] = ([spinner(x, -3.50, z, .22, .40, M['spin'], .10)] + blades(5, 1.15, ((0, .2, .6, .9, 1), (.12, .17, .20, .17, .09)), ((0, 1), (0, 0)), .19, M['blade'], -3.50, x, z), (x, -3.50, z))
    F = [(2.45, 10.45, 13.20, 0, .06), (2.95, 10.62, 13.38, 0, .07), (3.15, 11.02, 13.45, 0, .10), (5.37, 12.73, 14.22, 0, .11), (5.72, 13.0, 14.35, 0, .09), (5.82, 13.3, 14.36, 0, .04)]; hinge = lambda z: 12.35 + (z - 2.42) * .455; F = [(*q, (hinge(q[0]) - q[1]) / (q[2] - q[1])) for q in F]
    B.append(put_uv(slab('fin', F, 0, 'h', S, up=True), flat_)); N['rudder'] = ([put_uv(slab('ru', F, 'h', 1, S, up=True), flat_)], (0, -hinge(2.45), 2.45))
    B.append(put_uv(slab('ven', [(.98, 10.9, 12.0, 0, .05), (1.12, 10.65, 12.55, 0, .05), (1.42, 10.5, 12.80, 0, .05), (2.05, 10.4, 13.12, 0, .05)], 0, 1, S, up=True), flat_))
    T = [(.10, 11.28, 13.18, 3.42, .11, .62), (3.25, 11.84, 12.96, 3.80, .10, .62), (3.37, 12.0, 12.9, 3.81, .05, .62)]
    for sd, k in ((-1, 'l'), (1, 'r')):
        def tail(v, n, c): x = abs(v.x); le, te = [float(np.interp(x, [t[0] for t in T], [t[j] for t in T])) for j in (1, 2)]; return ('tail', (-v.y - le) / (te - le), min(1, x / 3.37))
        B.append(put_uv(slab('t', T, 0, 'h', S, sd), tail)); q = between(T, .13, 3.33); N['elevator_' + k] = ([put_uv(slab('el', q, 'h', 1, S, sd), tail)], (sd * .13, -(q[0][1] + .62 * (q[0][2] - q[0][1])), q[0][3]))
    G = [cyl('leg', (0, -2.15, .9), (0, -2.3, .30), .05, M['steel'], n=12), *wheel(0, 2.35, .275, .20, M)]
    d = box('nd', (0, -2.02, .50), (.26, .03, .36), S, (12, 0, 0), .01); put_uv(d, lambda v, n, c: ('belly', 4., .3)); G.append(d)
    for sd in (-1, 1): G += [*wheel(sd * 1.82, 6.25, .36, .29, M), cyl('leg', (sd * 1.15, -6.1, .92), (sd * 1.66, -6.25, .37), .06, M['steel'], n=12), cyl('drag', (sd * 1.2, -5.7, .90), (sd * 1.62, -6.2, .45), .035, M['steel'], n=10), cyl('ax', (sd * 1.62, -6.25, .36), (sd * 1.85, -6.25, .36), .05, M['steel'], n=10)]
    for a, b, r in (((0, -5.0, 3.05), (0, -5.15, 3.35), .014), ((0, -8.8, 2.8), (0, -8.95, 3.15), .014), ((-.5, -3.9, .66), (-.5, -4.0, .42), .02)): B.append(cyl('ant', a, b, r, M['frame'], n=8))
    finish(f'{OUT}/l410.glb', (5.75, 1.75), {'body': B, **N, 'gear': G}, [('nozzle_0', (-2.42, 6.4, 2.6)), ('nozzle_1', (2.42, 6.4, 2.6)), ('tip_l', (-10.15, 5.6, 3.2)), ('tip_r', (10.15, 5.6, 3.2)), ('beacon', (0, 14.0, 5.92))])
c130j(); l410()
