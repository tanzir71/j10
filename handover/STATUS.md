# Status

Play it: https://tanzir71.github.io/j10/

## Milestone 1: on the web, smooth on a laptop. Done 26 December 2026

**You can now** open the link, see the start screen in about a second and fly at 58 to 60 frames a second on a built-in graphics chip.

Measured on a Ryzen 5 5600G with its own Radeon graphics, 1440 × 900, Medium, `npm run perf`:

| | Handover | Now | Target |
|---|---|---|---|
| Work for the graphics card, per frame | 18 to 24 ms | 13 to 15 ms | under 16.7 |
| Frames a second | 51 to 60, with stops of a second | 58 to 60 | 60 |
| Draw calls | 238 to 262 | 90 to 121 | under 300 |
| Ground in memory | 215 to 299 MB | 215 to 308 MB | under 350 |
| Start screen after opening | 15 to 16 s | 1.2 s | as soon as the jet is there |
| World behind it | same moment | 5 to 14 s, depends on the map servers | |

How:

- The world is drawn once instead of twice, into colour and direction at the same time (`src/gbuffer.js`).
- Clouds take 16 steps for their shadows, drawn every second frame. Glow is worked out at half size. Open sea skips the light meant for land.
- The world is drawn at 84% size on Medium and 72% on Low, then softened by the lens as before. The jet, the numbers and the edges stay at full size.
- Pictures and heights are decoded in workers (`src/ground.worker.js`, `src/crew.js`), so flying never waits for them.
- The sky tables and waves are unpacked in a worker, and all shaders are compiled in the background behind a plain sky (`src/warm.js`).
- Automatic detail: five seconds of flight are measured once the ground has settled. Over 20 ms it steps down once and measures again, keeps the result and says so. A choice made by hand in the pause screen always wins.

Changed from the plan:

- The start screen comes up over a plain sky, and the Earth fades in behind it. Picking another start no longer blocks the screen. Pressing Fly early shows the loading screen until the ground is there.
- Automatic detail uses the middle frame of the five seconds, not the average, so one late map tile does not lower the detail for good.
- Medium was drawn at up to 1.25 times the screen on sharp displays. It is now 1.1, with the world at 84%.

Not checked: any other laptop, any phone, Firefox and Safari.

## Milestone 2: ground worth flying low over. Done 26 December 2026

**You can now** race over a village at 60 m and see palms, tin roofs, ponds and boats, not a blurred photo. Try Dhaka, then drop low over the fields to the west.

- Trees, homesteads, ponds, raised roads, brick kilns, mosques, masts and boats over Bangladesh. Streets and towers in the real towns.
- Palms on the coasts, forest on the hills, limestone towers with trees on top at Phang Nga.
- Taxiways, apron, hangars, terminal, control tower, fence and approach lights beside all six runways. The windsock reads the real wind.
- Trees, sea, rain, windsock and jet all take the same gust.
- Rivers and lakes are water now, not a photo of water.

Low flights on the same machine as before, 1440 × 900, Medium, nothing else using the graphics chip:

| Low over | First version of this milestone | Now |
|---|---|---|
| A village, 77 m | 46 fps | 58 |
| Dhaka, 214 m | 33 | 59 |
| Fields near the Padma, 59 m | 45 | 59 |
| Phang Nga towers, 118 m | 40 | 56 |
| Cox's Bazar, 118 m | 48 | 58 |

Up to 167 draw calls and 332 MB of ground. With a browser and other programs also using the graphics chip, Dhaka drops to between 42 and 54.

Changed from the plan:

- **The updated game-realism skill was applied.** It replaces some numbers in the handover: distance blur 1 and 2 px (was 5.5 and 11), sharpening .15 (was .30), a gentle S curve, the camera follows at 2.4 per second (was 3.2). New: camera sway with a slider, light through leaves, windows with depth, dirt at the foot of walls, foam only where a gust breaks a wave, splashes on the ground in rain, sunbeams near the sun, smaller copies of the ground pictures so the distance does not shimmer.
- The repo is now called `j10`. The old address no longer works.
- Fixed: the gusts you saw on the water were a mirror image of the gusts you felt.
- Fixed: a fine woven pattern on flat ground, which came from the cloud shadows.
- Trees and houses cannot be hit. Only the ground counts.

Not checked: any other laptop, any phone, Firefox and Safari.

## Milestone 3: not alone in the sky. Done 26 December 2026

**You can now** fly with a second jet on your right and see life below. The wingman is on from the start. Try Saint Martin's for the boats, and drop to 40 m over the fields west of Dhaka for the birds.

- A wingman of the other type. He does what you did two seconds ago, banks and pulls on his own, joins after take-off above 140 m and leaves when your wheels come down. The switch is in the pause screen.
- Airliners with contrails on 14 routes to Dhaka and Bangkok, by the clock, so the same time of day shows the same traffic.
- Fishing boats, launches on the Meghna and longtails, each with a wake worked out from its real length and speed.
- Egrets and kites low over the delta. They swing out of your path.

Changed from the plan:

- The wingman sits on your right and a little ahead of you, not behind. Behind, the camera would never show him.
- The Yak-130 stops at Mach 0.90, so as your wingman he falls back when you go supersonic and catches up when you slow down. If he is out of sight for five seconds he joins again from behind.
- Boats also work off Havelock and in the river mouth north of Cox's Bazar.
- The birds are a quarter larger than life. At real size nobody sees them at 400 km/h.
- Foam is whiter and cooler everywhere, surf and whitecaps included. It looked like sand.
- The airlines (Shimul Air, Kadam, Nilgai Air) are invented. The cities are real.
- You cannot hit the wingman, a boat, an airliner or a bird.

Not checked: speed with nothing else running. Another project was busy on the same machine the whole time, so frame times could not be measured fairly.

## Milestone 4: routes and a logbook. Done 26 December 2026

**You can now** pick a route on the start screen, fly it, and see it in your logbook. Press `R` at any time to watch your last 30 seconds.

| Route | J-10C | Yak-130 |
|---|---|---|
| Dhaka to the northern wall | 10 min | 12 min |
| Everest circle | 10 | 10 |
| Coast run | 11 | 11 |
| Andaman islands | 11 | 11 |
| Phang Nga at low level | 9 | 9 |
| A full circuit at Cox's Bazar | 6 | 7 |

The times are measured: a script flew all six in both jets to the end. Both circuits ended in a landing.

- One mark at a time, with its distance and height, and a line about the place as it comes up. No score, no timer. Miss a mark and the next one takes over.
- Logbook: flights, hours per jet, landings with sink rate, and which of the 18 sights you have seen. It stays in this browser. "Save as a file" gives a table that opens in Excel or Sheets.
- Replay from the side, the tower or the ground. It is also offered after a landing and after a crash.

Changed from the plan:

- Five of the six routes start in the air. Only the circuit starts on the runway.
- The first route starts north-west of Dhaka and ends where the snow comes into view. The whole way to the mountains takes longer than 12 minutes.
- Near a runway the replay uses the real control tower. Anywhere else the camera stands beside the path you flew.
- A flight counts after 20 seconds in the air.
- On a gamepad, D-pad down opens the replay.

## Milestone 5: sound that carries weight. Done 26 December 2026

**You can now** tell idle, full power and burner apart with your eyes shut. Drag the camera round to the nose and the roar thins into a whine. Fly past Mach 1 and the engine falls away.

- Three engine recordings, mixed by engine speed: a Belgian F-16 at idle, and an F/A-18F at full power and in burner. The J-10C plays them low, as one big engine. The Yak-130 plays them higher, as two small ones.
- Air over the skin grows with the square of the speed. Shake, tyres, flap motors, the wheels going up, rain on the skin and the stall warning each have their own layer.
- In the replay the sound travels. A far jet is heard late, high as it comes and lower as it goes. A supersonic one is silent until it has passed, then there is a double bang.
- The sound stops when you switch to another browser tab.

| Loudness at full mix | J-10C | Yak-130 |
|---|---|---|
| Idle | -26 dB | -29 dB |
| Cruise | -23 | -25 |
| Burner | -14 | none |
| Past Mach 1 | -22 | |

Changed from the plan:

- No free recording of a J-10C, a Yak-130 or their engines was found, so the recordings are of other jets. The Credits screen says so.
- Shake, air, tyres and flap motors are still made from noise. Engine, rain and wheels are recordings.
- The recordings are the free previews from Freesound, cut into loops by `tools/sounds.py`. Together they are 500 KB.

Not checked by ear. The sound was measured and its pitch drawn, but no person has listened to it yet.

## Milestone 6: phone and touch. Done 26 December 2026

**You can now** fly on a phone held sideways. Your left thumb flies from wherever it lands. Your right thumb slides the throttle, and it stays where you leave it. Wheels and Brakes have a button each.

- Any other finger looks around the jet. The map pinches to zoom. Hints and the Controls screen speak of thumbs, not keys.
- Every screen fits from 640 x 360. Every button is at least 44 px. Both were measured on every screen at 640 x 360 and 844 x 390.
- Fly goes full screen and sideways where the phone allows it. An iPhone does not, so there it stays in the page. Turn the phone upright or leave the page and the flight pauses.
- Phones start on low detail, with no lens blur. The ground takes about 110 MB, 150 at most.

Changed from the plan:

- Flaps have no button. On the Yak-130 they follow the wheels.
- On a phone each ground tile holds a smaller picture and half the heights each way. At full size the view needed about 200 MB, so parts of the ground would have stayed coarse.
- Many phones cannot smooth 32 bit heights, which could have left the ground flat there. They now get 16 bit heights. The small sky the jet reflects had the same fault and would have turned its shaded side black.

**No real phone has been tried.** All of this was checked in Chrome on this computer, set to behave like a phone. With the processor slowed 2.5 times, the middle frame took 17 to 33 ms, so expect somewhere between 30 and 60 frames a second on a mid-range phone, if its graphics chip keeps up. That part cannot be tested here.

## Milestone 7: test everything. Done 26 December 2026

**You can now** trust it: every start, both jets, both skies and every screen were flown or opened, and what was wrong is fixed. Every check passes except one, which is **not measured**: 30 frames a second on a real phone. There is no phone to hand for now, so it stays open.

Checked on this computer in Chrome:

- The flight numbers match the table in `01-how-it-works.md`.
- Take-off, a hard turn, three landings in moving wind, the sea and a map jump, all by script, no error.
- Eight starts × two jets × two skies: 32 flights, no failed tile, no black dots, white patches or holes. Pure white is 0.0% in every afternoon picture.
- 22 minutes of flying: ground between 239 and 332 MB with the limit at 330, script memory 202 to 271 MB, nothing kept growing. The loading order changed after that flight, so the final build flew seven more minutes: 331 to 333 MB, script memory 254 to 271 MB.
- The thumb controls and every screen again, at 640 x 360 and 844 x 390.
- After the last fixes below, the flights, all 32 starts, the phone screens, the offline checks and a seven-minute memory flight were run once more on the build that is online.
- Mapterhorn blocked: the mountains come from the backup, in the same shape with slightly different snow.
- No key or login anywhere. The only addresses are the map servers, the sound pages and tanziro.com.

Found and fixed:

- **On a slow line the Earth stayed blank far too long.** The tile library asks last for tiles you are not looking at, but needs them before it can sharpen anything. Now coarse tiles come first and only 16 jobs run at once. Measured at the northern wall with recorded tiles at 0.6 MB/s: first ground after 8 s instead of 14, a proper view after 24 s instead of 43. A fast line is a little quicker too.
- **A download that went silent left one patch blurred for good.** It is now dropped after 15 s and asked again.
- **Without a network the page showed an empty Earth and said nothing.** Now it says what is wrong in plain words and carries on by itself when the line is back. The same for dead map servers, a slow line, and a browser without 3D graphics.
- **Rain hid the ground right below you**, and four starts in rain began inside the cloud with nothing to see. The haze now grows with distance and those starts begin at 520 m.
- In rain the jet threw a hard sun shadow on the runway. Now there is only a faint dark patch under the wheels.
- The wingman's strobe was a large white ball beside the fin. It is smaller and sits on the fin.
- **Ground covered the runway for a few seconds at Dhaka on a slow line.** The first push of this milestone had this fault, and the new loading order had brought it out. Far tiles are drawn with points a kilometre or more apart, and those missed the level strip under the runway. The strip is now wide enough on far tiles, so the runway stands from the first picture on.
- A stalled download held one of the 16 places for 15 seconds. It now gives up its place (after 5 seconds at first, now sooner, see below). With one download in five stalled, the ground is done in 66 s instead of 115.
- Credits link to the full text of every software licence (`public/licences.txt`), which those licences ask for.
- The test pilot in `npm run fly` could not correct its height and once landed short in a frozen gust, while the script still ended as if all was well. It now follows the slope, and a wrong result ends with an error.

After the first real flights:

- **Shift, Ctrl and Space seemed dead.** They worked, but the default start never named the keys, and at 23,000 ft three seconds of full power added a few knots. Now the hint names them, a power bar with the key names stands beside the speed, and the speed shows its change per second. The camera falls back and closes in with the power. Holding Shift goes on into the afterburner, holding the slow key goes on into the air brake.
- **Speeding up still did not feel like anything.** The flight numbers were real, and that was the fault. Three seconds of Shift now add about 70 knots instead of 8, three seconds of X take about 70 off instead of nothing, and the picture shows it at once. Let go and the jet keeps its speed. What is exaggerated, and by how much, is in `01-how-it-works.md` under "Why it feels quick".
- **Slowing down is now X.** Ctrl still works, but Ctrl+W, slow down with the nose going down, closes the browser tab. With Ctrl held in flight the browser now asks first.
- **Choosing the Yak-130 left the J-10C on the start screen.** Its model waited behind 17 MB of sky files. It now comes right after the first jet, and the panel says so while it is on its way. Pressing Fly early waits for the right jet.
- Esc did nothing on the pause screen after a slider was touched.
- Your own strobe was still the large white ball. It is now like the wingman's.
- **The ground took far too long to sharpen.** The terrain server thinks for one to two and a half seconds before it sends a small picture, and each wait held one of 16 places. A download now holds a place only while it is receiving, with 48 out at most, and ground you have left drops out of the line. With recorded tiles and the same waits: a cold start is sharp after 19 s instead of 41 to 44, a jump to Everest after 9 to 11 instead of 26. On a slow line nothing changes.
- **Dark blue where land was missing.** With slow map servers a flight opens after 30 seconds even if some ground is still on its way, and the picture then looked through to the dark underside of the sky, right beside the runway at Dhaka. It now shows plain green land close by and mist far off until the real ground comes. Where ground is drawn, nothing changes.

What could not be tested here:

- **Frames a second on a real phone: not measured.** See the table below for what a computer can say about it. Open the link with `?fps` at the end on a phone and fly for a minute: the first number is the last second, the second the whole flight. The target is 30.
- A real phone, another laptop, Firefox and Safari.
- How it sounds and how it feels in the hand. Both need a person.

### Speed

The built-in Radeon was shared with a browser that held 95% of it, so a plain count there says nothing (22 to 25). Measured instead, on the first push of this milestone, with the same recorded ground for every build. The two phone lines are from the last push, which made Low lighter:

| | Result | Target |
|---|---|---|
| RTX 3060, free, 1440 x 900, Medium, four starts | 60 fps, no late frame in 12 s | 60 |
| The same with live map servers, all eight starts | 58 to 60 | 60 |
| Radeon 5600G, frames the browser did not disturb, Medium | 10 to 11.5 ms of graphics work, 95% under 13.7 | under 16.7 |
| The milestone 1 build in the same test | 10.3 to 13 ms, 95% under 15.1 | |
| Phone settings, processor 3 times slower | 53, 48 and 40 fps (north, Dhaka, Cox's Bazar). Before: 45, 41 and 34 | 30 |
| Phone settings, processor 4 times slower | 36, 33 and 28. Before: 31, 29 and 24 | 30 |
| After the speed keys became quick: phone settings, processor 3 times slower, two runs each | north 60 and 45, Cox's Bazar 41 and 49. The build before in the same test: 57 and 49, 48 and 47 | 30 |
| The same build, phone settings on the Radeon, full processor, speeding up and braking all the time | north 121 and 108, Cox's Bazar 93 and 104. The build before: 115 and 130, 107 and 95 | 30 |
| A real phone | **not measured** | 30 |

- The graphics work has not grown since milestone 1. The processor work has, by 1 to 3 ms a frame. It is spread over everything that is drawn, and a laptop has room for it. A phone has less, so three things were cut, about 4 ms a frame in the hardest test. On Low the ground is chosen every third frame, or at once when you turn. The wingman is no longer drawn into the shadow picture, where he never showed. Boats that have already passed their check and far airliners do less each frame.
- Cox's Bazar is still just under 30 in the hardest test. What is left there is about 165 draw calls.
- The two phone lines slow only the processor. The graphics came from the RTX 3060. At phone settings the Radeon needs 5 to 6 ms. A real phone also gets warm and slows down.
- The Radeon figure is worked out, not counted. Its frames fall into two groups, about half near 11 ms and half near 27, where the browser cut in. Only those under 18 ms are used. A plain 60 fps count on it was last seen in milestone 2. `npm run perf` with other programs closed settles it.
- To test on another graphics chip: `LUID=0,<number>` before `node tools/perf.mjs`. The numbers are in the registry under `HKLM\SOFTWARE\Microsoft\DirectX`.
- New: `?fps` at the end of the address shows a frame counter. Nobody sees it otherwise.

## The name and the icon. 26 December 2026

- The game is called **Chil** (চিল), said like "chill", Bangla for kite. The working title, Shongkhochil, was hard to say and spell, and this is its last syllable. It was called Kite for one version in between. The loading screen says চিল, the kite that follows the rivers. The link stays `/j10/`.
- Settings and the logbook are still saved in the browser under the old name (`shongkhochil`, `shongkhochil-log`). Renaming those keys would wipe what players have saved.
- The Credits screen now starts with "Made by tanziro.com". Before, only the faint link in the corner said so.
- The icon is the game's own J-10C seen from above, cream on sea blue, with the body and canards a little fuller so it reads at 16 pixels. `public/favicon.svg` is the source. `favicon.ico` (16, 32, 48) and `apple-touch-icon.png` (180, square, for a phone's home screen) are drawn from it.

## Turning you can feel. 26 December 2026

Turning felt slow because it was real: at 230 m/s and 30 degrees of bank a jet needs a minute for a quarter turn. It is now exaggerated, the way the speed is. How is in `01-how-it-works.md`, "Why it turns quickly". Measured in the drawn game at 307 knots and 7,100 m, J-10C (the last line comes from `npm run fly`):

| | Before | Now |
|---|---|---|
| Tap D for 0.3 s, then hands off: bank | 31 degrees | 52 |
| The same: turned after 5 s | 7 degrees | 39 |
| D, then hold S: turned after 3 s | 37 degrees | 75 |
| Hold S: time to 7 g | 1 s | 0.5 s |
| Rolls on past level after you let go | 26 degrees | 1 |

- `npm run check` prints the same real-jet table as before. Landings came out the same.
- The wingman may turn as hard as you do. In the hardest turn he stays within about 170 m and is back beside you in three seconds.
- "Too slow for this turn" shows only when you really are slow.
- `npm run fly` now checks the turn keys for both jets.
- The page title is "Chil: fly a J-10C jet over the real Earth, in your browser", for search results and the tab. On a phone's home screen it stays "Chil".

Not checked: how the turning feels under a thumb on a real phone, or on a gamepad.

## Two propeller planes. 26 December 2026

**You can now** pick the C-130J or the L-410 on the start screen, next to the two jets.

- Both models are new, built from published sizes and from photos. The C-130J is 99-5485 in dark olive, the L-410 is 3014 in white, blue and red. **A guess:** the tops of the L-410's wings, which no photo showed.
- The propellers turn, and blur into discs at speed. The sound is made in the game: the note of the blades passing (102 a second on the C-130J, 160 on the L-410) over a quiet turbine.
- They fly slower and heavier. `npm run check` prints them next to the published numbers:

| | Published | Game, before anything is exaggerated |
|---|---|---|
| C-130J, fastest at 22,000 ft | 362 kt | 353 kt |
| C-130J, landing roll | 500 m at full effort | 605 m |
| L-410, fastest | 219 kt | 224 kt at 4,200 m |
| L-410, climb | 8.5 m/s | 8.9 m/s |
| L-410, take-off run | 510 m | 374 m, **too short** |

- As with the jets, speeding up, turning and rolling are made stronger in the game. The factors for every plane are in `src/planes.js`.
- A Yak-130 flies beside the C-130J, a second L-410 beside the L-410. Both keep further away from the wide wings.
- The L-410 cannot climb to the Everest circle, so that route is greyed out for it, and "Under Everest" starts lower, in the valley.
- `npm run fly` now flies the speed and turn keys in all four planes and lands three of them.

Not checked: how the propellers sound to a person, and a real phone.

## The low valley run. 26 December 2026

**You can now** fly down the Kali Gandaki gorge in Nepal, the first entry under Routes: 60 km along the river from Jomsom to Beni, with Dhaulagiri on the right and Annapurna on the left. Five minutes in the J-10C. No score and no clock.

- The river and its height were measured every 5 km on the height tiles the game draws. The line at the narrowest part says about 500 metres, because that is what the tiles give 300 m above the water (529 m).
- **Hitting the ground costs a few seconds, not the flight.** In the gorge you are back in the air at least five seconds earlier, at a moment with clear air ahead. On every other flight the crash screen offers "A few seconds earlier" first (`Backspace`). In the gorge `Backspace` starts again from the top, in 0.1 s here.
- Close to rock or treetops you hear the rush come back at you, and the picture trembles a little. It follows Camera sway.
- Rain works at this height: a start can lift the cloud layer (`deck`). Before, the way down would have been blind.
- In rain, far mountains now fade into the sky behind them. They used to stand out white.

Flown from end to end by a script in the J-10C, clear and in rain, 58 fps at medium on this computer. The C-130J and L-410 were flown for part of it. Dust behind a low jet was tried and taken out: it looked hard-edged and hardly showed on pale sand.

Not checked: how hard it is for a person, and a real phone.

## Landings on a mark. 26 December 2026

**You can now** pick **Landings** on the start screen: five approaches that start 3.5 km out with the wheels down. Put the wheels on the green mark. A card gives points out of 100 (mark 40, centre line 30, sink rate 30) and shows the runway from above with your touchdown, and the earlier ones, as dots. **Try again** (or `Enter`, or `Backspace` in the air) puts you back on the approach in 0.1 s here.

- Cox's Bazar in light wind, Jashore with wind from the right, Sylhet with wind from the left, Saidpur (short, 30 m wide), and Cox's Bazar from the south with the wind behind you. The wind never changes, so two tries can be compared. All four planes can fly all five.
- The best result per plane is kept in this browser and stands in the list.
- After touchdown the plane brakes by itself, so you can read the card. A crash puts you back on the approach.
- Tries at the same landing within half an hour share one line in the logbook.
- No low approaches at Dhaka or Chattogram on purpose: both had real air crashes.
- A script landed on all five: 55 to 97 points. `npm run fly` now also flies into the rock in the gorge and back, and one landing on a mark.

Changed from the idea in the report: nothing locked and no medals. The points sit on the card and in the list only.

Not checked: whether the points feel fair to a person.

## Small tasks and hidden places. 26 December 2026

**You can now** open the logbook and find three things to try, each with **Take me there**. **Show me others** turns to the next three. Fly a loop, land with the engine stopped, come alongside an airliner, cross Everest with less than 300 m to spare. The last entry under Free flight, **Take me somewhere**, picks one for you.

- 13 tasks and 9 hidden places, as plain data in `src/tasks.js`. No clock, nothing locked, and the game never says how many are left.
- All of them are watched on every flight, so you can also do one by accident.
- A hidden place is only a clue until you have been there. Then one true line about it, and its name goes into the logbook. All nine were looked at from above first: each clue names something the 2016 picture really shows.
- **Restart this flight** now goes back to where you really started, also after "Start here" on the map.

A script did all nine places and 12 of the 13 tasks. The C-130J through the gorge was only checked by moving the plane along the marks.

## On the leader's wing. 26 December 2026

**You can now** pick **On the leader's wing** under Free flight. The other plane leads. An outline of your own plane shows your place beside it: fly into it. Once you have held it for three seconds the leader starts to turn, and you copy the tilt of its wings. After 95 seconds a card says how long you held your place. Works in all four planes and with thumbs.

- Within 340 m of the leader the power keys work against its speed: `Shift` closes in, `X` drops back, let go and you keep pace. The slider on a phone does the same.
- **The game helps here, and this is invented.** Close in, the stick moves the plane far less, and drift sideways or up and down is taken out. Without it a script that presses keys on and off swung up and down and never reached its place.
- The leader waits. While you are out of reach it flies straight and the seconds stand still.
- A script that copies the wings holds the place for all 95 seconds. One that only chases the outline gets 35 in the Yak-130. One that does nothing never gets through the turns.
- `npm run fly` now also does a task, finds a hidden place and flies beside the leader in two planes.

Changed from the idea in the report: it is one flight and not a mode. Afterwards the leader pulls away and joins you as your wingman again.

Not checked: both of these with a real person, and on a real phone.

## Next

All seven milestones are done. What is worth doing next is in `open-gaps.md`, most important first. The one check still open is the phone. The first three need a person: open the link on a phone, listen on headphones, and fly it.
