# Aircraft and bases: J-10C/CE, Yak-130, BAF markings, Bangladesh airfields

Status tags: **[C]** confirmed (two or more sources agree) · **[S]** single source · **[X]** conflicting · **[E]** my own estimate or measurement. All facts as read on 25 Dec 2026. Web budget: 6 of 6 calls used (1 search, 5 page reads). The rest came from GitHub datasets, a FlightGear model and photos. Much of the aircraft data comes from Wikipedia pages, not from manufacturer sheets that I opened.

## Status today: BAF Yak-130, J-10CE order, and markings

### Takeaway
The Yak-130 is in BAF service: 16 bought, 4 lost, 12 left. The J-10CE contract was signed on 24 December 2026 and none has been delivered, so any BAF J-10 colour scheme in the sim is invented. BAF Yak-130 markings can be modelled closely from photos.

### Cited Findings
**J-10CE**
- [C] The contract with CATIC was signed on 24 Dec 2026 at BAF Headquarters, Dhaka Cantonment, as a government-to-government deal — [Quwa](https://quwa.org/bangladesh-defence-news/bangladesh-signs-deal-with-china-for-20-j-10ce-fighters/). Search results showed matching headlines, pages not opened, from [New Age](https://www.newagebd.net/post/foreign-affairs/328360/bangladesh-signs-deal-with-china-to-procure-j-10ce-fighter-jets) and [Defence Blog](https://defence-blog.com/bangladesh-signs-deal-to-buy-20-chinese-j-10ce-fighter-jets/).
- [C as a reported figure] 20 aircraft. Quwa itself writes "reportedly" and gives no single-seat/twin-seat split — [Quwa](https://quwa.org/bangladesh-defence-news/bangladesh-signs-deal-with-china-for-20-j-10ce-fighters/). An older Ittefaq headline said 24 — [Wikipedia, J-10](https://en.wikipedia.org/wiki/Chengdu_J-10).
- [S, reported only] Total estimate US$2.302 billion, from an August 2026 proposal; deliveries envisaged in 2027. No official delivery schedule, squadron or base was given — [Quwa](https://quwa.org/bangladesh-defence-news/bangladesh-signs-deal-with-china-for-20-j-10ce-fighters/).

**Yak-130**
- [S] 24 ordered in January 2014, later cut to 16. First six delivered 20 Sept 2015 — [Wikipedia, Yak-130](https://en.wikipedia.org/wiki/Yakovlev_Yak-130).
- [S] Four lost: one on 11 July 2017 (Lohagara), two in a collision on 27 Dec 2017 (Maheshkhali Island), one on 9 May 2024 (Chattogram). 12 in service — [Wikipedia, Yak-130](https://en.wikipedia.org/wiki/Yakovlev_Yak-130). The arithmetic fits: 16 − 4 = 12.
- [S] Photos show serials 15103, 15104, 15105, 15106, 15107, 15111, 15113 and 15114 — [photo set, GitHub, 2020](https://github.com/sazidshariarbaf/Bangladesh-Air-Force/tree/main/image/yak130).

**Markings, read from the photos** — all from the [same photo set](https://github.com/sazidshariarbaf/Bangladesh-Air-Force/tree/main/image/yak130) unless noted
- Colour scheme [S]: two-tone grey. Light grey overall with large, soft-edged, darker blue-grey patches on the spine behind the canopy, wings, tailplanes and belly. Fin tip and nose cone are slightly darker grey.
- Paint colours [E], sampled from one sunlit photo and not calibrated: light grey `#838F93`, fin `#75858E`, dark patch `#3F5263`, fin tip `#64717D`.
- Roundel [C]: green ring with a red disc. The [roundel PNG](https://github.com/Wedgenet/Roundels-and-Fin-Flashes) uses green `#006A4E`, red `#F42A41`, disc 0.55 of the outer diameter. On the aircraft the disc measures about 0.46 [E]. Placed on both rear fuselage sides, below the front of the fin, and under both wings.
- Fin flash [S]: the national flag, a green rectangle with a red disc, on both sides of the fin at mid-height. The disc sits left of centre as viewed on **both** sides (about 0.45 of the width from the viewer's left), so do not mirror it.
- Serial [S]: five black digits directly below the fin flash, for example `15105`. The last three digits repeat in black on both sides of the nose (`105`), below and ahead of the windscreen.
- Lettering [S]: `BANGLADESH AIR FORCE`, one line, black condensed sans capitals, along the base of the fin on both sides.
- Sizes [E, ±15%], scaled from photo 5-5 against an 11.49 m length:

| Marking | Size (m) |
|---|---|
| Fin flash | 0.48 wide × 0.29 high |
| Fuselage roundel | 0.32 diameter |
| Serial on fin | 0.47 wide × 0.13 high |
| Fin lettering | 1.31 long × 0.10 high |
| Nose number | 0.37 wide × 0.24 high |

### Inferences
- Photo 2-2 in that set (number 134, very large wing roundels, no serial or lettering) looks like an edited demonstrator picture. Do not use it as a livery reference.
- For a BAF J-10CE, carrying over the Yak-130 layout (fin flash, serial, lettering, rear roundel) is reasonable but must be labelled fictional.
- Local crops for the artist were made from the photo set and are not included.

### Gaps
- **Squadron and base of the Yak-130: not confirmed.** From background knowledge, not sourced here: No. 21 Squadron, BAF Base Zahurul Haque, Chattogram. Check before showing it on screen.
- Delivery dates of the other ten aircraft were not found.
- Roundels on the upper wing surfaces are not visible in any genuine photo here.
- I did not open the BAF or ISPR sites, and I did not check whether the fleet of 12 changed late in 2026.

## J-10C flight data

### Takeaway
No manufacturer sheet was reached. Two Wikipedia pages give different airframe sizes. The English page's set matches the WS-10B version, so use it for the J-10C and keep the rest as tunable values.

### Cited Findings
EN = [English Wikipedia, J-10](https://en.wikipedia.org/wiki/Chengdu_J-10), whose engine entry is WS-10B. ZH = [Chinese Wikipedia, 歼-10](https://zh.wikipedia.org/wiki/歼-10), which does not separate variants.

| Item | Use | Other value | Status |
|---|---|---|---|
| Length | 16.9 m (EN) | 16.43 m (ZH) | [X] |
| Wingspan | 9.8 m (EN) | 9.75 m (ZH) | [C] after rounding |
| Height | 5.7 m (EN) | 5.43 m (ZH) | [X] |
| Wing area | 37 m² (EN) | 40 m², marked estimated (ZH) | [X] |
| Empty weight | 8,840 kg (ZH) | — | [S] |
| Normal take-off weight | 14,000 kg (EN) | 12,400 kg (ZH) | [X] |
| Max take-off weight | 19,277 kg (ZH) | — | [S] |
| Fuel | 3,600 kg maximum, marked estimated (ZH) | — | [S], weak |
| External fuel | 4,000 L / 3,120 kg, three tanks (EN) | three tanks, no figure (ZH) | [S] |
| Engine | 1 × WS-10B (EN) | AL-31FN or WS-10A/B (ZH) | [C] for type family |
| Dry thrust | 89.17 kN (EN) | — | [S] |
| Afterburner thrust | 144 kN (EN) | 135 kN also on EN; 122.58 / 132 / 142 kN on ZH | [X] |
| Max Mach, high altitude | 1.8 (EN) | 2.0 (ZH) | [X] |
| Max Mach, low altitude | 1.2 (ZH) | — | [S] |
| Service ceiling | 17,000 m (ZH) | — | [S] |
| g limits | +9 / −3 (ZH) | — | [S] |
| Climb rate | 300 m/s (EN) | 300 m/s (ZH) | [C], a peak figure |
| Stall speed | 200 km/h / 108 kt (EN; the page prints 110 kt) | — | [S] |
| Take-off run | 350 m minimum (ZH) | — | [S] |
| Landing run | 400–650 m minimum (ZH) | — | [S] |
| Range, internal fuel | 1,850 km (EN) | 1,850 km (ZH) | [C] |
| Ferry range | 2,950 km (EN) | — | [S] |

- [S] Older AL-31FN engine of the J-10A: 123 kN maximum — [EN](https://en.wikipedia.org/wiki/Chengdu_J-10).
- [C] Canard-delta layout — [EN](https://en.wikipedia.org/wiki/Chengdu_J-10), [ZH](https://zh.wikipedia.org/wiki/歼-10). ZH adds relaxed static stability and full-authority digital fly-by-wire [S], with no margin or channel count.
- [S] The J-10B introduced a fixed diverterless intake — [EN](https://en.wikipedia.org/wiki/Chengdu_J-10). Model the J-10C chin intake this way, not with the J-10A's splitter plate.

### Inferences
- [E] At 14,000 kg: thrust/weight 1.05 with afterburner, 0.65 dry; wing loading 378 kg/m².
- [E] A 200 km/h stall needs a lift coefficient of 1.96 at 14,000 kg but 1.47 at 10,500 kg. Treat 200 km/h as a light-weight landing figure.
- [E] Placeholder approach speed: 1.3 × 200 = 260 km/h (140 kt). Not published data.

### Gaps
- Not found: lift-off, approach and touchdown speeds, maximum angle of attack, drag parachute, and a clean internal fuel figure.
- From background knowledge, not sourced here: the J-10 has a drag parachute housed at the base of the fin.
- The engine of the BAF's J-10CE is not stated in anything I read. WS-10B is an assumption.

## Yak-130 flight data

### Takeaway
This set is good enough to build on. Airframe figures are Yakovlev's as quoted by Wikipedia. Take-off and landing speeds and distances come from a separate reference on the same page that I did not open. Maximum angle of attack was not found.

### Cited Findings
EN = [English Wikipedia, Yak-130](https://en.wikipedia.org/wiki/Yakovlev_Yak-130). RU = [Russian Wikipedia, Як-130](https://ru.wikipedia.org/wiki/Як-130), citing Yakovlev's programme page.

| Item | Use | Other value | Status |
|---|---|---|---|
| Length | 11.49 m (EN) | 11.24 m (RU) | [X] |
| Wingspan | 9.84 m (EN) | 9.84 m (RU) | [C] |
| Height | 4.76 m (EN) | — | [S] |
| Wing area | 23.52 m² (EN) | — | [S] |
| Empty weight | 4,600 kg (EN) | 4,600 kg (RU) | [C] |
| Normal take-off weight | 7,250 kg (EN) | — | [S] |
| Max take-off weight | 10,290 kg (EN) | 10,290 kg (RU) | [C] |
| Internal fuel | 1,700 kg (EN) | — | [S] |
| Fuel with two drop tanks | 2,600 kg (EN) | — | [S] |
| Engines | 2 × AI-222-25, no afterburner | same (RU) | [C] |
| Thrust, each | 24.52 kN (EN) | 24.7 kN (RU) | [X], under 1% |
| Max speed | 1,060 km/h / 572 kt (EN) | 1,060 km/h (RU) | [C] |
| Max Mach | 0.93 (EN) | — | [S] |
| Cruise speed | 887 km/h (EN) | — | [S] |
| Service ceiling | 12,500 m (EN) | 12,500 m (RU) | [C] |
| g limits | +8 / −3 (EN data block) | +9 / −3 (EN body text) | [X], use +8 |
| Climb rate | 65 m/s (EN) | — | [S] |
| Stall speed | 165 km/h / 89 kt (EN) | — | [S] |
| Take-off speed | 209 km/h / 113 kt, clean (EN) | — | [S] |
| Take-off run | 550 m, clean (EN) | — | [S] |
| Landing speed | 191 km/h / 103 kt (EN) | — | [S] |
| Landing run | 750 m (EN) | — | [S] |
| Crosswind limit | 56 km/h / 30 kt (EN) | — | [S] |
| Range | 2,100 km (EN) | 2,000 km (RU) | [X] |

- [S] Four-channel digital fly-by-wire with adjustable handling — [EN](https://en.wikipedia.org/wiki/Yakovlev_Yak-130). RU names the system KSU-130 — [RU](https://ru.wikipedia.org/wiki/Як-130).

### Inferences
- [E] At 7,250 kg: thrust/weight 0.69 and wing loading 308 kg/m². The page's 276.4 kg/m² corresponds to about 6,500 kg.
- [E] The 165 km/h stall fits a light aircraft with flaps down: lift coefficient 1.78 at 5,500 kg, 2.35 at 7,250 kg.
- [E] Placeholder approach speed: 1.3 × 165 = 215 km/h (116 kt), then touch down near 191 km/h. The [FlightGear model](https://github.com/FGMEMBERS/Yak-130) uses 120 kt at 5° angle of attack.
- Do not copy the FlightGear flight model as Yak-130 data. Its header says it is based on Aermacchi M-346 figures and different engines.

### Gaps
- Maximum angle of attack: not on either page. From background knowledge, not sourced here: 35–40° is commonly quoted. Use 35° as a placeholder limit and tag it unverified.
- Approach speed and any drag parachute: not found.

## Cockpit layout of each aircraft

### Takeaway
Both have one HUD and three displays. Both use a centre stick and left throttle (the Yak-130 per the FlightGear model only). Yak-130 positions can be taken from the FlightGear model; J-10 dimensions must be judged from photos.

### Cited Findings
**J-10**
- [C] One HUD and three multifunction displays — [EN](https://en.wikipedia.org/wiki/Chengdu_J-10), [ZH](https://zh.wikipedia.org/wiki/歼-10). EN calls the HUD holographic and the displays LCD [S].
- [S] **Centre stick**, throttle on the left, bubble canopy — [ZH](https://zh.wikipedia.org/wiki/歼-10).

**Yak-130**
- [S] Three displays per pilot, each 15 × 20 cm, no electromechanical instruments. The HUD is in the front cockpit — [RU](https://ru.wikipedia.org/wiki/Як-130).
- [C] The displays are portrait and in one row: the [FlightGear model](https://github.com/FGMEMBERS/Yak-130) has three units, each 0.164 m wide × 0.232 m high with bezel, at 0.186 m spacing.
- [C] The canopy hinges sideways — [EN](https://en.wikipedia.org/wiki/Yakovlev_Yak-130). The FlightGear model hinges it on the right and opens it 95° [S].
- [S] Photos show a separate fixed windscreen, one long canopy with a frame between the seats, and a white zig-zag line along the canopy crown — [photo set](https://github.com/sazidshariarbaf/Bangladesh-Air-Force/tree/main/image/yak130).
- Eye position [S], from the [FlightGear model](https://github.com/FGMEMBERS/Yak-130) (a hobby model, not factory data):

| Point | Value |
|---|---|
| Front eye, aft of nose tip | 3.17 m |
| Front eye, above ground, wheels down | 2.23 m |
| Rear eye, aft of nose tip | 4.42 m |
| Rear eye, above ground, wheels down | 2.43 m |
| Front eye to display panel | 0.74 m ahead, 0.52 m below |
| Front eye to HUD unit origin | 0.78 m ahead, 0.22 m below |
| HUD unit width | 0.224 m |
| Default view | 67° field of view, pitched 20° down |

### Inferences
- [E] A 0.224 m HUD at 0.78 m spans about 16° of view. That is geometry from a hobby model, not a published field of view.
- For the J-10, start from the Yak-130 eye-to-panel distances and adjust against photos.

### Gaps
- Not found for either aircraft: HUD field of view, up-front panel layout, seat model.
- Not found for the J-10: display sizes and arrangement, one- or two-piece canopy, eye position.
- Not found for the Yak-130: stick position in text. The FlightGear model has a centre stick and a left throttle 0.36 m from the centreline.
- From background knowledge, not sourced here: the Yak-130 seat is a Zvezda K-36LT-3.5; the J-10C canopy is a fixed windscreen plus a rear-hinged section.

## Airfields usable as bases

### Takeaway
Dhaka, Tejgaon, Chattogram, Cox's Bazar and Jashore all have usable runway data and are long enough for both jets. Bogura is only 911 m in the data. Lalmonirhat has no runway data at all.

### Cited Findings
OA = [OurAirports](https://github.com/davidmegginson/ourairports-data), downloaded 25 Dec 2026. XP = [X-Plane Gateway-derived set, Aug 2026](https://github.com/WingsSimulations/wsairports-database). "Confirmed" means OA and XP agree within about 40 m; they may share an older common origin.

| Field | Runway | Length × width (m) | Elevation (m) | Status |
|---|---|---|---|---|
| VGHS Dhaka / Kurmitola | 14/32 | 3,200 × 45 | 9.1 (OA), 7.3 (XP) | [C]; elevation [X] |
| VGTJ Tejgaon | 17/35 | 2,839 × 29.9 (OA) or 45.7 (XP) | 7.3 | length [C]; width [X] |
| VGEG Chattogram | 05/23 | 2,940 × 45 | 3.7 | [C] |
| VGCB Cox's Bazar | 17/35 | 2,070 × 38.1 | 3.7 | [C] in data, probably out of date |
| VGJR Jashore | 16/34 | 2,438 × 45.7 | 6.1 | [C]; thresholds are only 2,400 m apart |
| VGBG Bogura | 12/30 | 911 × 30.5 (XP only) | 21.0 (OA), 18.0 (XP) | [S] |
| VGLM Lalmonirhat | none listed | — | 32.3 (OA) | [S], coordinates only |

- Tejgaon has displaced thresholds of 544 m (17) and 306 m (35), so 1,989 m lies between the landing thresholds — OA and XP agree.
- [S] The BAF base at Jashore is named after Matiur Rahman — [BAF site copy, GitHub](https://github.com/sazidshariarbaf/Bangladesh-Air-Force).

Ready to paste. `le` and `he` are the threshold coordinates of the lower- and higher-numbered runway ends, in decimal degrees. Lengths are in metres, headings true.

```json
[
  {"icao": "VGHS", "name": "Hazrat Shahjalal Intl / Kurmitola, Dhaka", "lat": 23.843347, "lon": 90.397783, "elev_m": 9.1, "rwy": "14/32", "length_m": 3200, "width_m": 45.1, "heading_true": 144.0, "le": [23.85503, 90.388496], "he": [23.831699, 90.406898], "displaced_le_m": 0, "displaced_he_m": 0, "status": "confirmed"},
  {"icao": "VGTJ", "name": "Tejgaon, Dhaka", "lat": 23.778507, "lon": 90.382719, "elev_m": 7.3, "rwy": "17/35", "length_m": 2839, "width_m": 29.9, "heading_true": 164.4, "le": [23.7911, 90.378998], "he": [23.766399, 90.386398], "displaced_le_m": 544, "displaced_he_m": 306, "status": "width conflicting: 29.9 vs 45.7 m"},
  {"icao": "VGEG", "name": "Shah Amanat Intl / BAF Zahurul Haque, Chattogram", "lat": 22.249599, "lon": 91.813301, "elev_m": 3.7, "rwy": "05/23", "length_m": 2940, "width_m": 45.1, "heading_true": 49.0, "le": [22.240801, 91.802696], "he": [22.2584, 91.823898], "displaced_le_m": 0, "displaced_he_m": 0, "status": "confirmed"},
  {"icao": "VGCB", "name": "Cox's Bazar", "lat": 21.457517, "lon": 91.963263, "elev_m": 3.7, "rwy": "17/35", "length_m": 2070, "width_m": 38.1, "heading_true": 169.0, "le": [21.4613, 91.961998], "he": [21.4431, 91.965698], "displaced_le_m": 0, "displaced_he_m": 0, "status": "stale risk: check for runway extension"},
  {"icao": "VGJR", "name": "Jashore / BAF Matiur Rahman", "lat": 23.1838, "lon": 89.160797, "elev_m": 6.1, "rwy": "16/34", "length_m": 2438, "width_m": 45.7, "heading_true": 157.5, "le": [23.1938, 89.156303], "he": [23.1738, 89.165298], "displaced_le_m": 0, "displaced_he_m": 0, "status": "confirmed"},
  {"icao": "VGBG", "name": "Bogura (Bogra)", "lat": 24.8668, "lon": 89.3165, "elev_m": 21.0, "rwy": "12/30", "length_m": 911, "width_m": 30.5, "heading_true": 119.9, "le": [24.868811, 89.312664], "he": [24.864714, 89.320485], "displaced_le_m": 0, "displaced_he_m": 0, "status": "single source (runway), GPLv2 dataset"},
  {"icao": "VGLM", "name": "Lalmonirhat", "lat": 25.887624, "lon": 89.431254, "elev_m": 32.3, "rwy": null, "length_m": null, "width_m": null, "status": "no runway data found; coordinates single source"}
]
```

Reserve fields, same sources and format:

| Field | Runway | Length × width (m) | Elevation (m) | Lower end lat, lon | Higher end lat, lon |
|---|---|---|---|---|---|
| VGSY Sylhet | 11/29 | 2,889 × 45.7 (OA), 3,123 (XP) | 15.2 | 24.968300, 91.853600 | 24.958099, 91.879997 |
| VGRJ Rajshahi | 17/35 | 1,829 × 30.5 | 19.5 | 24.445299, 88.614998 | 24.429100, 88.618103 |
| VGSD Saidpur | 16/34 | 1,829 × 30.5 | 38.1 | 25.767000, 88.905701 | 25.751499, 88.912102 |
| VGBR Barishal | 17/35 | 1,827 × 30.5 | 7.0 | 22.809200, 90.300201 | 22.792801, 90.302101 |

### Inferences
- [E] For Chattogram use 48.3° true, computed from the thresholds, instead of the listed 49°.
- [E] At Bogura's 911 m, the Yak-130 (550 m take-off run, 750 m landing run) has almost no margin. Treat it as a challenge strip or flyover, not a base.
- Saidpur (1,829 m) is the best northern base for mountain views, since Lalmonirhat has no runway data.
- Licences: OurAirports is public domain. The X-Plane-derived set is GPLv2, so only the Bogura runway figures here come from it. The FlightGear Yak-130 is GPLv3, so do not reuse its mesh in closed code.

### Gaps
- **Cox's Bazar runway length needs checking.** From background knowledge, not sourced here: it was extended to about 2,740 m, with a further seaward extension planned to about 3,260 m. Neither dataset shows this.
- Lalmonirhat: runway designator, length and width not found. Measure from satellite imagery.
- Bogura: any runway extension since the dataset was made is unknown.
- No official aeronautical publication (Bangladesh AIP) was checked.
