# How it works

Where the code and this page disagree, the code wins.

## Files

| File | Does |
|---|---|
| `src/main.js` | Loop, actions, starting a flight, take-off, landing and crash rules |
| `src/jet.js` | Flight model and the four planes' numbers (`JETS`) |
| `src/planes.js` | What else the game knows about each plane: name, camera distance, wingman, how much its handling is exaggerated |
| `src/props.js` | Turning propellers and the disc they blur into |
| `src/view.js` | The jet model, its light and the chase camera |
| `src/effects.js` | Vapour, trails, burner, lamps, shadow, sea wash, rain near the jet |
| `src/world.js` | Terrain, pictures, sea, haze, clouds, runways |
| `src/gbuffer.js` | Draws the world once into colour and direction. Everything in the world scene must use `facing`, `painted` or `solid` from here |
| `src/ground.worker.js`, `src/crew.js` | Downloads and decodes pictures and heights off the main thread, and plants each tile |
| `src/net.js` | Knows whether the network is there, and tries again when it comes back |
| `src/water.js` | Finds rivers and lakes in the heights and the picture |
| `src/plant.js` | Decides what stands where. Plain numbers, no three.js, runs in the worker |
| `src/models.js`, `src/airfield.js` | Shapes of trees, houses, boats and towers, and everything beside a runway |
| `src/planting.js` | Draws all of it, with sway, shadows and three levels of detail |
| `src/life.js` | Boats with wakes, launches on the Meghna, egrets and kites |
| `src/company.js` | The wingman, and airliners with their contrails |
| `src/touch.js` | Two thumbs: the stick, the throttle and the brake button, and the test for a phone |
| `src/routes.js` | The seven routes, as plain data, and the class that follows one |
| `src/spots.js` | Landings on a mark: the five of them as plain data, and how the points are counted |
| `src/tasks.js` | Small things to try and hidden places: plain data, each with its own test, and the class that watches them |
| `src/lead.js` | The flight on the leader's wing: its path, your place beside it, and the help you get close in |
| `src/logbook.js`, `src/replay.js` | What you have flown, in local storage, and the last 30 seconds of it |
| `src/noise.js` | One small 3D noise picture shared by the ground and the planting |
| `src/sky.worker.js`, `src/warm.js` | Unpacks the sky and the waves, compiles shaders in the background |
| `src/sources.js` | Where the ground comes from. Plain data, shared with the workers |
| `src/film.js` | Blur, glow, exposure, grade, lens |
| `src/weather.js` | Wind, gusts, bumps, sun position |
| `src/places.js` | Starts, sights and runways: plain data |
| `src/hud.js`, `src/map.js`, `src/ui.js`, `src/ui.css` | Everything flat on the screen |
| `src/input.js` | Keyboard, mouse, gamepad |
| `src/sound.js` | Everything you hear. `tools/sounds.py` makes the loops in `public/sounds/` |
| `src/shots.js` | Fixed moments: open `?shot=low` to see one |

## Camera

| | |
|---|---|
| Distance behind | 18.5 m for the J-10C, 14 m for the Yak-130. Close is ×0.72, far ×1.7 |
| Field of view | 52°, up to 6° wider with speed and 3° with the burner |
| Follow | Turns after the jet at 4.5 per second, and takes half of its bank |
| Life | Three slow turns of 0.35, 0.15 and 0.04 degrees, and up to 25 cm of drift. The Camera sway slider scales it, zero is off. It starts at zero when the system asks for less motion |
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

- Heights and pictures stream from Mapterhorn at true scale, about 18 m per height point and 9 m per picture pixel over Bangladesh. If it fails, heights come from the AWS terrain tiles and pictures from EOX 2016, tile by tile. A download that sends nothing for 15 seconds is dropped and asked again.
- Everything the workers do waits in one line (`src/crew.js`), 16 jobs at a time, coarse tiles first. A job whose download has been quiet for 5 seconds no longer counts. A tile gives way only when all four of its children have arrived, so one late coarse tile would keep a whole country blurred.
- Over Bangladesh the EOX 2016 picture is blended in, because Mapterhorn has brown patches near Dhaka.
- The sea is a shader wherever the height is zero. Its waves are baked from a real wind spectrum by `npm run waves`: two looping sheets, used at 420 m, 1,290 m, 40 m and 13 m.
- Rivers and lakes are found from dead flat ground in the heights and from the picture, and drawn as fresh water.
- The picture's fourth channel says what the ground is: 255 land, 242 mown airfield grass, 128 water. It is always read from the sharp picture, never a smaller copy.
- Clouds, sky and sun come from the takram libraries. Rain exists only under the cloud, so you can climb out of it into the sun.

## Things that stand on the ground

- They grow from zoom 13 tiles below about 2,300 m, in full from 1,500 m down, and rise out of the ground between 6 and 4 km away. The tile's address is the seed, so a village is the same every time.
- Green in the picture becomes trees, grey near a town in `TOWNS` becomes streets, and the delta gets homesteads: houses round a yard, a pond, trees, joined by raised earth roads. Boats lie where a village meets the water.
- Elsewhere: palms and coconut on the coasts, pines above 2,100 m, and limestone towers with trees on top around Phang Nga.
- Three levels of detail, changing at 250 m and 1,000 m. A new kind goes in `KINDS` in `src/plant.js` and `src/models.js`, in the same order.
- Everything beside a runway comes from its `field` line in `src/places.js`.
- You cannot hit a tree or a house. Only the ground counts.

## Things that move

- Where boats work is `WATERS` in `src/places.js`, the launch route is `MEGHNA`, the airline routes are `LINES`. Boats check the heights under their round first, so none sails over land.
- A wake is drawn into both world pictures at once: a slope for the light, and foam. The sea shader reads it (`gWake` in `src/world.js`), so it takes the same sun and wind as the water around it.
- The wingman flies in the jet's own scene, so he stays as sharp as you do. He is left out of the shadow picture, which only reaches 11 m round your jet.
- An airliner more than 5 km away flies straight on for seven frames, then takes its true place again. The step is far below a pixel.

**A new route is one entry** in `ROUTES` in `src/routes.js`: a start, a speed for each plane, and points with a height, a name and, where there is something to say, a line of text. `quick: 1` puts you back in the air a few seconds earlier after a crash instead of ending the flight (`rewind()` in `src/main.js`, which reads the replay film). `deck` in the start lifts the clouds and the rain by that many metres, for a high valley. Check each leg against the ground, because the line between two points can cross a hill.

**A new place is one line** in `STARTS`: position, height, speed, heading, haze, wind. A new sight is one line in `SIGHTS`. A new runway is one line in `RUNWAYS`.

## Sound

- The camera is the ear. `listen()` in `src/main.js` hands over its distance, its angle to the nozzle, the rain and the wind.
- Behind the jet you get the weight, ahead of it the whine. Past Mach 1 the engine drops to a quarter.
- From a stand on the ground, `hear()` looks up what the jet did when the sound left it. That alone gives the delay, the change of pitch and the bang.
- If a recording does not load, noise stands in for the engine.

## Look

| | Late afternoon | Rain |
|---|---|---|
| Sun | 25° up, 58° to one side of the way you start, always on the western side | Hidden |
| Exposure | 13 | 23 |
| Wind | 4 to 9 m/s, per place | 10 m/s from the south |
| Cloud cover | 26% | 74% |

Rain haze builds up with distance (`x_` in `src/world.js`): the ground right below stays clear and the far land is gone. In rain, the starts between 520 and 3,000 m begin at 520 m, under the cloud.

Blur is a full 1/60 s shutter, 1 px far and 2 px near at 1080 lines, 2.6 times that while the camera circles the jet. Vignette 0.20, grain 0.022, sharpening 0.15, S curve 0.15.

White water appears only where a strong gust breaks a steep wave, and at the shore.

## Detail

| | Low | Medium | High |
|---|---|---|---|
| Screen pixels, at most | 1 | 1.1 | 2 |
| World drawn at | 72% | 84% | 100% |
| Ground error in pixels | 5 | 2.5 | 1.5 |
| Clouds, share of the world size | 50% | 55% | 100% |
| Blur samples | 6 | 10 | 16 |
| Ground in memory | 260 MB | 330 MB | 480 MB |
| Which ground to show is worked out | Every third frame, or at once after half a degree of turn (`due()` in `src/world.js`) | Every frame | Every frame |

Automatic detail lives in `tune` in `src/main.js`. `npm run perf` flies on a real graphics card and prints frame times. `?fps` at the end of the address shows a frame counter in flight.

## Speed on a keyboard

| Key | Does |
|---|---|
| Shift | Faster. Full power after about a quarter of a second, then the burner while you hold it |
| X, also Ctrl or minus | Slower: idle and the air brake. On the ground the wheel brakes |
| Space | The same as X in the air, wheel brakes on the ground |
| Let go | The jet keeps the speed it has. A tap moves that speed by 5 knots. It never holds less than a safe speed (`floor` in `src/jet.js`) |

On the runway and with the slider on a phone the power stays where you leave it. After a take-off the jet settles at about 250 knots by itself (J-10C).

The bar beside the speed is the engine, its tick is what you ask for, the short part on top is the burner. The key names stand beside it until you have used them for a second and a half. Never name Ctrl on screen: Ctrl+W closes the tab.

### Why the speed feels quick

A real jet at 23,000 ft gains 4 knots a second, and the land 7 km below shows none of it. So the game exaggerates, on purpose:

- `eager` in `src/planes.js`, 5 for the jets and 11 for the propeller planes, which have far less thrust to spare: what the throttle and the air brake do to the speed is made that many times stronger, up to about 2.4 g, half of that with the wheels down and almost real on the runway. Level top speed, steady climb and steady turns stay as fitted, and `npm run check` flies the real jet (`eager = 1`).
- `move()` in `src/main.js`: more than 1,200 m above the ground the land passes faster than it should, 1.3 times in a cruise, up to 2.8 near Mach 1.3. Low down it is true.
- `surge` in `src/view.js`, -1 to 1, is the push you feel. It widens the view, lets the jet pull away, shakes the camera, streaks the edges (`uRush` in `src/film.js`, off with motion blur) and thickens the mist (`wispBox` in `src/effects.js`). Braking does the opposite.

Keep the mist wide and faint. Thin and bright it looks like gunfire.

### Why it turns quickly

At 230 m/s and 30 degrees of bank a real jet turns 1.5 degrees a second, so a quarter turn takes a minute. True, and dull. So this is exaggerated too:

- `nimble` in `src/planes.js`, 2.6 for the jets: the path bends up to that many times harder than the lift alone would bend it. Gentle turns get all of it, hard ones less, never past 13 g worth of turn. The g on the screen, the drag and the angle of attack are those of the real turn. It fades near the slowest safe speed and with the wheels down, so landings feel as before.
- The keys reach full stick in about 0.2 seconds, and the jet answers about twice as fast. Let go and the roll stops at once.
- Hands off it holds its height up to 72 degrees of bank (60 in the real numbers), and within 10 degrees of level it settles level.
- The camera follows faster and leans more, but still after the jet. That delay is its weight.

`npm run check` flies the real jet (`nimble = 1`), and its table has not changed.

## Phone and touch

Fingers are found with `(pointer: coarse)`, or by the first touch on a laptop that has both. `?touch` in the address shows the thumb controls on a computer. A phone is a touch screen under 600 pixels on its short side.

| Thumb | Does |
|---|---|
| Left, anywhere on the left 42% | A stick that starts where the thumb lands, 56 pixels to full. Pull back to climb. On the ground it also steers |
| Right, on the track | Throttle, held where you leave it. On the J-10C the top fifth is the burner |
| Wheels, Brakes | One button each. On the Yak-130 the flaps follow the wheels |
| Any other finger | Looks around the jet |

On a phone, Low is lighter still: no lens blur, pictures of 384 pixels and heights of 256 a tile, 150 MB of ground at most. Automatic detail waits for 30 ms a frame there, not 20. Long screens scroll inside and keep their buttons in reach. A phone held upright asks to be turned.

Where the graphics chip cannot smooth 32 bit heights, the ground is kept in 16 bits. Above 4,096 m its steps are then 4 m.

## Starting up

The jet's model loads, its shaders compile, and the start screen appears over a plain sky (`Veil` in `src/world.js`). Behind it the sky tables, clouds and ground load. `GAME.there` is true when the ground under the jet has arrived. A new material is compiled ahead by `warm()` only if it is in the scene at that moment.

The flight starts when every tile has arrived, or after 14 seconds with more than five of them, or after 30 with any at all.

## When something is wrong

| What happens | What the page says |
|---|---|
| No network | "No internet connection", and it carries on by itself when the line is back |
| Every map server is dead | "The map servers do not answer", and it keeps asking |
| 25 seconds and no ground | "The ground is taking long to arrive" |
| No WebGL, or the graphics chip gives up | A full page that says so, with a button to load again |

The texts are in `TROUBLE` in `src/ui.js`. Flying never stops for the network: coarser ground stays until the sharp one is there.

## Tests

All of them open the built game in `docs/`, so run `npm run build` first. They need Chrome. Each ends with "nothing wrong", or lists what is and exits with an error.

| Command | Checks |
|---|---|
| `npm run check` | The flight numbers above. Reads `src/`, needs no browser |
| `npm run fly` | Take-off, hard turn, three landings in moving wind, the sea, a jump on the map. Nothing is drawn |
| `npm run every` | Flies every start with both jets under both skies and saves 32 pictures in `handover/shots` |
| `npm run phone` | Every screen at 640 x 360 with two thumbs. `node tools/phone.mjs 844x390` for a common size |
| `npm run offline` | No servers, no network, a line that comes back, downloads that go silent |
| `npm run soak` | 21 minutes of flying, memory every minute |
| `npm run perf` | Frame times. Close other programs first: a video in another window is enough to halve them |

## Screens

Figma has every screen as editable layers: https://www.figma.com/design/8cWaGfampKj5DObj7Bak7d. The same screens as pictures are in `handover/screens/`. The live interface in `src/ui.js`, `src/ui.css` and `src/hud.js` is the source for sizes and colours.

`node tools/figma-export.mjs out.html handover/screens start,map` makes both again after a change: pictures, and one HTML file that Figma can import as layers.

Pictures in `handover/screens/`: `start`, `gorge`, `gorge_rain`, `mark`, `leader`, `hercules`, `turbolet`, `north`, `everest`, `takeoff`, `turn`, `islands`, `low`, `coast`, `final`, `landing`, `rain`, `above`, `map`, `pause`, `controls`, `credits`, `crash`, `loading`, `routes`, `logbook`, `replay`, and `phone`, `phone-start`, `phone-landing` from a phone. Each of the others opens live at `?shot=` and its name.

## Models

`npm run models` rebuilds the two jets with Blender's Python (`pip install bpy==5.3.1`). J-10C 17,752 triangles, Yak-130 14,454. Moving parts are named: `elevon_l`, `canard_r`, `flap_l`, `rudder`, `gear`, `nozzle_0`. Nose points to −Z, origin at the centre of gravity, metres.

The propeller planes have their own scripts, because the painter needs Pillow and OpenCV and the modeller needs Blender 5.3:

```
python tools/blender/props_paint.py SKINS
blender -b --factory-startup -P tools/blender/props.py -- SKINS OUT
```

Copy `c130j.glb` (27,132 triangles) and `l410.glb` (20,268) from OUT to `public/models`. They add `prop_0` to `prop_3`, `elevator_l`, `elevator_r` and `beacon`.

To add a plane: a model with these names, its numbers in `JETS` (`src/jet.js`), a line in `src/planes.js`, one in `OUT` (`src/effects.js`), `TYPE` (`src/company.js`) and `VOICE` (`src/sound.js`), and its speeds in `src/routes.js`.
