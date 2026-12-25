# Fly the Yak-130 first, J-10C second

> **Note, 26 December 2026.** Written before the view changed from the cockpit to a camera behind the jet, and before the J-10C was chosen to lead. The aircraft, flight, terrain and licence findings still hold. Skip the cockpit and head-up display parts. What was built is in `handover/01-how-it-works.md`.

Build the Yak-130 first. It is the only one of the two jets that Bangladesh flies today, its markings can be copied from photographs, and its handling has a published flight test to tune against. The J-10CE contract was signed on 24 December 2026 and nothing has been delivered, so a Bangladeshi J-10C is a second preset with an invented livery. Both can share one flight model, with a small set of fitted numbers per aircraft. The world can stream from free, keyless terrain and imagery services onto a true-scale globe in Three.js, and that exact stack has already rendered northern Bangladesh with the Himalaya on the horizon. Geography sets the mission design: the mountains read well only from the north, while the big islands lie 1,300 km or more from Dhaka, so plan regional sorties with mid-air starts. The largest open risk is frame rate on a real laptop, which nobody has measured.

Evidence labels: "bench" marks tests run for this research on 25-26 December 2026 (rendering in headless Chromium with a software GPU at 1280×720, flight model in Node), and "derived" marks arithmetic from cited figures. Most airframe numbers come from Wikipedia, not manufacturer sheets.

## The Yak-130 is real today; a Bangladeshi J-10C is not

Bangladesh bought 16 Yak-130s, lost four and has **12 in service** ([Wikipedia](https://en.wikipedia.org/wiki/Yakovlev_Yak-130)). The J-10CE deal reportedly covers **20 aircraft**, with deliveries envisaged in 2027 and no official schedule, squadron or base ([Quwa](https://quwa.org/bangladesh-defence-news/bangladesh-signs-deal-with-china-for-20-j-10ce-fighters/)).

| | Yak-130 ([EN](https://en.wikipedia.org/wiki/Yakovlev_Yak-130)) | J-10C ([EN](https://en.wikipedia.org/wiki/Chengdu_J-10), [ZH](https://zh.wikipedia.org/wiki/%E6%AD%BC-10)) |
|---|---|---|
| Length × span | 11.49 × 9.84 m | 16.9 × 9.8 m |
| Wing area | 23.52 m² | 37 m² |
| Empty / max take-off weight | 4,600 / 10,290 kg | 8,840 / 19,277 kg |
| Thrust | 2 × 24.52 kN, no afterburner | 89.17 kN dry, 144 kN afterburner |
| Top speed | 1,060 km/h, Mach 0.93 | Mach 1.2 low, 1.8 high |
| Ceiling | 12,500 m | 17,000 m |
| g limits | +8 / −3 | +9 / −3 |
| Stall speed | 165 km/h | 200 km/h |

The J-10C column is weaker. The two Wikipedia editions disagree on length, wing area, engine thrust and top Mach, and the engine of the Bangladeshi aircraft is unstated.

For the Yak-130 livery, [service photographs](https://github.com/sazidshariarbaf/Bangladesh-Air-Force/tree/main/image/yak130) show two-tone grey with soft dark patches, a national-flag fin flash, a five-digit black serial below it (15105, for example), "BANGLADESH AIR FORCE" along the fin base, and the last three digits on the nose. The roundel is a green ring with a red disc, on the rear fuselage and under both wings. **Do not mirror the fin flash**: the disc sits left of centre on both sides. No licence was seen on the photo set, so use it as reference only.

Model both exteriors and cockpits from scratch in Blender, in metres, exported as GLB. The [FlightGear Yak-130](https://github.com/FGMEMBERS/Yak-130) is GPLv3, so measure from it but do not ship its mesh.

## Fitted forces plus commanded rotation give the jet feel

No public aerodynamic data for either jet turned up. The lean answer is to compute lift, drag, thrust and wheel loads properly, then let the fly-by-wire law command rotation within limits. The working reference is `fdm_reference.mjs` in the research notes. I reran it for this report and it reproduced the figures below at under 2 µs per step, so a fixed 120 Hz loop costs almost nothing.

| Check | Yak-130 model | Published | J-10C model | Published |
|---|---|---|---|---|
| Top speed, sea level | 1,058 km/h | 1,060 | Mach 1.11 | 1.2 |
| Top speed, 11 km | Mach 0.91 | 0.93 | Mach 1.84 | 1.8 |
| Ceiling | 13,400 m | 12,500 | 17,300 m | 17,000 |
| Best climb | **99 m/s** | 65 | 275 m/s | 300 |
| Take-off run | **294 m** | 550 | 257 m | 350 minimum |
| Landing roll | 724 m | 750 | 558 m | 400-650 |
| Sustained g, 3 km | 6.1 | [6](https://www.flightglobal.com/fixed-wing/2012/07/flight-test-yak-130-proves-versatility/) | 7.6 | none found |

The Yak-130 climbs and lifts off too well. Its published climb and turn figures would not fit one thrust-and-drag set, and the fit favours turning. The J-10C was tested at 12,400 kg, lighter than the 14,000 kg normal take-off weight on English Wikipedia. Label the game "fitted to published performance, not manufacturer data".

### Stick back asks for g, stick released holds the path

The Yak-130's real system demands g above 550 km/h and blends to angle of attack (AoA) below it, with a first limiter at **25°** and a 35° training setting; roll is capped at **160°/s** ([FlightGlobal](https://www.flightglobal.com/fixed-wing/2012/07/flight-test-yak-130-proves-versatility/)). The same flight test supplies the circuit: rotate at 103-108 kt, 250 km/h on final, then 10° AoA to touch down near 103 kt. The model reaches 102 kt at 10° when light, which is a good independent match.

For the J-10C, 26° AoA and 270°/s are placeholders between the [F-16's 25°](https://github.com/duchn7/F-16_Bristol/blob/061019e/Documents/Original%20aerodynamic%20data.pdf) and a [Rafale model's 29°](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/js/constants/rafale.js). Auto-trim sells the effect: hands off in a 45° bank, the model drifted 13-16 m in height over 20 seconds (bench). For input, use a gamepad dead zone of 0.12 with a [35% linear, 65% cubic curve](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/flight/input.js), ramped keys, and a mouse aim circle.

### Cockpit and HUD: draw directions, not pixels

Both jets have one HUD and three displays ([Yak-130](https://ru.wikipedia.org/wiki/%D0%AF%D0%BA-130), [J-10](https://en.wikipedia.org/wiki/Chengdu_J-10)). The Yak-130's are 15 × 20 cm portrait units, and the FlightGear model puts the front eye 0.74 m behind and 0.52 m above the panel. J-10 cockpit dimensions were not found and must be judged from photographs.

Project every HUD symbol as a direction at infinity through the game camera and clip it to the glass. A fixed pixels-per-degree HUD is about **10% wrong** at 60° vertical field of view: the centre scale at 1080 lines is 16.3 px per degree, not 18 (derived). Show speed left, altitude right, heading on top, a flight-path marker and a [pitch ladder every 5°](https://github.com/NikolaiVChr/f16/blob/7c320fd/Nasal/HUD/HUD_main.nas). Start with 20° × 14° of glass for the Yak-130 (my pick). Default to 60° vertical, with a hold-to-zoom near 28°.

Then add body cues, in order of value per hour: airflow and engine sound, head spring, grey-out, buffet, wing vapour, turbulence. NASA's simulator rule gives **10 seconds to blackout at 9 g** (43 at 7 g, derived) and puts buffet onset at 15° AoA ([NASA TP-1538](https://github.com/duchn7/F-16_Bristol/blob/061019e/Documents/Original%20aerodynamic%20data.pdf)). A working head spring drops the eye [11 mm per extra g](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/ui/camera.js).

## A keyless, credit-only stack already renders the region

This exact package set built and drew terrain, sky and clouds with no errors (bench).

| Package | Pin | Licence | Job |
|---|---|---|---|
| [three](https://www.npmjs.com/package/three) | **0.187.0** | MIT | WebGL renderer |
| [3d-tiles-renderer](https://www.npmjs.com/package/3d-tiles-renderer) | 0.5.5 | Apache-2.0 | Globe, terrain detail, imagery |
| [@takram/three-atmosphere](https://www.npmjs.com/package/@takram/three-atmosphere) | 0.19.1 | MIT | Sky, sun, haze |
| [@takram/three-clouds](https://www.npmjs.com/package/@takram/three-clouds) | 0.7.6 | MIT | Volumetric clouds |
| [@takram/three-geospatial](https://www.npmjs.com/package/@takram/three-geospatial) | 0.9.1 | MIT | Coordinates |
| [postprocessing](https://www.npmjs.com/package/postprocessing) | 6.39.6 | Zlib | Effect passes |

Stay off Three.js 0.188, because `postprocessing` declares support only below it. Stay on WebGL, because the cloud package is [not yet ported to WebGPU](https://github.com/takram-design-engineering/three-geospatial#status-of-webgpu-support).

| Layer | Source | Terms | Watch for |
|---|---|---|---|
| Terrain | [Mapterhorn](https://github.com/mapterhorn/mapterhorn/blob/main/website/faq/index.html), zoom 12, 30 m source | Free, commercial use allowed; [Copernicus notice](https://github.com/mapterhorn/mapterhorn/blob/main/source-catalog/glo30/LICENSE.pdf) required | Open-sea tiles return 404; substitute a flat tile |
| Terrain fallback | [AWS Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/use-service.md) | Free with credits | Pits to −63 m around Dhaka (bench) |
| Imagery | [Mapterhorn Imagery](https://download.mapterhorn.com/imagery/download_urls.json), zoom 13 | [Sentinel credit](https://github.com/mapterhorn/mapterhorn/blob/main/imagery/source-catalog/sentinel2/LICENSE.pdf) | Brown patches near Dhaka |
| Dhaka patch | [EOX cloudless **2016**](https://tiles.maps.eox.at/wmts/1.0.0/WMTSCapabilities.xml) | CC BY 4.0 | 2018 onward is non-commercial; 2017 is blank here |
| Far distance | [NASA Blue Marble](https://github.com/nasa-gibs/gibs-api-docs/blob/main/docs/index.md) | Credit requested | Zoom 8 only |

Avoid Esri tiles, which [must be licensed through a key or account](https://github.com/Esri/esri-leaflet#terms), and Google's photorealistic 3D, which is paid and [2D-only over Bangladesh](https://developers.google.com/maps/documentation/tile/coverage).

Draw the sea with a water shader, since both imagery sources show seams offshore. Imagery is 8.7 m per pixel at Dhaka, so looking straight down one image pixel covers one screen pixel at about 8 km altitude, 8 pixels at 1 km and 27 at 300 m (derived). **Low flying will look blurred** away from places you model by hand. Put the Blender effort into the bases, and set most sorties above 3 km.

### Scale and performance budget

Use true Earth coordinates, an origin that moves with the aircraft every 10-20 km, logarithmic depth, and a second scene for the cockpit with its own near plane. Curvature then comes free, and it matters: a flat world puts the Himalaya in the wrong place.

| Item | Measured (bench) | Budget to hold (recommended) |
|---|---|---|
| Terrain triangles per pass, 12 km over Dhaka | 304,640 | 500,000 |
| Draw calls | 35 | 100 including cockpit |
| Tile cache | 281 MB | 430 MB cap |
| First-view tiles | 25.5 MB | 25-35 MB |
| Fixed assets (code, sky, cloud data) | 13.8 MB | 14 MB plus models |
| Far plane | n/a | 1,000 km |
| Pixel ratio | n/a | Cap at 1.5; lower this first |
| Terrain error target | 2 | 2; 4-6 on weak laptops |
| Clouds | Low preset ran | Off / Low / Medium, default Low |

The cloud author reports [36-53 fps on an iPhone 13 at Low and 60 on an M4 iPad Pro at Medium](https://github.com/takram-design-engineering/three-geospatial/blob/main/packages/clouds/README.md#performance-tweaks), measured on an early version. If you host on GitHub Pages, its [100 GB monthly soft limit](https://github.com/github/docs/blob/main/content/pages/getting-started-with-github-pages/github-pages-limits.md) covers about 7,200 cold loads of the fixed assets (derived), so stream tiles live. Bake only zooms 5-8 (about 256 MB) as an offline fallback.

## Mountains need a northern start, islands a separate sortie

Kanchenjunga really is watched from the ground in Panchagarh and Thakurgaon, usually [mid-October to January, best in the morning](https://www.tbsnews.net/features/explorer/see-mighty-kanchenjunga-bangladesh-529646). Everest is in view there by geometry alone; no source confirming a sighting was found.

| From | Kanchenjunga | Altitude needed | Everest | Altitude needed |
|---|---|---|---|---|
| Panchagarh | 157 km | Ground | 245 km | Ground, marginal |
| Rangpur | 243 km | Ground | 339 km | Ground, marginal |
| Bogura | 340 km | About ground | 426 km | About 330 m |
| Dhaka | 485 km | About 1,200 m | 577 km | About 3,300 m |
| Chattogram | 710 km | About 8,700 m | 805 km | About 13,600 m |

These are line-of-sight results with standard refraction (bench, checked against terrain). In view is not the same as impressive. At 60° field of view on 1080 lines, Kanchenjunga stands about **16 px** high from 12 km over Dhaka and 29 px from 9 km over Rangpur (derived; the research notes give 18 and 36). With physical haze it nearly vanishes from Dhaka, while a render from 60 km north-west of Rangpur shows a thin, clear white wall along the northern horizon (bench). So start the mountain sortie in the north, ship a "clear winter morning" preset with a haze slider, and use the 28° zoom, which more than doubles the peaks' height.

To the south, the horizon from 12 km over Dhaka is 391-419 km away. That takes in the Sundarbans coast (231 km), the Meghna mouth (176 km) and Cox's Bazar (314 km), with Saint Martin's Island (410 km) at the limit. One high orbit over Dhaka therefore has both the Himalaya and the delta coast in line of sight. The larger islands are farther: Havelock in the Andamans is 1,345 km from Dhaka and about 1,060 km from Cox's Bazar, or 70 minutes at 900 km/h. The round trip from Cox's Bazar exceeds the J-10C's 1,850 km internal range and roughly equals the Yak-130's 2,100 km, so begin island sorties in the air.

| Base ([OurAirports](https://github.com/davidmegginson/ourairports-data)) | Runway | Lower-numbered threshold | True heading | Best use |
|---|---|---|---|---|
| Saidpur | 16/34, 1,829 × 30.5 m | 25.7670, 88.9057 | 160° | Himalaya |
| Dhaka / Kurmitola | 14/32, 3,200 × 45 m | 23.8550, 90.3885 | 144° | Default start |
| Chattogram | 05/23, 2,940 × 45 m | 22.2408, 91.8027 | 48° | Hills, Kaptai lake |
| Cox's Bazar | 17/35, 2,070 × 38 m | 21.4613, 91.9620 | 169° | Beach, Saint Martin's |

Flatten the terrain under each runway to its listed elevation, and label peaks from a fixed table, because the terrain tiles round off summits (Everest reads 8,736 m).

## What remains unconfirmed, and what to do about it

| Open point | State | Handling |
|---|---|---|
| Frame rate, jitter and memory on a real laptop | Not tested; bench used a software GPU | **Test first**, before any art |
| Mountain relief lighting | Post-process light treats displaced slopes as flat | Try the terrain plugin's lit material on 0.187 |
| Bangladeshi J-10CE livery, engine, base | Nothing published | Call it fictional on screen |
| Yak-130 squadron and base | Not sourced; Chattogram is background knowledge only | Leave off screen until checked |
| J-10C AoA limit, roll rate, approach speed, cockpit geometry | Not found | Tunable placeholders |
| HUD field of view, both jets | Not found | Judge by eye |
| Cox's Bazar runway length | Datasets look out of date | Measure on current imagery |
| Lalmonirhat | No runway data | Fly-over only |
| Mapterhorn and EOX uptime or traffic limits | No promise found | Keep URLs in config, with fallback |
| Three-leg gear, flare, crosswind | Not in the reference model | Build and tune in game |
| Use of air force insignia | Not researched | Check before publishing |

## Conclusion

Physics is cheap, scenery is free, and both have been shown to run, so realism now depends on the pilot's body. None of the four open browser simulators whose source was searched implements grey-out. A small sim that gets the g-command stick, conformal HUD, airflow noise and head motion right will feel more like a jet than a larger one with better buildings.

The first milestone should therefore be narrow: a Yak-130 with a plain cockpit, airborne at 9 km north-west of Rangpur on a clear winter morning, running on the target laptop. It tests the three things still in doubt together: frame rate, mountain lighting and feel. If it holds up, the J-10C, the bases and the islands are mostly added data and art.
