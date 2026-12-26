"""Paint the skins of the C-130J and the L-410. python props_paint.py OUT_DIR   (needs numpy, opencv-python and pillow, Blender is not used)
Colours, lettering and marking places are read off photos of Bangladesh Air Force 99-5485 and 3014. The tops of the L-410's wings are not in those photos: plain white is a guess."""
import os, sys, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atlas import N, PPM, Y, uv
OUT = sys.argv[1] if len(sys.argv) > 1 else '.'
GREEN, RED = (0, 106, 78), (226, 42, 40)
font = lambda *names: next(p for n in names for p in (f'/usr/share/fonts/truetype/liberation/{n}', f'C:/Windows/Fonts/{n}') if os.path.exists(p))
BOLD, NARROW, PLAIN = font('LiberationSans-Bold.ttf', 'arialbd.ttf'), font('LiberationSansNarrow-Bold.ttf', 'ARIALNB.TTF'), font('LiberationSans-Regular.ttf', 'arial.ttf')

class Skin:
    S = 2                                                              # painted at twice the size, then halved, for clean edges
    def __init__(k, id, base): k.id = id; k.im = Image.new('RGB', (N * k.S, N * k.S), base); k.d = ImageDraw.Draw(k.im, 'RGBA'); k.p = PPM[id] * k.S
    def at(k, band, a, b): x, y = uv(k.id, band, a, b); return x * k.S, y * k.S
    def poly(k, band, pts, c): k.d.polygon([k.at(band, *q) for q in pts], fill=c)
    def both(k, pts, c):
        for b in ('left', 'right'): k.poly(b, pts, c)
    def fill(k, x0, y0, x1, y1, c): k.d.rectangle([v * k.S for v in (x0, y0, x1, y1)], fill=c)
    def seam(k, band, a, b, c=(16, 20, 22, 90), lit=(255, 255, 255, 26), dots=True):
        p, q = k.at(band, *a), k.at(band, *b); k.d.line([p, q], fill=c, width=2); L = max(1, ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2) ** .5); nx, ny = -(q[1] - p[1]) / L, (q[0] - p[0]) / L
        k.d.line([(p[0] + 2 * nx, p[1] + 2 * ny), (q[0] + 2 * nx, q[1] + 2 * ny)], fill=lit, width=2)
        if dots:
            for i in range(1, int(L / 14)): t = i * 14 / L; X, Y_ = p[0] + (q[0] - p[0]) * t - 6 * nx, p[1] + (q[1] - p[1]) * t - 6 * ny; k.d.ellipse([X - 1, Y_ - 1, X + 1, Y_ + 1], fill=(c[0], c[1], c[2], 70))
    def hatch(k, band, s, z, w, h, c=(16, 20, 22, 110), r=.04): x, y = k.at(band, s, z); a, b = w * k.p / 2, h * k.p / 2; k.d.rounded_rectangle([x - a, y - b, x + a, y + b], r * k.p, outline=c, width=2)
    def text(k, band, t, s, z, h, w, c, f=BOLD, edge=None):
        F = ImageFont.truetype(f, 240); l, tp, r, b = F.getbbox(t); g = 14 if edge else 4; im = Image.new('L', (r - l + 2 * g, b - tp + 2 * g)); ImageDraw.Draw(im).text((g - l, g - tp), t, font=F, fill=255); q = (max(1, round(w * k.p)), max(1, round(h * k.p))); x, y = k.at(band, s, z); o = (round(x - q[0] / 2), round(y - q[1] / 2))
        if edge: fat = im.filter(__import__('PIL.ImageFilter', fromlist=['x']).MaxFilter(21)); k.im.paste(edge, o, fat.resize(q, Image.LANCZOS))
        k.im.paste(c, o, im.resize(q, Image.LANCZOS))
    def disc(k, x, y, r, c): k.d.ellipse([x - r, y - r, x + r, y + r], fill=c)
    def roundel(k, s, z, dia, rim=None, inner=.52):
        for b in ('left', 'right'):
            x, y = k.at(b, s, z); r = dia * k.p / 2
            if rim: k.disc(x, y, r, rim); r *= .965
            k.disc(x, y, r, GREEN); k.disc(x, y, dia * k.p / 2 * inner, RED)
    def flag(k, s, z, w, h, rim=None):                                 # the disc sits left of the middle as seen, on both sides, as in the photos
        for b in ('left', 'right'):
            x, y = k.at(b, s, z); a, c = w * k.p / 2, h * k.p / 2
            if rim: q = .02 * k.p; k.d.rectangle([x - a - q, y - c - q, x + a + q, y + c + q], fill=rim)
            k.d.rectangle([x - a, y - c, x + a, y + c], fill=GREEN); k.disc(x - .05 * 2 * a, y, h * k.p / 3, RED)
    def save(k, grime, streak, seed=3):
        rng = np.random.default_rng(seed); im = np.asarray(k.im.resize((N, N), Image.LANCZOS), np.float32); n1 = cv2.resize(rng.normal(0, 1, (36, 36)).astype(np.float32), (N, N), interpolation=cv2.INTER_CUBIC); n2 = cv2.resize(rng.normal(0, 1, (N, 40)).astype(np.float32), (N, N), interpolation=cv2.INTER_LINEAR); n3 = cv2.resize(rng.normal(0, 1, (300, 300)).astype(np.float32), (N, N), interpolation=cv2.INTER_CUBIC)
        im = im * (1 + grime * n1 + streak * n2 + grime * .5 * n3)[..., None]; Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(f'{OUT}/{k.id}.png'); print(k.id, 'painted')

def spread(pts, m=10):
    """a smooth line through the points"""
    P = np.array(pts, float); out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for t in np.linspace(0, 1, m, endpoint=False): out.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return out + [tuple(P[-1])]

def c130j():
    OLIVE, DEEP, INK = (80, 82, 63), (58, 60, 48), (33, 36, 34); k = Skin('c130j', OLIVE)
    k.both([(0, 0), (1.35, 0), (1.42, 4), (0, 4)], (62, 63, 53))                                                  # radome
    k.both([(23.35, 5.0), (24.45, 6.45), (25.05, 6.35), (24.75, 5.0)], (24, 26, 28))                              # black panel at the foot of the fin
    for s in (1.42, 3.05, 4.6, 6.2, 7.75, 9.1, 10.5, 12.1, 13.7, 15.3, 16.9, 18.5, 20.1, 21.7, 23.3): [k.seam(b, (s, .5), (s, 4.6)) for b in ('left', 'right')]
    for z, a, b in ((1.25, 1.5, 17), (2.05, 1.5, 24), (3.0, 1.5, 24.5), (3.95, 3.1, 26), (5.0, 20, 29)): [k.seam(q, (a, z), (b, z)) for q in ('left', 'right')]
    for z in (6.0, 7.3, 8.6, 9.9): [k.seam(b, (22.6 + (z - 4.6) * .55, z), (29.2 - (z - 4.6) * .17, z)) for b in ('left', 'right')]
    for b in ('left', 'right'): k.seam(b, (28.05, 4.6), (28.05, 11.6), (10, 12, 12, 190)); k.hatch(b, 17.55, 1.9, .95, 1.85, (14, 16, 16, 170)); k.hatch(b, 7.35, 2.05, .62, 1.2, (110, 112, 90, 130)); k.hatch(b, 20.4, 3.9, .5, .4); k.hatch(b, 6.0, 1.7, .5, .35); k.hatch(b, 5.0, 2.7, .7, .3)
    k.hatch('left', 2.2, 1.95, .75, 1.75, (14, 16, 16, 190)); k.hatch('left', 2.2, 2.35, .28, .28)
    for b in ('left', 'right'):                                                                                    # propeller line, red, with its short white bar
        k.poly(b, [(8.83, .7), (8.90, .7), (8.90, 2.8), (8.83, 2.8)], (150, 34, 28)); k.poly(b, [(8.4, 2.48), (9.35, 2.48), (9.35, 2.54), (8.4, 2.54)], (196, 198, 190))
        k.text(b, 'BANGLADESH AIR FORCE', 7.0, 3.62, .42, 7.5, INK); k.text(b, '99-5485', 26.55, 6.86, .30, 1.62, INK, PLAIN); k.text(b, 'S3-AGJ', 22.7, 4.80, .22, 1.15, INK, PLAIN); k.text(b, '5485', 1.95, 1.72, .24, .62, INK)
    k.roundel(19.85, 2.74, 1.70, (206, 208, 200)); k.flag(26.55, 7.65, 1.30, .78, (206, 208, 200))
    # wings: spars, ribs, flaps, walkway
    for a, b in (((0, .8), (20, 1.3)), ((0, 3.55), (20, 2.45)), ((0, 2.2), (20, 1.9))): k.seam('wing', a, b)
    for x in np.arange(1.2, 20, 1.18): k.seam('wing', (x, .3), (x, 4.75))
    k.seam('wing', (2.2, 3.62), (13.2, 3.15), (10, 12, 12, 190)); k.seam('wing', (13.3, 3.1), (19.6, 2.62), (10, 12, 12, 190))
    for x in (4.95, 10.16): k.poly('wing', [(x - .32, 1.2), (x + .32, 1.2), (x + .46, 5), (x - .46, 5)], (40, 41, 36, 90))     # soot behind the engines
    for s in np.arange(1.5, 29, 1.5): [k.seam(q, (s, 0), (s, 1.9)) for q in ('top', 'belly')]
    k.seam('top', (3, .75), (24, .75)); k.seam('belly', (3, .9), (22, .9)); k.seam('belly', (17.8, 0), (17.8, 1.9), (10, 12, 12, 190))
    k.fill(1290, 1482, 1700, 1690, (76, 78, 60)); [k.seam('nac', (a, 0), (a, 2.2)) for a in (.9, 1.9, 3.1, 4.4)]; k.seam('nac', (0, 1.15), (6, 1.15)); k.poly('nac', [(3.4, 1.0), (4.6, .9), (6.4, .5), (6.4, 1.5), (4.6, 1.35)], (38, 38, 34, 130))
    for b in (.2, .42, .64, .86): k.seam('tail', (0, b), (1, b))
    k.seam('tail', (.68, 0), (.66, 1), (10, 12, 12, 190)); k.seam('tail', (.2, 0), (.2, 1)); k.save(.020, .014)

def l410():
    WHITE, NAVY, RD, INK = (232, 232, 226), (36, 60, 122), (214, 32, 34), (24, 25, 28); k = Skin('l410', WHITE)
    up = spread([(10.95, 3.22), (10.25, 2.93), (9.13, 2.33), (8.6, 2.10), (7.68, 1.90), (6.7, 1.64), (5.5, 1.38), (4.2, 1.05), (3.15, .86), (1.25, .70)])
    k.both(up + [(1.25, 0), (7.42, 0), (7.42, .62), (7.55, .92), (8.0, 1.57), (10.77, 1.76), (13.15, 2.0), (14.5, 2.05), (14.5, 4.0), (12.0, 4.0)], NAVY)      # the blue: under the nose, back past the wheels, up over the tail
    lo = spread([(.78, .77), (3.0, 1.15), (4.0, 1.36), (5.1, 1.66), (5.8, 1.94), (6.5, 2.19)]); hi = spread([(6.0, 2.19), (5.33, 2.22), (4.2, 2.20), (3.68, 1.82), (3.0, 1.47), (1.57, .95), (.78, .77)]); k.both(lo + hi, RD)
    k.both(spread([(6.4, 2.13), (5.75, 2.10), (5.25, 1.99)]) + spread([(5.2, 2.06), (5.6, 2.15), (6.3, 2.17)]), WHITE)                                      # the white sliver that splits the red at its end
    k.both([(10.5, 2.9), (14.6, 2.9), (14.6, 6), (10.5, 6)], NAVY); k.both([(11.0, 2.9), (10.2, 2.9), (10.9, 3.3)], NAVY)                                 # fin
    band = spread([(11.0, 4.36), (12.1, 4.36), (13.1, 4.42), (13.8, 4.62), (14.6, 5.02)]); k.both(band + [(14.6, 6), (11, 6)], WHITE); k.both([(s, z + .13) for s, z in band] + [(14.6, 6), (11, 6)], RD)
    k.both([(0, 0), (.50, 0), (.50, 2.4), (0, 2.4)], (112, 116, 124))                                              # radome
    G = (92, 96, 100, 95)
    for b in ('left', 'right'):
        for s in (.5, 1.35, 2.05, 3.05, 4.05, 5.15, 6.2, 7.25, 8.75, 9.8, 10.9, 12.0): k.seam(b, (s, .6), (s, 2.8), G, (255, 255, 255, 30))
        k.seam(b, (3.1, 2.12), (9.0, 2.12), G); k.seam(b, (.5, 1.35), (3.0, 1.35), G); k.seam(b, (7.4, 1.25), (12.6, 1.5), G)
        k.seam(b, (12.20, 2.1), (13.85, 5.62), (12, 16, 30, 190)); k.poly(b, [(3.36, .95), (3.62, .95), (3.62, 2.16), (3.36, 2.16)], (22, 23, 26))         # rudder gap, the black strip beside the propellers
        for z in (4.0, 5.2): k.seam(b, (11.7 + (z - 4) * .75, z), (14.2, z), (12, 16, 30, 110))
        k.text(b, 'BANGLADESH AIR FORCE', 5.72, 1.33, .20, 3.16, INK, BOLD, (236, 236, 232)); k.text(b, '3014', .82, 1.13, .17, .46, INK); k.text(b, '3014', 13.02, 4.62, .13, .30, (240, 240, 238)); k.text(b, 'S3-AVB', 10.62, 2.76, .11, .46, (240, 240, 238), NARROW)
        k.hatch(b, 1.25, .95, .18, .15, (90, 92, 94, 160), .01); k.hatch(b, 9.0, 1.15, .5, .4, G)
    k.hatch('right', 3.30, 1.45, .66, 1.36, (70, 74, 78, 190)); k.hatch('left', 8.75, 1.52, .84, 1.5, (70, 74, 78, 200)); k.hatch('left', 3.30, 1.45, .66, 1.36, (70, 74, 78, 120))
    k.roundel(10.2, 1.63, .57); k.flag(13.02, 4.86, .48, .30)
    x0, y0 = k.at('top', 10.55, 0); x1, y1 = k.at('top', 14.5, 1.0); k.d.rectangle([x0, y0, x1, y1], fill=NAVY); k.poly('top', [(10.0, 1.0), (10.55, 0), (10.6, 1.0)], NAVY); k.poly('top', [(0, 0), (.5, 0), (.5, 1), (0, 1)], (112, 116, 124)); k.poly('top', [(.5, 0), (2.0, 0), (1.9, .32), (.5, .22)], (58, 62, 70))          # grey anti-glare patch ahead of the windscreen
    k.poly('belly', [(0, 0), (.5, 0), (.5, 1), (0, 1)], (112, 116, 124)); k.poly('belly', [(1.2, 0), (7.42, 0), (7.42, 1), (1.2, 1)], NAVY)
    for s in np.arange(1.35, 14, 1.05): [k.seam(q, (s, 0), (s, .95), G) for q in ('top', 'belly')]
    k.poly('wing', [(0, -.05), (10, -.05), (10, .10), (0, .10)], (30, 31, 33))                                       # rubber on the front edge
    for a, b in (((0, .55), (10, .55)), ((0, 1.1), (10, 1.05)), ((0, 1.62), (9.6, 1.62))): k.seam('wing', a, b, G)
    for x in np.arange(.9, 9.7, .86): k.seam('wing', (x, .12), (x, 2.5), G)
    k.seam('wing', (1.05, 1.85), (5.9, 1.85), (40, 44, 48, 200)); k.seam('wing', (6.0, 1.85), (9.5, 1.85), (40, 44, 48, 200)); k.poly('wing', [(2.15, .5), (2.7, .5), (2.75, 2.6), (2.1, 2.6)], (120, 118, 112, 60))
    k.fill(1284, 1478, 1700, 1690, WHITE); k.poly('nac', [(.62, -.1), (1.12, .55), (1.5, .75), (2.1, 1.6), (3.4, 1.6), (3.4, -.1)], NAVY); k.poly('nac', [(1.05, .82), (2.3, .72), (2.3, .80), (1.05, .90)], RD); [k.seam('nac', (a, 0), (a, 1.5), G) for a in (.55, 1.4, 2.2)]
    k.fill(1284, 1692, 1720, 1802, WHITE); k.poly('tank', [(1.05, .8), (1.72, -.05), (2.02, -.05), (1.42, .8)], RD); k.poly('tank', [(1.42, .8), (2.02, -.05), (2.9, -.05), (2.9, .30), (2.3, .5), (2.0, .8)], NAVY); k.seam('tank', (.75, 0), (.75, .8), G)
    k.fill(1722, 1478, 2048, 1802, NAVY); k.poly('tail', [(0, .93), (1, .93), (1, 1.02), (0, 1.02)], RD); k.poly('tail', [(0, 0), (.06, 0), (.06, .93), (0, .93)], (30, 31, 33)); k.seam('tail', (.62, 0), (.60, 1), (10, 14, 26, 200)); [k.seam('tail', (0, b), (1, b), (12, 16, 30, 110)) for b in (.25, .5, .75)]
    k.save(.014, .010)
c130j(); l410()
