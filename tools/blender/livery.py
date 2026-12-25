"""Paint one 2048 x 2048 skin per jet: left side, right side, top view (one half, mirrored). Colours and marking sizes come from photos of BAF Yak-130s.
The J-10C version is invented: none has been delivered to Bangladesh yet."""
import numpy as np, cv2, sys
from PIL import Image, ImageDraw, ImageFont
N = 2048; PPM = 112; H_SIDE = 672; Y0 = {'left': 0, 'right': 680, 'top': 1360}      # pixels per metre, band tops
LIGHT, DARK, TIP, INK = (131, 143, 147), (74, 95, 109), (100, 113, 125), (28, 31, 34)
GREEN, RED = (0, 106, 78), (226, 52, 62)
FONT = next(p for p in ['/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'] if __import__('os').path.exists(p))

def px(s, z, band):
    """station (m from the nose) and height (or half span) to pixels. The left side is seen with the nose at the left, the right side with the nose at the right."""
    x = 40 + s * PPM if band != 'right' else N - 40 - s * PPM
    return x, (Y0[band] + H_SIDE - 6 - z * PPM) if band != 'top' else Y0['top'] + 8 + z * PPM
def uv(s, z, band):
    x, y = px(s, z, band); return x / N, 1 - y / N

def soft(mask, r): return cv2.GaussianBlur(mask, (0, 0), r)
def paint(jet, out):
    rng = np.random.default_rng(7); img = np.zeros((N, N, 3), np.float32) + np.float32(LIGHT); g = np.zeros((N, N), np.float32)
    def poly(points, band):
        cv2.fillPoly(g, [np.int32([px(s, z, band) for s, z in points])], 1.)
    for pts in jet['dark_top']: poly(pts, 'top')
    for pts in jet['dark_side']: poly(pts, 'left'); poly(pts, 'right')
    g = soft(g, 9)[..., None]; img = img * (1 - g) + np.float32(DARK) * g
    # belly shade, broad stains, fine streaks running aft
    n1 = cv2.resize(rng.normal(0, 1, (32, 32)).astype(np.float32), (N, N), interpolation=cv2.INTER_CUBIC); n2 = cv2.resize(rng.normal(0, 1, (N, 48)).astype(np.float32), (N, N), interpolation=cv2.INTER_LINEAR)
    img *= (1 + .018 * n1 + .012 * n2)[..., None]
    pil = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(pil, 'RGBA'); ln = (24, 32, 38, 105)
    def seam(a, b):                                                                        # dark gap, a lit edge beside it, a row of fasteners
        d.line([a, b], fill=ln, width=2); (x0, y0), (x1, y1) = a, b; L = max(1, ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** .5); nx, ny = -(y1 - y0) / L, (x1 - x0) / L
        d.line([(x0 + 2 * nx, y0 + 2 * ny), (x1 + 2 * nx, y1 + 2 * ny)], fill=(214, 222, 224, 60), width=1)
        for i in range(1, int(L / 9)): q = i * 9 / L; X, Y = x0 + (x1 - x0) * q - 5 * nx, y0 + (y1 - y0) * q - 5 * ny; d.point([(X, Y), (X + 1, Y)], fill=(30, 38, 44, 110))
    for band in ('left', 'right'):
        for s, a, b in jet['panels_side']: seam(px(s, a, band), px(s, b, band))
        for z, a, b in jet['rows_side']: seam(px(a, z, band), px(b, z, band))
        for s, z, w, h in jet['hatches']: x, y = px(s, z, band); d.rectangle([x - w * PPM / 2, y - h * PPM / 2, x + w * PPM / 2, y + h * PPM / 2], outline=ln, width=2)
    for a, b in jet['lines_top']: seam(px(*a, 'top'), px(*b, 'top'))
    for a, b, w in jet['tips']:                                                            # darker radome and fin tip, (polygon side, None, _)
        for band in ('left', 'right'): d.polygon([px(s, z, band) for s, z in a], fill=(*TIP, 255))
        if b: d.polygon([px(s, z, 'top') for s, z in b], fill=(*TIP, 255))
    def text(t, s, z, h, width, band):
        f = ImageFont.truetype(FONT, 200); l, tp, r, b = f.getbbox(t); im = Image.new('L', (r - l + 8, b - tp + 8)); ImageDraw.Draw(im).text((4 - l, 4 - tp), t, font=f, fill=255)
        im = im.resize((max(1, round(width * PPM)), max(1, round(h * PPM))), Image.LANCZOS); x, y = px(s, z, band); pil.paste(INK, (round(x - im.width / 2), round(y - im.height / 2)), im)
    def disc(s, z, dia, band, c):
        big = Image.new('L', (400, 400)); ImageDraw.Draw(big).ellipse([2, 2, 398, 398], fill=255); q = round(dia * PPM); big = big.resize((q, q), Image.LANCZOS); x, y = px(s, z, band) if band != 'xy' else (s, z); pil.paste(c, (round(x - q / 2), round(y - q / 2)), big)
    if 'wing' in jet['marks']: s, z, q = jet['marks']['wing']; disc(s, z, q, 'top', GREEN); disc(s, z, q * .5, 'top', RED)
    for band in ('left', 'right'):
        m = jet['marks']; s, z = m['flag']; w, h = .56, .336; x, y = px(s, z, band)         # flag: disc sits left of centre as seen, on both sides
        d.rectangle([x - w * PPM / 2, y - h * PPM / 2, x + w * PPM / 2, y + h * PPM / 2], fill=(*GREEN, 255)); disc(x - .05 * w * PPM, y, .224, 'xy', RED)
        text(m['serial'], *m['serial_at'], .15, .52, band); text('BANGLADESH AIR FORCE', *m['title_at'], .115, 1.42, band); text(m['serial'][-3:], *m['nose_at'], .24, .37, band)
        s, z = m['roundel']; disc(s, z, .42, band, GREEN); disc(s, z, .21, band, RED)
    pil.save(out)
