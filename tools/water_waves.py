"""Bakes the sea once from a real wind-wave spectrum (JONSWAP, true speed for each size), after the game-realism recipe. python3 tools/water_waves.py public/sky
Two looping sheets of 32 frames, 8 x 4: far (tile 420 m, waves 7 to 95 m) and near (tile 40 m, waves 0.5 to 14 m). Each picture is grey, three panels stacked: slope east, slope north, slope squared.
Slope squared is what lets far water turn into a soft sheen: average it, take away the square of the average slope, and the rest is waviness too small to see."""
import sys, json, numpy as np, cv2
OUT = sys.argv[1]; N, F, g = 256, 32, 9.81; rng = np.random.default_rng(7)
def bake(name, L, T, wind, lo, hi, spread, rms):
    k = 2 * np.pi * np.fft.fftfreq(N, L / N); KX, KY = np.meshgrid(k, k); K = np.hypot(KX, KY); K[0, 0] = 1e-6; w = np.sqrt(g * K + 7.4e-5 * K**3)
    wp = 22 * (g * g / (wind * 9000)) ** (1 / 3); S = np.exp(-1.25 * (wp / w) ** 4) / w**5 * 3.3 ** np.exp(-(w - wp) ** 2 / (2 * (.08 * wp) ** 2)); lam = 2 * np.pi / K
    S *= 1 / (1 + np.exp(-(lam - lo) / (lo * .15))) / (1 + np.exp((lam - hi) / (hi * .12))); D = np.maximum(np.cos(np.arctan2(KY, KX) / 2), 0) ** (2 * spread) + .06; E = S * D * .5 * np.sqrt(g / K) / K; E[0, 0] = 0
    w = np.round(w * T / (2 * np.pi)) * 2 * np.pi / T; h0 = (rng.normal(size=(N, N)) + 1j * rng.normal(size=(N, N))) * np.sqrt(E / 2); m = np.conj(np.roll(h0[::-1, ::-1], (1, 1), (0, 1))); fr = []
    for f in range(F):
        t = f * T / F; H = h0 * np.exp(-1j * w * t) + m * np.exp(1j * w * t); fr.append((np.fft.ifft2(1j * KX * H).real, np.fft.ifft2(1j * KY * H).real))
    a = np.array(fr); a *= rms / np.sqrt((a**2).sum(1).mean()); sm = float(np.percentile(np.abs(a), 99.95)); q = [a[:, 0] / sm * .5 + .5, a[:, 1] / sm * .5 + .5, (a**2).sum(1) / sm**2]
    sheet = np.vstack([np.vstack([np.hstack(list(p[r * 8:r * 8 + 8])) for r in range(4)]) for p in q]); cv2.imwrite(f'{OUT}/{name}.webp', (np.clip(sheet, 0, 1) * 255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88]); return dict(size=L, seconds=T, smax=round(sm, 4), rms=rms)
info = dict(far=bake('sea_far', 420., 24., 9., 7., 95., 4, .10), near=bake('sea_near', 40., 8., 6., .5, 14., 2, .16)); json.dump(info, open(f'{OUT}/sea.json', 'w')); print(info)
