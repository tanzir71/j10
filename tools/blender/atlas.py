"""Where each part of a propeller plane sits on its one 2048 x 2048 skin. Used by the painter (props_paint.py) and the modeller (props.py), so both agree."""
N = 2048
PPM = {'c130j': 62., 'l410': 125.}                                    # pixels per metre
Y = dict(left=0, right=738, wing=1476, top=1804, belly=1927)          # band tops
def uv(id, band, a, b):
    """side bands: a = metres from the nose, b = height. wing: a = metres from the middle, b = metres behind the front edge line. top, belly: a = station, b = metres from the middle.
    nac, tank: a = metres behind the front end, b = metres down from the top. tail: a = share of the chord, b = share of the half span."""
    p = PPM[id]
    if band == 'left': return 10 + a * p, Y['left'] + 732 - b * p
    if band == 'right': return N - 10 - a * p, Y['right'] + 732 - b * p
    if band == 'wing': return 6 + a * p, Y['wing'] + 4 + b * p
    if band in ('top', 'belly'): return 10 + a * p, Y[band] + 2 + abs(b) * p
    if band == 'nac': return 1290 + a * p, 1482 + b * p
    if band == 'tank': return 1290 + a * p, 1700 + b * p
    if band == 'tail': return 1730 + a * 290, 1482 + b * 308
    raise KeyError(band)
