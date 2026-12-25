# How it works

Where the code and this page disagree, the code wins.

## Files

| File | Does |
|---|---|
| `src/main.js` | Loop, actions, starting a flight, take-off, landing and crash rules |
| `src/jet.js` | Flight model and both jets' numbers (`JETS`) |
| `src/view.js` | The jet model, its light and the chase camera |
| `src/effects.js` | Vapour, trails, burner, lamps, shadow, sea wash, rain near the jet |
| `src/world.js` | Terrain, pictures, sea, haze, clouds, runways |
| `src/film.js` | Blur, glow, exposure, grade, lens |
| `src/weather.js` | Wind, gusts, bumps, sun position |
| `src/places.js` | Starts, sights and runways: plain data |
| `src/hud.js`, `src/map.js`, `src/ui.js`, `src/ui.css` | Everything flat on the screen |
| `src/input.js`, `src/sound.js` | Keyboard, mouse, gamepad, synthesised sound |
| `src/shots.js` | Fixed moments: open `?shot=low` to see one |

## Camera

| | |
|---|---|
| Distance behind | 18.5 m for the J-10C, 14 m for the Yak-130. Close is ×0.72, far ×1.7 |
| Field of view | 52°, up to 6° wider with speed and 3° with the burner |
| Follow | Turns after the jet at 3.2 per second, and takes 38% of its bank |
| Drops back | Up to 2.6 m under hard acceleration |

This delay is what gives the jet weight. Do not lock the camera to it.

## Flight

Lift, drag, thrust, weight and wheel loads are computed as real forces at 120 Hz. The pilot commands g and roll rate, and the flight computer holds the limits, as in the real jets. Stick released holds the path. `npm run check` prints this:

| | J-10C | Published | Yak-130 | Published |
|---|---|---|---|---|
| Top speed, low | Mach 1.11 | 1.2 | 1,058 km/h | 1,060 |
| Top speed, high | Mach 1.84 | 1.8 | Mach 0.91 | 0.93 |
| Ceiling | 17,300 m | 17,000 | 13,400 m | 12,500 |
| Climb | 275 m/s | 300 | **99 m/s** | 65 |
| Take-off run | 257 m | 350 | **294 m** | 550 |
| Landing run | 562 m | 400 to 650 | 729 m | 750 |

The two in bold miss. The published climb and turn figures do not fit one engine, so the fit favours the turn. Never call the model exact: it is fitted to published performance.

Landing words come from the sink rate: under 1.2 m/s "Greased it", under 2.4 "Good landing", under 3.8 "Firm landing", then "Hard landing".

## World

- Heights and pictures stream from Mapterhorn at true scale, about 18 m per height point and 9 m per picture pixel over Bangladesh. If it fails, heights come from the AWS terrain tiles and pictures from EOX 2016, tile by tile.
- Over Bangladesh the EOX 2016 picture is blended in, because Mapterhorn has brown patches near Dhaka.
- The sea is a shader wherever the height is zero. Its waves are baked from a real wind spectrum by `npm run waves`: two looping sheets, used at 420 m, 1,290 m, 40 m and 13 m.
- Clouds, sky and sun come from the takram libraries. Rain exists only under the cloud, so you can climb out of it into the sun.

**A new place is one line** in `STARTS`: position, height, speed, heading, haze, wind. A new sight is one line in `SIGHTS`. A new runway is one line in `RUNWAYS`.

## Look

| | Late afternoon | Rain |
|---|---|---|
| Sun | 25° up, 58° to one side of the way you start, always on the western side | Hidden |
| Exposure | 13 | 23 |
| Wind | 4 to 9 m/s, per place | 10 m/s from the south |
| Cloud cover | 26% | 74% |

Blur is a full 1/60 s shutter, 5.5 px far and 11 px near at 1080 lines. Vignette 0.20, grain 0.022, sharpening 0.30.

## Screens

Figma has every screen as editable layers: https://www.figma.com/design/8cWaGfampKj5DObj7Bak7d. The same screens as pictures are in `handover/screens/`. The live interface in `src/ui.js`, `src/ui.css` and `src/hud.js` is the source for sizes and colours.

`node tools/figma-export.mjs out.html handover/screens start,map` makes both again after a change: pictures, and one HTML file that Figma can import as layers.

Pictures in `handover/screens/`: `start`, `north`, `everest`, `takeoff`, `turn`, `islands`, `low`, `coast`, `final`, `landing`, `rain`, `above`, `map`, `pause`, `controls`, `credits`, `crash`, `loading`. Each opens live at `?shot=` and its name.

## Models

`npm run models` rebuilds both jets with Blender's Python (`pip install bpy==5.3.1`). J-10C 17,752 triangles, Yak-130 14,454. Moving parts are named: `elevon_l`, `canard_r`, `flap_l`, `rudder`, `gear`, `nozzle_0`. Nose points to −Z, origin at the centre of gravity, metres.
