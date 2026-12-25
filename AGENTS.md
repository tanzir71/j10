# Shongkhochil: rules for Codex

A third-person jet flying game over the real Earth. It runs today. Improve it, never restart it. Read `handover/02-milestones.md` first, then `handover/01-how-it-works.md`.

## Must hold at all times

- **You see the aircraft.** The camera sits behind the jet. No cockpit view.
- **Flying only.** No weapons, targets, radar or combat.
- **Runs fully in the browser.** Static files, no server, login, key or paid service. Works from GitHub Pages in a subfolder.
- **Always playable.** Every push to `main` can be opened and flown. Hide a half-built screen until it works.
- **Build first, test last.** No tests before the last milestone. Before a push, only confirm that the build finishes and the page flies without errors in the console.
- **Keep going.** Do not stop to ask. Take the simplest reading, write it in `handover/STATUS.md`, carry on.
- **Watermark.** The `tanziro.com` link (`.mark`) stays bottom right on every screen.
- **Credits.** The Credits screen carries words the map licences require. Keep it on the start and pause screens. Add a line for every new source.

## Stack

- Vite, plain JavaScript modules, no UI framework. Versions are pinned. **three stays at 0.187.0**: `postprocessing` does not support 0.188, and 0.188 stops the sky light from working.
- `WebGLRenderer` with GLSL. Not WebGPU: the clouds do not run there yet.
- `.npmrc` holds `legacy-peer-deps=true`. Leave it.

## Publishing

- `npm run build` writes `/docs`. GitHub Pages serves `main` + `/docs`. Never use GitHub Actions.
- Keep `docs/.nojekyll`. File names in `public/` are lower case, no spaces.

## The look

- **Two looks only:** warm light at about four in the afternoon, or real rain. No grey days, no sunset, no night.
- Warm land, cool water. Compare every new picture with `handover/screens/`.
- One wind drives the sea, rain, clouds, sound and the jet. `gust()` in `src/weather.js` and `gustAt()` in `src/world.js` are the same formula. Change both together.
- Nothing boxy. No two neighbouring houses share height, width, roof and colour.
- The jet stays sharp. The world blurs with speed and distance. Motion blur, depth, drops and grain each keep their switch.
- Interface: B612 and B612 Mono, flat dark panels, one light button for the main action, green only for the chosen item and runways. No italics, gradients or glow. Keep it small with room around it.

## Real things

- The flag's red disc sits a little toward the pole. **Do not mirror the fin flag**: copy what `tools/blender/livery.py` draws.
- Say what is invented. The J-10C paint is a guess and the start screen says so.

## Traps

- The world is in real Earth-centred metres. Subtract the camera in JavaScript before anything reaches a shader, or it shakes.
- Depth is logarithmic. `polygonOffset` does nothing: use the `nearer` trick in `src/world.js`.
- Open-sea height tiles return 404. The code answers with a flat tile. Those 404 lines in the console are normal.
- Only the **2016** EOX pictures are free to use. Later years are not.
- Effect passes ignore `renderer.toneMappingExposure`. Exposure lives in `src/film.js`.
- FXAA must run after tone mapping, in its own pass.
- The jet is drawn after the world blur with a cleared depth buffer. Anything drawn with it always covers the ground.
- One NaN in the jet's state blanks the screen. `begin()` takes one tiny step first for this reason.
- Runways need the terrain under them flattened. New runways go in `RUNWAYS` and get this for free.

## Keep this file current

Write `handover/STATUS.md` after every milestone: done, changed from the plan, next. Read it first after a break.
