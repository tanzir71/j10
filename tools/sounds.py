"""Makes the loops in public/sounds/ from five recordings. python tools/sounds.py FOLDER_WITH_THE_RECORDINGS (needs ffmpeg and numpy)

All five are CC0 (public domain) on Freesound, checked on 26 December 2026. Save each page's preview as <number>.mp3:
  322178  F16 fighter jet start up, by ikbenraar: a Belgian F-16 idling             https://freesound.org/s/322178/
  162445  Jet Fighter Views, by qubodup: from a US Navy film of an F/A-18F           https://freesound.org/s/162445/
  874299  Rain on a car roof, by gyzhor                                              https://freesound.org/s/874299/
  425273  Landing Gear, by 77Pacer                                                   https://freesound.org/s/425273/
A steady piece is cut into grains and laid down again in a shuffled order, so ten seconds of film give a loop with no seam and no beat."""
import os, subprocess, sys, numpy as np
R, SRC, OUT = 44100, sys.argv[1], os.path.join(os.path.dirname(__file__), '..', 'public', 'sounds')
EDGE = int(.15 * R)          # the loop runs on a little at both ends, because mp3 adds silence there. Play it from .15 s for `long` seconds
def read(n, a, b): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(a), '-t', str(b - a), '-i', os.path.join(SRC, f'{n}.mp3'), '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def band(x, lo, hi):         # cut what is below hearing or above the recording, on a ring so the ends still meet
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / R); return np.fft.irfft(F / (1 + (lo / np.maximum(f, 1e-6)) ** 4) / (1 + (f / hi) ** 6), len(x))
def level(x, w=.8):          # the slow rise and fall of a hand-held recording, taken out
    n = int(w * R) // 2; c = np.cumsum(np.pad(x * x, (n + 1, n), mode='reflect')); e = np.sqrt((c[2 * n:] - c[:-2 * n])[:len(x)] / (2 * n)); return x * (np.sqrt((x * x).mean()) / np.maximum(e, 1e-6))
def grains(x, long, g=1.1, seed=1):
    rng = np.random.default_rng(seed); n, G = int(long * R), int(g * R); hop = n // round(long / (g / 2)); y = np.zeros(n); w = np.sin(np.linspace(0, np.pi, 2 * hop, endpoint=False)); last = -1e9
    for k in range(n // hop):
        while True:
            a = rng.integers(0, len(x) - 2 * hop)
            if abs(a - last - hop) > .3 * R: break
        last = a; np.add.at(y, (k * hop + np.arange(2 * hop)) % n, x[a:a + 2 * hop] * w)
    return y
def write(name, y, rms, kbps, ring=True):
    y = y * (10 ** (rms / 20) / np.sqrt((y * y).mean())); y = np.tanh(y * 1.1) / 1.1
    if ring: y = np.concatenate([y[-EDGE:], y, y[:EDGE * 2]])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', f'{kbps}k', '-map_metadata', '-1', os.path.join(OUT, f'{name}.mp3')], input=y.astype(np.float32).tobytes(), check=True); print(name, round(len(y) / R, 2), 's', os.path.getsize(os.path.join(OUT, f'{name}.mp3')) // 1024, 'KB')
os.makedirs(OUT, exist_ok=True)
write('idle', band(grains(level(read(322178, 26, 54)), 12, 2.0), 60, 11000), -20, 80)
write('dry', band(grains(level(read(162445, 24.15, 30.55)), 12, 1.3, 2), 60, 9000), -18, 80)
write('burner', band(grains(level(read(162445, 46.6, 56.6)), 12, 1.5, 3), 32, 7000), -17, 80)
write('rain', band(grains(level(read(874299, 20, 60)), 10, 1.2, 4), 120, 14000), -22, 80)
g = read(425273, .02, 3.75); n = int(.05 * R); g[:n] *= np.linspace(0, 1, n); g[-n * 3:] *= np.linspace(1, 0, n * 3); write('gear', g, -19, 64, False)
