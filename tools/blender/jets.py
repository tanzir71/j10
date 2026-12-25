"""Build the outside of both jets. python3 jets.py OUT_DIR
Stations are metres from the nose tip, heights are metres above the ground with wheels down. Shapes are read off public drawings and photos by eye (within about 5 cm), not factory data."""
import sys, os, math, bpy, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; import livery
OUT = sys.argv[1] if len(sys.argv) > 1 else '.'; TMP = os.environ.get('TMPDIR', '/tmp')

def skin_uv(ob, cut=.62):
    me = ob.data; l = me.uv_layers.new(name='UVMap') if not me.uv_layers else me.uv_layers[0]
    for p in me.polygons:
        side = abs(p.normal.x) > cut; band = 'top' if not side else ('left' if p.normal.x < 0 else 'right')
        for i in p.loop_indices:
            v = me.vertices[me.loops[i].vertex_index].co; l.data[i].uv = livery.uv(-v.y, abs(v.x) if band == 'top' else v.z, band)
def body(name, rows, ex, m, n=44, count_=56, mat_=None, cap=(True, True)):
    """rows: station, centre height, half width, up, down"""
    t = smooth_table(rows, count_); return loft(name, [ring(-r[0], 0, r[1], max(r[2], .004), max(r[3], .004), max(r[4], .004), ex, n) for r in t], mat_ or m, angle=60, cap=cap)
def wheel(x, s, r, w, rub, met):
    y = -s; a = cyl('t', (x - w / 2, y, r), (x + w / 2, y, r), r, rub, n=28); b = cyl('h', (x - w / 2 - .01, y, r), (x + w / 2 + .01, y, r), r * .55, met, n=20); return [a, b]
def finish(path, cg, parts, extras=()):
    """parts: {node: [objects] or ([objects], pivot)}"""
    for name, v in parts.items():
        objs, piv = v if isinstance(v, tuple) else (v, (0, -cg[0], cg[1])); o = join(name, objs, piv); o.location = (piv[0], piv[1] + cg[0], piv[2] - cg[1])
    bpy.context.view_layer.update(); occlusion([bpy.data.objects[k] for k in parts if k not in ('canopy', 'gear')])
    for name, p in {'ground': (0, cg[0], 0), **dict(extras)}.items(): empty(name, (p[0], -p[1] + cg[0], p[2] - cg[1]))
    print(os.path.basename(path), 'triangles', count()); export(path); print(round(os.path.getsize(path) / 1e3), 'kB')

COMMON = dict(rows_side=[], hatches=[])
def materials(skin):
    return dict(skin=mat('skin', rough=.52, tex=skin), dark=mat('dark', (.09, .10, .11), .8), metal=mat('hot_metal', (.40, .37, .34), .42, .85), soot=mat('soot', (.085, .078, .072), .9), rub=mat('rubber', (.05, .05, .055), .85),
        steel=mat('gear', (.72, .74, .74), .45, .2), glass=mat('canopy_glass', (.20, .25, .27), .04, 0, .42), seat=mat('seat', (.16, .18, .16), .85), frame=mat('frame', (.40, .45, .48), .5), suit=mat('suit', (.27, .31, .24), .9), helmet=mat('helmet', (.86, .87, .86), .35))
def pilot(x, s, z, M):
    y = -s; return [loft('p', [ring(y + .02, x, z - .02, .14, .15, .14, 2, 16), ring(y + .13, x, z, .10, .10, .12, 2, 16)], M['helmet']), loft('p2', [ring(y - .13, x, z, .08, .08, .08, 2, 16), ring(y - .06, x, z, .135, .15, .15, 2, 16), ring(y + .02, x, z - .02, .14, .15, .14, 2, 16)], M['helmet']),
        box('v', (x, y + .13, z - .01), (.17, .05, .10), M['dark'], bevel=.03), box('t', (x, y - .02, z - .42), (.40, .26, .52), M['suit'], (8, 0, 0), .08), box('s', (x, y - .27, z - .30), (.44, .16, 1.05), M['seat'], (14, 0, 0), .04), box('h', (x, y - .22, z + .04), (.30, .14, .24), M['seat'], (10, 0, 0), .03)]

# ------------------------------------------------------------------ J-10C
def j10c():
    reset(); L = 16.6
    dark_top = [[(3.6, 0), (4.4, .5), (6.0, .62), (7.6, .75), (9.0, .55), (10.2, .7), (11.6, .5), (12.6, 0)], [(8.6, 1.6), (9.6, 1.2), (11.6, 1.5), (12.6, 2.6), (11.8, 3.6), (10.6, 2.9)], [(12.0, 4.0), (13.2, 3.9), (13.2, 5), (12.0, 5)], [(5.6, 1.0), (7.2, 1.0), (7.2, 2.1), (6.7, 2.1)], [(12.6, .6), (15, .5), (15, 1.0), (12.8, 1.1)]]
    dark_side = [[(4.6, 3.2), (6.4, 3.35), (8.6, 3.05), (11.2, 3.1), (12.4, 3.6), (12.2, 2.8), (9.6, 2.72), (7.4, 2.85), (5.6, 2.9)], [(9.5, 1.2), (12.8, 1.1), (13.8, 1.7), (11, 1.55)]]
    livery.paint(dict(COMMON, dark_top=dark_top, dark_side=dark_side, tips=[([(0, 1.2), (1.72, 1.2), (1.86, 3.1), (0, 3.1)], [(0, 0), (1.78, 0), (1.78, 1), (0, 1)], 0), ([(14.4, 5.38), (17, 5.38), (17, 6), (14.4, 6)], None, 0)],
        panels_side=[(s, 1.1, 2.95) for s in (2.35, 3.0, 5.5, 6.05, 6.9, 7.4, 8.5, 9.9, 10.55, 11.6, 12.3, 13.3, 14.0)] + [(14.8, 3.4, 5.3)], rows_side=[(2.02, 2.4, 6.9), (2.62, 5.4, 11.8), (3.42, 13.2, 16.4)], hatches=[(5.0, 2.35, .3, .16), (6.4, 2.25, .22, .22), (6.4, 1.6, .36, .22), (8.0, 1.5, .5, .2), (10.2, 2.75, .3, .16), (12.8, 2.5, .5, .3), (3.4, 2.3, .16, .2), (14.4, 3.75, .16, .16)],
        lines_top=[((s, 0), (s, .75)) for s in (2.35, 3.0, 5.5, 6.2, 6.9, 7.7, 8.5, 9.3, 10.0, 10.7, 11.4, 12.3, 13.0, 13.7, 14.3)] + [((6.0, .28), (14.6, .28)), ((6.2, .55), (14.6, .6)), ((9.4, 1.5), (12.55, 1.5)), ((11.4, 3.9), (12.5, 3.9)), ((10.9, 2.2), (10.9, 3.2)), ((12.0, .9), (12.0, 4.4)), ((11.0, 1.5), (11.0, 2.2)), ((6.35, 1.35), (7.25, 1.5)), ((6.95, .9), (7.1, 2.1)), ((9.1, 2.2), (12.7, 2.2)), ((10.5, 3.2), (12.7, 3.2)), ((10.0, .8), (10.0, 2.2)), ((11.2, .8), (11.2, 3.2)), ((12.55, .9), (12.55, 4.9)), ((8.0, 1.1), (12.4, 4.6))],
        marks=dict(flag=(14.35, 4.55), serial='26101', serial_at=(14.35, 4.27), title_at=(13.35, 3.60), nose_at=(2.75, 2.32), roundel=(12.25, 2.12), wing=(11.35, 2.55, .95))), f'{TMP}/j10c.png')
    M = materials(f'{TMP}/j10c.png'); S = M['skin']
    # station, centre height, half width, up, down
    fus = body('fus', [[0, 2.10, .012, .012, .012], [.3, 2.12, .10, .09, .10], [.8, 2.18, .24, .23, .23], [1.75, 2.28, .43, .42, .42], [2.4, 2.36, .53, .52, .45], [3.2, 2.42, .62, .53, .45], [4.4, 2.46, .67, .66, .52], [5.6, 2.42, .69, .80, .70], [7.0, 2.30, .72, .84, .95], [8.8, 2.20, .80, .74, .93], [10.6, 2.12, .92, .78, .84], [12.2, 2.10, .98, .82, .72], [13.6, 2.12, .92, .76, .66], [14.7, 2.14, .78, .68, .62]], 2.3, S, cap=(True, False))
    skin_uv(fus)
    r = lambda s, zc, w, up, dn: ring(-s, 0, zc, w, up, dn, 4.5, 44, 4.5)
    # chin intake with a swept lip, no splitter plate
    lip = []
    for s, zc, w, up, dn, sw in ((4.45, 1.66, .60, .30, .36, .55), (4.62, 1.64, .655, .34, .40, .50), (5.6, 1.62, .68, .42, .42, 0), (7.4, 1.60, .70, .45, .42, 0), (9.6, 1.58, .72, .40, .38, 0), (11.6, 1.62, .70, .36, .32, 0), (13.4, 1.76, .60, .30, .26, 0)):
        lip.append([(x, y - sw * (1 - (z - (zc - dn)) / (up + dn)), z) for x, y, z in r(s, zc, w, up, dn)])
    intake = loft('intake', lip, S, cap=(False, True), angle=60); skin_uv(intake)
    mouth = loft('mouth', [[(x * .95, y - .02, zc + (z - zc) * .93) for x, y, z in lip[0]] for zc in (1.64,)] + [[(x * .85, -5.6 + 0 * y, 1.62 + (z - 1.62) * .8) for x, y, z in lip[2]]], M['dark'], cap=(False, True))
    hump = body('hump', [[4.2, 2.10, .02, .02, .02], [4.8, 2.02, .30, .10, .16], [5.6, 2.0, .40, .1, .2]], 2, S, count_=10); skin_uv(hump)
    parts = [fus, intake, mouth, hump]
    lerx = lambda sd: loft('wr', [[(sd * x, -(s + u * c), z + h * t / 2) for u, h in FOIL] + [(sd * x, -(s + u * c), z - h * t / 2) for u, h in FOIL[::-1]][:-1] for x, s, c, z, t in ((.55, 6.75, 6.2, 1.86, .34), (.80, 7.0, 5.95, 1.78, .26), (1.15, 7.45, 5.45, 1.70, .20))], S, angle=50)
    for sd in (-1, 1):
        w = [lerx(sd), wing('w', [(1.14, -7.44, -12.92, 1.70, .037), (2.2, -8.85, -12.9, 1.60, .035), (3.4, -10.45, -12.87, 1.50, .034), (4.7, -12.18, -12.85, 1.45, .034), (4.9, -12.55, -12.84, 1.45, .02)], S, sd)]
        w.append(cyl('rail', (sd * 4.9, -11.95, 1.45), (sd * 4.9, -12.95, 1.45), .045, S, n=10))
        v = wing('ventral', [(0, 0, -1.72, 0, .04), (.62, -.55, -1.72, 0, .04)], S); v.data.transform(Matrix.Rotation(math.radians(52), 4, 'Y')); v.data.transform(Matrix.Scale(sd, 4, (1, 0, 0))); v.data.transform(Matrix.Translation((sd * .72, -13.0, 1.55))); w.append(v)
        shelf = box('shelf', (sd * .90, -13.9, 2.05), (.34, 2.6, .5), S, bevel=.10); w.append(shelf)
        for o in w: skin_uv(o)
        parts += w
    fn = fin('fin', [(2.95, -11.3, -15.6, 0, .05), (3.38, -11.95, -15.75, 0, .045), (5.45, -15.0, -16.28, 0, .036), (5.62, -15.2, -16.3, 0, .036)], S); pod = body('pod', [[14.6, 5.70, .01, .01, .01], [15.0, 5.70, .07, .06, .06], [16.2, 5.70, .07, .06, .06], [16.45, 5.70, .02, .02, .02]], 2.5, S, 16, 12)
    base = body('base', [[11.2, 3.02, .02, .02, .05], [12.4, 3.10, .13, .28, .3], [14.0, 3.12, .16, .28, .3], [16.0, 3.18, .15, .2, .16], [16.5, 3.2, .04, .05, .05]], 2.6, S, 24, 24)
    for o in (fn, pod, base): skin_uv(o)
    parts += [fn, pod, base]
    # fixed refuelling probe, right side: the pilot sees it all the time
    P = [(.48, -3.15, 2.50), (.60, -3.0, 2.70), (.70, -2.72, 2.88), (.72, -2.35, 2.96), (.70, -1.95, 2.98)]; pr = tube('probe', P, .042, S, 12); skin_uv(pr); tip = cyl('probetip', (.70, -1.95, 2.98), (.70, -1.70, 2.98), .038, M['dark'], .026, 12); parts += [pr, tip]
    bl = loft('blister', [ring(-2.10, .24, 2.80, .02, .02, .1, 2, 16), ring(-2.14, .24, 2.80, .055, .055, .12, 2, 16), ring(-2.24, .24, 2.80, .075, .075, .12, 2, 16), ring(-2.5, .24, 2.79, .07, .065, .12, 2, 16), ring(-2.95, .24, 2.80, .03, .02, .1, 2, 16)], S); skin_uv(bl); parts.append(bl)
    for a, b in (((.45, -1.9, 2.05), (.62, -1.75, 2.0)), ((-.45, -1.9, 2.05), (-.62, -1.75, 2.0))): parts.append(cyl('pitot', a, b, .012, M['steel'], n=8))
    ant = fin('ant', [(3.1, -7.4, -7.6, 0, .1), (3.42, -7.5, -7.6, 0, .1)], S); skin_uv(ant); parts.append(ant)
    # nozzle petals
    nz = []; pet = 24
    for y0, y1, r0, r1 in ((-14.62, -15.1, .66, .62), (-15.1, -15.85, .62, .46)):
        nz.append(loft('noz', [[((rr + (.012 if i % 2 else 0)) * math.cos(math.pi * i / pet), y, 2.14 + (rr + (.012 if i % 2 else 0)) * math.sin(math.pi * i / pet)) for i in range(pet * 2)] for y, rr in ((y0, r0), (y1, r1))], M['metal'], cap=(False, False), smooth=False))
    nz.append(loft('nozin', [[(rr * math.cos(math.pi * i / pet), y, 2.14 + rr * math.sin(math.pi * i / pet)) for i in range(pet * 2)] for y, rr in ((-15.85, .455), (-15.1, .58), (-13.4, .5))], M['soot'], cap=(False, True)))
    for rr in (.18, .33): nz.append(tube('holder', [(rr * math.cos(a), -13.75, 2.14 + rr * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 29)], .022, M['metal'], 8, up=(0, 1, 0)))
    for k in range(8): nz.append(cyl('strut', (.05 * math.cos(k * math.pi / 4), -13.75, 2.14 + .05 * math.sin(k * math.pi / 4)), (.49 * math.cos(k * math.pi / 4), -13.75, 2.14 + .49 * math.sin(k * math.pi / 4)), .014, M['metal'], n=6))
    parts += nz
    # canopy: glass and frame separate so the cockpit view can hide the glass
    top = smooth_table([[2.62, 2.90, .02, .02], [2.95, 2.90, .32, .22], [3.45, 2.90, .45, .48], [4.2, 2.92, .47, .63], [5.0, 2.95, .43, .52], [5.75, 3.02, .26, .30], [6.15, 3.08, .10, .12]], 26)
    arc = lambda q: [(q[2] * math.cos(a), -q[0], q[1] + q[3] * math.sin(a)) for a in np.linspace(-.12, math.pi + .12, 25)]
    glass = loft('glass', [arc(q) for q in top], M['glass'], closed=False, cap=(False, False), angle=80)
    at = lambda s: [np.interp(s, top[:, 0], top[:, k]) for k in range(4)]
    fr = [tube('bow', [(x * 1.008, y, z + .004) for x, y, z in arc(at(3.42))], 0, M['frame'], sq=(.028, .012), up=(0, 1, 0)), tube('bow2', [(x * 1.008, y, z + .004) for x, y, z in arc(at(5.3))], 0, M['frame'], sq=(.05, .012), up=(0, 1, 0))]
    for sd in (-1, 1): fr.append(tube('sill', [(sd * (np.interp(s, top[:, 0], top[:, 2]) + .006), -s, np.interp(s, top[:, 0], top[:, 1]) - .03) for s in np.linspace(2.75, 6.0, 18)], 0, M['frame'], sq=(.02, .035)))
    tub = box('tub', (0, -4.35, 2.90), (.80, 2.0, .08), M['dark'], bevel=0)
    G = [cyl('ol', (0, -6.6, .75), (0, -6.45, 1.35), .06, M['steel'], n=12), *wheel(-.09, 6.65, .27, .10, M['rub'], M['steel']), *wheel(.09, 6.65, .27, .10, M['rub'], M['steel']), cyl('ax', (-.1, -6.65, .27), (.1, -6.65, .27), .04, M['steel']), cyl('ol2', (0, -6.65, .27), (0, -6.6, .8), .04, M['steel']), box('nd', (.22, -6.3, 1.02), (.02, .9, .4), S, (0, 14, 0), .005)]
    for sd in (-1, 1): G += [cyl('leg', (sd * .62, -10.0, 1.4), (sd * 1.08, -10.25, .45), .07, M['steel'], n=12), cyl('drag', (sd * .62, -9.3, 1.35), (sd * .98, -10.2, .7), .035, M['steel'], n=10), *wheel(sd * 1.12, 10.28, .38, .22, M['rub'], M['steel']), box('md', (sd * .62, -10.0, 1.05), (.02, 1.3, .55), S, (0, -sd * 20, 0), .005)]
    for o in G:
        if o.name.startswith(('nd', 'md')): skin_uv(o)
    N = {'body': parts, 'canopy': [glass], 'canopy_frame': fr, 'pilot': pilot(0, 4.15, 3.18, M) + [tub], 'gear': G}
    for sd, k in ((-1, 'l'), (1, 'r')):
        c = wing('c', [(.62, -4.95, -7.12, 2.52, .035), (1.4, -5.95, -7.3, 2.62, .034), (2.22, -6.98, -7.5, 2.72, .03)], S, sd); skin_uv(c); sp = cyl('spind', (sd * .60, -5.55, 2.52), (sd * .74, -5.62, 2.53), .10, S); skin_uv(sp); N['canard_' + k] = ([c, sp], (sd * .62, -6.3, 2.52))
        e = [loft('e', [[(sd * x, -12.52, z + t), (sd * x, -(12.52 + c), z), (sd * x, -12.52, z - t)] for x, z, c, t in ((a, za, ca, ta), (b, zb, cb, tb))], S, smooth=False) for a, za, ca, ta, b, zb, cb, tb in ((1.16, 1.70, .56, .040, 2.68, 1.565, .52, .034), (2.71, 1.563, .52, .034, 4.72, 1.45, .46, .022))]
        for o in e: skin_uv(o)
        N['elevon_' + k] = (e, (sd * 1.16, -12.52, 1.70))
    ru = fin('ru', [(3.5, -14.75, -15.77, 0, .05), (5.3, -15.55, -16.24, 0, .036)], S); ru.data.transform(Matrix.Scale(1.12, 4, (1, 0, 0))); skin_uv(ru); N['rudder'] = ([ru], (0, -14.75, 3.5))
    finish(f'{OUT}/j10c.glb', (9.4, 2.05), N, [('nozzle_0', (0, 15.85, 2.14)), ('tip_l', (-4.9, 12.5, 1.45)), ('tip_r', (4.9, 12.5, 1.45))])

# ------------------------------------------------------------------ Yak-130
def yak130():
    reset()
    dark_top = [[(5.2, 0), (5.4, .8), (7.4, .9), (8.4, .5), (8.6, 0)], [(6.4, 1.2), (8.6, 1.4), (9, 2.6), (8.2, 3.4), (7.4, 2.4)], [(10.0, .5), (11.4, .4), (11.8, 1.6), (11.2, 2.0)], [(8.4, 4.0), (9.2, 3.9), (9.2, 5), (8.2, 5)]]
    dark_side = [[(5.3, 2.75), (6.2, 2.6), (8.2, 2.45), (8.9, 2.25), (8.3, 2.02), (6.8, 1.95), (5.5, 1.86), (5.1, 2.25)], [(4.2, .5), (9.4, .7), (9.0, 1.15), (5, 1.02)]]
    livery.paint(dict(COMMON, dark_top=dark_top, dark_side=dark_side, tips=[([(0, .3), (.60, .3), (.60, 2), (0, 2)], [(0, 0), (.6, 0), (.6, 1), (0, 1)], 0), ([(10.0, 4.22), (12, 4.22), (12, 5), (10, 5)], None, 0)],
        panels_side=[(s, .7, 2.0) for s in (1.7, 2.7, 3.4, 4.4, 5.6, 6.4, 7.3, 8.2, 9.2, 10.1, 10.8)] + [(10.3, 2.3, 4.2)], rows_side=[(1.05, 1.6, 9.2), (1.90, 5.4, 11.0)], hatches=[(6.3, 2.12, .55, .3), (5.4, 2.0, .7, .22), (2.2, 1.25, .16, .1), (4.0, 1.0, .14, .14), (9.5, 1.6, .2, .2), (9.4, 1.88, .26, .08)],
        lines_top=[((s, 0), (s, .8)) for s in (5.6, 6.0, 6.4, 6.9, 7.3, 7.8, 8.2, 8.7, 9.2, 9.7, 10.1, 10.6)] + [((5.6, .26), (10.8, .2)), ((5.6, .52), (9.6, .5)), ((7.0, 1.3), (7.0, 3.9)), ((7.6, 1.1), (7.8, 4.6)), ((6.5, 2.3), (8.4, 2.3)), ((7.3, 3.8), (8.6, 3.8)), ((10.6, .5), (11.3, 2.5)), ((6.3, 1.7), (8.6, 1.7)), ((7.0, 3.0), (8.8, 3.0)), ((8.25, .9), (8.6, 4.8)), ((6.0, 1.0), (7.9, 4.6))],
        marks=dict(flag=(9.90, 3.24), serial='15105', serial_at=(9.90, 2.97), title_at=(9.55, 2.50), nose_at=(2.40, 1.24), roundel=(9.05, 1.30))), f'{TMP}/yak130.png')
    M = materials(f'{TMP}/yak130.png'); S = M['skin']
    fus = body('fus', [[0, .98, .012, .012, .012], [.25, 1.02, .10, .10, .09], [.62, 1.10, .215, .23, .21], [1.2, 1.18, .34, .36, .37], [1.75, 1.22, .42, .44, .49], [2.7, 1.28, .50, .42, .54], [3.8, 1.36, .53, .46, .58], [5.0, 1.45, .56, .72, .62], [5.7, 1.46, .60, 1.02, .62], [6.6, 1.46, .66, .86, .60], [7.6, 1.48, .66, .73, .60], [8.8, 1.56, .58, .61, .54], [9.8, 1.66, .42, .44, .38], [10.8, 1.74, .27, .27, .22], [11.3, 1.78, .20, .20, .16]], 2.35, S)
    skin_uv(fus); parts = [fus]
    for sd in (-1, 1):
        na = []
        for s, x, zc, w, up, dn, sw in ((4.72, .72, 1.18, .25, .36, .38, .42), (5.0, .74, 1.17, .28, .39, .40, .36), (6.0, .72, 1.18, .36, .42, .42, 0), (7.6, .66, 1.20, .42, .42, .38, 0), (9.0, .56, 1.26, .40, .38, .32, 0), (9.75, .48, 1.30, .31, .28, .28, 0)):
            na.append([(sd * px, y - sw * (1 - (z - (zc - dn)) / (up + dn)), z) for px, y, z in ring(-s, x, zc, w, up, dn, 4 if s < 8 else 2.4, 32)])
        n = loft('nac', na, S, cap=(False, False), angle=60); skin_uv(n); mouth = loft('mouth', [[(x, y - .02, z) for x, y, z in na[0]], [(sd * .72 + (x - sd * .74) * .8, -5.9, 1.17 + (z - 1.17) * .8) for x, y, z in na[1]]], M['dark'], cap=(False, True))
        nz = loft('nz', [ring(-9.7, sd * .48, 1.30, .30, .27, .27, 2, 28), ring(-10.15, sd * .47, 1.31, .245, .235, .235, 2, 28)], M['metal'], cap=(False, False)); ni = loft('ni', [ring(-10.15, sd * .47, 1.31, .24, .23, .23, 2, 28), ring(-9.3, sd * .48, 1.30, .2, .2, .2, 2, 28)], M['soot'], cap=(False, True)); cone_ = cyl('cone', (sd * .48, -9.32, 1.30), (sd * .48, -9.75, 1.30), .10, M['metal'], .02, 16)
        # strake over the intake, running into the wing
        lx = wing('lerx', [(.45, -3.05, -8.75, 1.74, .030), (.72, -3.75, -8.72, 1.73, .024), (.98, -4.85, -8.70, 1.72, .020), (1.12, -5.75, -8.68, 1.71, .040)], S, sd)
        w = wing('w', [(1.10, -5.82, -8.68, 1.71, .055), (2.9, -6.92, -8.86, 1.63, .052), (2.92, -6.76, -8.86, 1.63, .050), (4.55, -7.80, -9.02, 1.56, .046), (4.86, -8.15, -9.04, 1.55, .03)], S, sd); t = cyl('tip', (sd * 4.88, -7.9, 1.55), (sd * 4.88, -9.1, 1.55), .035, M['frame'], n=10)
        for o in (lx, w): skin_uv(o)
        parts += [n, mouth, nz, ni, cone_, lx, w, t]
    G_, R_ = mat('green', (0, .416, .306), .5), mat('disc', (.886, .204, .243), .5)
    for sd in (-1, 1):
        for rr, m_, dz in ((.34, G_, .110), (.17, R_, .114)): parts.append(cyl('under', (sd * 3.2, -7.95, 1.62 - dz + .004), (sd * 3.2, -7.95, 1.62 - dz), rr, m_, n=28))
    fn = fin('fin', [(2.0, -8.0, -10.75, 0, .055), (2.25, -8.3, -10.8, 0, .05), (4.72, -10.86, -11.46, 0, .045)], S); skin_uv(fn); parts.append(fn)
    for a, b, r_ in (((0, -10.9, 4.18), (0, -11.72, 4.18), .022), ((0, -.02, .98), (0, .30, .97), .010), ((-.36, -1.05, 1.0), (-.52, -.95, .92), .012), ((.36, -1.05, 1.0), (.52, -.95, .92), .012)): parts.append(cyl('probe', a, b, r_, M['steel'], n=8))
    top = smooth_table([[1.62, 1.62, .02, .02], [1.95, 1.64, .26, .20], [2.45, 1.70, .40, .48], [3.1, 1.76, .46, .74], [3.9, 1.88, .48, .78], [4.6, 2.02, .47, .64], [5.15, 2.18, .42, .42], [5.55, 2.32, .30, .16]], 26)
    arc = lambda q: [(q[2] * math.cos(a), -q[0], q[1] + q[3] * math.sin(a)) for a in np.linspace(-.12, math.pi + .12, 25)]; at = lambda s: [np.interp(s, top[:, 0], top[:, k]) for k in range(4)]
    glass = loft('glass', [arc(q) for q in top], M['glass'], closed=False, cap=(False, False), angle=80)
    fr = [tube('bow', [(x * 1.008, y, z + .004) for x, y, z in arc(at(s))], 0, M['frame'], sq=(w_, .012), up=(0, 1, 0)) for s, w_ in ((2.62, .030), (3.95, .045), (5.2, .04))]
    for sd in (-1, 1): fr.append(tube('sill', [(sd * (np.interp(s, top[:, 0], top[:, 2]) + .006), -s, np.interp(s, top[:, 0], top[:, 1]) - .03) for s in np.linspace(1.75, 5.4, 18)], 0, M['frame'], sq=(.02, .035)))
    crews = pilot(0, 3.17, 2.24, M) + pilot(0, 4.42, 2.44, M) + [box('tub', (0, -2.85, 1.70), (.76, 1.3, .06), M['dark'], bevel=0), box('tub', (0, -4.3, 1.92), (.80, 1.6, .06), M['dark'], bevel=0)]
    G = [cyl('nl', (0, -2.98, 1.0), (0, -2.92, .25), .045, M['steel'], n=12), *wheel(0, 2.92, .24, .14, M['rub'], M['steel']), box('nd', (0, -2.75, .72), (.30, .02, .34), S, (14, 0, 0), .004)]
    for sd in (-1, 1): G += [cyl('leg', (sd * .98, -7.0, 1.2), (sd * 1.22, -7.05, .34), .06, M['steel'], n=12), *wheel(sd * 1.27, 7.05, .32, .18, M['rub'], M['steel']), box('md', (sd * 1.12, -6.85, .82), (.02, .55, .55), S, (0, -sd * 10, 0), .004)]
    for o in G:
        if o.name.startswith(('nd', 'md')): skin_uv(o)
    N = {'body': parts, 'canopy': [glass], 'canopy_frame': fr, 'pilot': crews, 'gear': G}
    for sd, k in ((-1, 'l'), (1, 'r')):
        st = wing('st', [(.26, -9.95, -11.25, 1.74, .045), (1.5, -10.72, -11.55, 1.68, .042), (2.75, -11.42, -11.86, 1.62, .035)], S, sd); skin_uv(st); N['canard_' + k] = ([st], (sd * .26, -10.75, 1.74))
        e = loft('e', [[(sd * x, -s, z + t), (sd * x, -s - c, z), (sd * x, -s, z - t)] for x, s, c, z, t in ((3.0, 8.42, .47, 1.628, .040), (4.7, 8.62, .44, 1.552, .030))], S, smooth=False); f_ = loft('f', [[(sd * x, -s, z + t), (sd * x, -s - c, z), (sd * x, -s, z - t)] for x, s, c, z, t in ((1.14, 8.10, .62, 1.71, .052), (2.92, 8.30, .60, 1.632, .044))], S, smooth=False)
        skin_uv(e); skin_uv(f_); N['elevon_' + k] = ([e], (sd * 3.0, -8.42, 1.628)); N['flap_' + k] = ([f_], (sd * 1.14, -8.10, 1.71))
    ru = fin('ru', [(2.35, -10.42, -10.86, 0, .06), (4.0, -11.0, -11.34, 0, .045)], S); ru.data.transform(Matrix.Scale(1.2, 4, (1, 0, 0))); skin_uv(ru); N['rudder'] = ([ru], (0, -10.42, 2.35))
    finish(f'{OUT}/yak130.glb', (6.75, 1.45), N, [('nozzle_0', (-.47, 10.15, 1.31)), ('nozzle_1', (.47, 10.15, 1.31)), ('tip_l', (-4.88, 8.5, 1.55)), ('tip_r', (4.88, 8.5, 1.55))])
from mathutils import Matrix
if __name__ == '__main__':
    j10c(); import kit; kit._m.clear(); yak130()
