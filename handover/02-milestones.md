# Milestones

Done already: both jets, flight model, chase camera, real terrain from the Himalaya to the Sunda Strait, sea, clouds, rain, six runways, eight starts, landing, map, settings, sound, gamepad.

Each milestone ends with a push to `main` and a line in `handover/STATUS.md`.

## 1. On the web, smooth on a laptop

**You can now:** open the link and fly without a stutter.

- Push this folder to a new repo and serve `/docs` with GitHub Pages.
- Nobody has run this on a real graphics card yet, so start here. Measure frame time during the first five seconds of a flight. If it is over 20 ms, step `detail` down once and measure again. Remember the result. A choice made by hand in the pause screen always wins.
- Find the slowest pass and make it cheaper before cutting tiles or draw distance. Look at clouds first, then blur samples, then the pixel ratio.
- Targets on Medium: 60 fps on a laptop with a modern built-in GPU at 1440 × 900, under 300 draw calls, under 350 MB of tiles in memory.
- The first load is 18 MB, mostly sky tables and waves. Show the start screen as soon as the jet is there and bring the rest in behind it.

## 2. Ground worth flying low over

**You can now:** race over a village at 60 m and see palms, tin roofs and ponds, not a blurred photo.

- Below about 1,500 m, plant the ground within 6 km of the jet: trees, houses, embankments, boats at the ghat. Fade it in between 6 and 4 km.
- Decide what grows where from the picture's own colour and the height data: green and flat is paddy or trees, grey is town, steep is forest. The same place must look the same on every visit, so seed from the tile address.
- Bangladesh first: rain trees, coconut, bamboo and banana around raised homesteads with ponds, tin roofs in several colours, brick kilns with chimneys, paddy in small plots.
- Then the islands: mangrove, coconut and limestone towers with trees on top at Phang Nga.
- Instance everything. Three detail levels. Trees sway with `gust()`.
- Around the six runways: taxiways, hangars, a tower, a fence, a windsock that reads the real wind.

## 3. Not alone in the sky

**You can now:** fly formation with a second jet and see life below.

- A wingman of the other type, who holds a loose position on your right and follows your turns two seconds late. It can be switched off.
- Airliners high up with contrails on the routes to Dhaka and Bangkok. Invented airlines only.
- Fishing boats with wakes off Cox's Bazar and Saint Martin's, ferries on the Meghna, longtails at Phang Nga.
- Kites and egrets low over the delta. They scatter; they are never hit.

## 4. Routes and a logbook

**You can now:** pick a route, fly it, and see it in your logbook.

- Six routes made from places that already exist, each 6 to 12 minutes: Dhaka to the northern wall, Everest circle, coast run from Chattogram to Saint Martin's, Andaman islands, Phang Nga at low level, a full circuit at Cox's Bazar.
- A route is a list of points with a height and a line of text. No score, no timer. Missing a point changes nothing.
- The logbook keeps flights, landings with their sink rate, places seen, and hours in each jet. Local storage, with export to a file.
- Add a replay camera: the last 30 seconds from the side, the tower and the ground.

## 5. Sound that carries weight

**You can now:** close your eyes and know your speed.

- Replace the synthesised engine with layered loops for idle, dry power and burner, crossfaded by engine speed. Free recordings with a checked licence, credited.
- Airflow rises with speed squared. Buffet, gear, flaps, wheels on tarmac, rain on the skin.
- Outside the jet, sound changes with the angle to the nozzle, and drops when you pass Mach 1.

## 6. Phone and touch

**You can now:** fly on a phone held sideways.

- Left thumb flies, right thumb holds the throttle. One button each for wheels and brakes.
- Low detail, no lens blur, tiles in memory under 160 MB.
- Every screen works from 360 px high, with targets of at least 44 px.

## 7. Test everything

**You can now:** trust it. This is the only milestone for tests.

- [x] `npm run check` prints the table in `01-how-it-works.md` or better
- [x] `npm run fly` ends without an error: take-off, hard turn, landing, sea, map jump
- [x] Every start, both jets, both skies: no black dots, white patches, seams in the sea or holes in the ground
- [x] Every screen matches its picture in `handover/screens/`
- [x] Warm land, cool water in every afternoon picture. Under 1% pure white
- [x] 60 fps on a laptop. Counted on an RTX 3060, worked out for a built-in Radeon because another program was using it. Numbers in `STATUS.md`
- [ ] 30 fps or more on a mid-range phone. **Not measured:** there is no phone to hand for now (26 December 2026). With the phone settings on a computer it holds 41 to 60 with the processor slowed 3 times. To close it, open the link with `?fps` on a phone
- [x] Twenty minutes of flying without memory growing past the limit
- [x] With Mapterhorn blocked, heights still load from the backup
- [x] Offline, the page says so in plain words instead of showing an empty Earth
- [x] Credits complete, watermark on every screen, no key or login anywhere
