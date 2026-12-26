# Open gaps

Most important first.

| Gap | What it means | What to do |
|---|---|---|
| Speed on a real phone is not measured | It is the one milestone check still open, and there is no phone to hand for now. With phone settings on a computer and a processor slowed 3 times it holds 41 to 60 frames a second, slowed 4 times 28 to 36. The target is 30. No other laptop, Firefox or Safari has been tried either | Open the link with `?fps` at the end on a mid-range phone, fly at Cox's Bazar for a minute, read the second number. If it is under 30, cut processor work on Low: it is spread over about 165 draw calls, so fewer of those is where to start |
| **The J-10C paint is a guess** | Bangladesh signed for the J-10CE on 24 December 2026. The number is reported as 20 and none has been delivered. Grey, number 26101 and wing roundels are invented | Repaint in `tools/blender/livery.py` when the first photo appears |
| The sky is 17 MB | It has to arrive before the first ground is shown, so a first visit on a slow line looks at an empty sky for a long time. Later visits have it stored | Try the four largest files in `public/sky` at half precision or a smaller size, and compare the sky by eye |
| Trees and houses are invented | The picture says where green and town are. The shapes, streets and plots are made up, so no real building can be found | Fine for this game. Real landmarks could be placed by hand in `src/places.js` |
| Trees, houses, boats and other aircraft cannot be hit | You fly through them | Leave it, unless he wants crashes there |
| **The sun is placed for the picture** | It always stands 25° up in the west, whatever the date | Leave it, unless he asks for real time |
| Yak-130 climbs and lifts off too well | 99 m/s against 65, 294 m against 550 | Published figures do not fit together. Leave it |
| J-10C lift limit and approach speed | No source found. 26° and 13° are placeholders | Tune by feel |
| Yak-130 squadron and base | Not confirmed, so the game names neither | |
| Cox's Bazar runway | 2,070 m in the data, probably longer today | Check a current chart, change one line in `src/places.js` |
| Landing off a runway | Allowed under 160 km/h with wheels down, on any ground, even a slope | Fine for now |
| Map services | Free, no key, but no promise they stay up | Heights, pictures and the map each have a backup that works with Mapterhorn blocked. Try it: `BLOCK=tiles.mapterhorn.com npm run shoot everest` |
| No real phone has flown it | The thumb controls and small screens were checked in Chrome set to act like a phone | Open the link on an Android phone and an iPhone. Heat, speed and the feel of the stick are the open questions |
| How it feels in the hand | Flown by script, never by a person | Fly it, then tune `src/view.js` and the roll and g numbers in `src/jet.js` |
| How it sounds | Measured, never heard. The engines are an F-16 and an F/A-18F | Listen on good headphones, then tune the numbers in `mix` in `src/sound.js` |
| Warm side of the open-sea views | The picture checker passes the mountains, take-off and landing. It wants more warmth in the seven that are mostly sea and sky | Judge by eye next to `handover/screens/`. Do not push the whole grade warmer: the clouds burn out |
| Name | "Shongkhochil" is a working title | Change it in `index.html`, `src/ui.js` and `package.json` |

`parked-cockpit.zip` holds the cockpit work from before the view changed: both cockpits, a head-up display and three working screens. Nothing in the game uses it.
