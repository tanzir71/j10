# Flight model and pilot's-seat feel for a browser jet simulator (J-10C class and Yak-130)

How this was gathered: 6 of 6 web calls used (3 searches that returned links only, 2 pages read, 1 redirect that did not load). Everything else came from cloned GitHub repositories, npm and PyPI packages, read on 25 Dec 2026. NASA TP-1538 was read as the full scan stored in a GitHub repository.
Labels: **[own test]** = result of my own model, `fdm_reference.mjs`, in this folder. **[derived]** = calculated by me from cited data. **[memory]** = background knowledge, not checked this session.
Third-party simulators were read, not run. Their claimed performance is theirs.

## 1. Flight model: what is the leanest model that still behaves correctly?

### Takeaway
Use real forces and commanded rotation. Compute lift, drag, side force, thrust, gravity and wheel loads properly, and let the fly-by-wire law set the rotation within angular-acceleration limits. This needs about 15 numbers per aircraft and no moment tables. No public aerodynamic data for the J-10 or Yak-130 was found, so fit those numbers to published performance and label them as fitted.

### Cited Findings

**The F-16 reference data**
- NASA TP-1538 is the original source: a nonlinear six-degree-of-freedom F-16 model with full coefficient tables, control laws, buffet and blackout models — [NASA TP-1538, scan in F-16_Bristol](https://github.com/duchn7/F-16_Bristol/blob/061019e/Documents/Original%20aerodynamic%20data.pdf).
- Its mass set: weight 91,188 N (20,500 lb); Ix 12,875, Iy 75,674, Iz 85,552, Ixz 1,331 kg·m²; span 9.144 m; area 27.87 m²; chord 3.45 m. Surface limits: stabilator ±25°, aileron ±21.5°, rudder ±30°, leading-edge flap 25°, speed brake 60° — [TP-1538 Table I](https://github.com/duchn7/F-16_Bristol/blob/061019e/Documents/Original%20aerodynamic%20data.pdf).
- The Stevens and Lewis version is 13 states: speed, α, β, three Euler angles, three rates, three positions, engine power — [AeroBench `code/aerobench/lowlevel/subf16_model.py`](https://github.com/stanleybak/AeroBenchVVPython/blob/94d4464/code/aerobench/lowlevel/subf16_model.py).
- Its main tables, α from −10° to 45° in 5° steps, elevator 0:

| α (deg) | −10 | −5 | 0 | 5 | 10 | 15 | 20 | 25 | 30 | 35 | 40 | 45 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Cx ([`cx.py`](https://github.com/stanleybak/AeroBenchVVPython/blob/94d4464/code/aerobench/lowlevel/cx.py)) | −.022 | −.020 | −.021 | −.004 | .032 | .094 | .128 | .130 | .154 | .161 | .155 | .138 |
| Cz ([`cz.py`](https://github.com/stanleybak/AeroBenchVVPython/blob/94d4464/code/aerobench/lowlevel/cz.py)) | .770 | .241 | −.100 | −.415 | −.731 | −1.053 | −1.355 | −1.646 | −1.917 | −2.120 | −2.248 | −2.229 |
| Cm ([`cm.py`](https://github.com/stanleybak/AeroBenchVVPython/blob/94d4464/code/aerobench/lowlevel/cm.py)) | −.046 | −.020 | −.009 | −.005 | −.006 | .010 | .006 | −.001 | .014 | .000 | −.013 | .032 |

- Full Cz = table × (1 − (β/57.3)²) − 0.19·(δe/25). Side force Cy = −0.02β + 0.021(δa/20) + 0.086(δr/30), all in degrees — [`cz.py`](https://github.com/stanleybak/AeroBenchVVPython/blob/94d4464/code/aerobench/lowlevel/cz.py), [`cy.py`](https://github.com/stanleybak/AeroBenchVVPython/blob/94d4464/code/aerobench/lowlevel/cy.py).
- Damping at α = 0: CZq −28.9, Cmq −5.23, Clp −0.443, Cnr −0.378 — [`dampp.py`](https://github.com/stanleybak/AeroBenchVVPython/blob/94d4464/code/aerobench/lowlevel/dampp.py).
- Engine lag: power P chases the command at rate 5 /s above 50% power, otherwise 0.1 to 1.0 /s depending on the gap (1.0 for gaps under 25, 0.1 for gaps over 50, linear between). Throttle 0.77 is full dry power — [`pdot.py`](https://github.com/stanleybak/AeroBenchVVPython/blob/94d4464/code/aerobench/lowlevel/pdot.py), [`rtau.py`](https://github.com/stanleybak/AeroBenchVVPython/blob/94d4464/code/aerobench/lowlevel/rtau.py), [`tgear.py`](https://github.com/stanleybak/AeroBenchVVPython/blob/94d4464/code/aerobench/lowlevel/tgear.py).
- Thrust tables cover idle, military and maximum for Mach 0 to 1.0 and 0 to 50,000 ft. Sea-level static: 1,060 / 12,680 / 20,000 lbf — [`thrust.py`](https://github.com/stanleybak/AeroBenchVVPython/blob/94d4464/code/aerobench/lowlevel/thrust.py).

**JSBSim's F-16 adds what the textbook model lacks**
- Transonic drag rise ΔCD by Mach: 0.81 → 0, 1.1 → 0.0230, 1.8 → 0.0150. Gear drag 0.027 — [`aircraft/f16/f16.xml`, CDmach and CDgear](https://github.com/JSBSim-Team/jsbsim/blob/eee3eb0/aircraft/f16/f16.xml).
- Thrust multipliers by Mach (rows) and altitude, for an engine set at 17,800 lbf dry and 29,000 lbf with afterburner — [`engine/F100-PW-229.xml`](https://github.com/JSBSim-Team/jsbsim/blob/eee3eb0/engine/F100-PW-229.xml):

| Afterburner, Mach | 0 ft | 10,000 | 20,000 | 30,000 | 40,000 | 50,000 |
|---|---|---|---|---|---|---|
| 0.0 | 1.000 | .818 | .663 | .528 | .376 | .233 |
| 0.4 | .947 | .780 | .634 | .507 | .362 | .224 |
| 0.8 | .994 | .818 | .665 | .531 | .378 | .235 |
| 1.2 | 1.125 | .922 | .746 | .594 | .422 | .261 |
| 1.6 | 1.326 | 1.081 | .870 | .687 | .486 | .301 |
| 2.0 | 1.570 | 1.309 | 1.047 | .822 | .579 | .359 |

- The F-22 file gives a simple alternative: CD0 0.0082, induced factor 0.07, the same shape of drag rise — [`aircraft/f22/f22.xml`](https://github.com/JSBSim-Team/jsbsim/blob/eee3eb0/aircraft/f22/f22.xml).

**JSBSim in the browser**
- A WebAssembly build exists: npm `@0x62/jsbsim-wasm` 1.2.4-beta.4, published 22 Feb 2026, with a TypeScript wrapper. Its README warns of early development and possible bugs — [npm package](https://www.npmjs.com/package/@0x62/jsbsim-wasm).
- Size measured from the package: 1.59 MB `.wasm` + 122 kB loader, about 515 kB gzipped [derived]. The wrapper is MIT, the engine LGPL-2.1 — [npm package](https://www.npmjs.com/package/@0x62/jsbsim-wasm).
- An older JavaScript port, `jsbsim.js` 0.0.4, dates from 2015 — [npm](https://www.npmjs.com/package/jsbsim.js).

**Closest open models to these two jets**
- J-10C class: OpenSkyFlight has an MIT-licensed Rafale, also a canard delta, with a parabolic drag polar and a performance bench. Key values: S 45.7 m², CLmax 1.7 at 32°, CD0 .023 subsonic / .044 transonic / .038 at Mach 2, k .153 subsonic / .40 at Mach 2 — [`js/constants/rafale.js`](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/js/constants/rafale.js), [`js/flight/aerodynamics.js`](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/js/flight/aerodynamics.js). Most of those are its author's calibrated estimates.
- İrtifa (repo `gokyuzu`, Apache-2.0 code) has a six-degree-of-freedom F-16C with a complete g-command law — [`src/aircraft/f16/spec.js`](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/aircraft/f16/spec.js), [`src/flight/fixedwing-fcs.js`](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/flight/fixedwing-fcs.js).
- The only Yak-130 flight model found is a FlightGear one, whose header says it is built from Aermacchi M-346 data with Honeywell F124 engines — [`Yak-130-yasim.xml`](https://github.com/FGMEMBERS/Yak-130/blob/ecc7910/Yak-130-yasim.xml). GitHub searches found no J-10 flight model.

### Equations to implement

```text
Forces (wind axes, SI)
  q̄ = ½ρV²,  L = q̄S·CL,  D = q̄S·CD,  Y = q̄S·CYβ·β   (CYβ ≈ −0.9 /rad)
  CL(α,M) = CLmax · sin(½π·α/αmax) · fM(M)      past αmax: · cos(1.4(α − αmax))
  CD = CD0(M) + k(M)·CL² + ΔCDgear + ΔCDbrake + 1.2·sin²(max(0, α − αmax))
  k = 1/(π·e·AR),  e ≈ 0.8
Thrust lapse (Mattingly low-bypass, as coded in OpenSkyFlight Engines.js)
  θ0 = (T/288.15)(1+0.2M²),  δ0 = (p/101325)(1+0.2M²)^3.5,  x = max(0, θ0−TR)/θ0
  Tdry = T0dry·δ0·(1−3.8x),  Twet = T0wet·δ0·(1−3.5x),  both × min(1, p/(p0·thin))
Ground effect on induced drag:  ×φ,  φ = K/(1+K),  K = 33(h/b)^1.5
Load factor at the seat:  n_pilot = n_cg + x_eye·q̇/g     (F-16 eye: 3.6 m ahead, 0.88 m above the CG)
```
Sources: thrust lapse — [`Engines.js`](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/js/flight/Engines.js); ground effect (47.6% less induced drag at h/b = 0.1, 23.5% at 0.25) — [`fixedwing-aero.js`](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/flight/fixedwing-aero.js); eye position derived from [`f16.xml` metrics](https://github.com/JSBSim-Team/jsbsim/blob/eee3eb0/aircraft/f16/f16.xml).

### Fitted parameters [own test]
Airframe inputs come from `aircraft_and_bases.md`. Everything else is fitted or estimated.

| Parameter | J-10C class | Yak-130 |
|---|---|---|
| Test mass, S, b | 12,400 kg, 37 m², 9.8 m | 7,250 kg, 23.52 m², 9.84 m |
| CLmax at α | 1.70 at 32° | 1.75 at 28° |
| CD0 by Mach | .8 .021 · .95 .029 · 1.05 .040 · 1.2 .0395 · 1.8 .0365 | .7 .019 · .8 .0215 · .86 .030 · .93 .052 |
| k by Mach | .9 .153 · 2.0 .40 | .7 .092 · .95 .13 |
| Thrust dry / wet | 89.17 / 144 kN | 49.04 kN / none |
| TR, thin-air limit | 1.04, .12 | 1.0, .26 |
| Gear, speed-brake ΔCD | .020, .055 | .022, .060 |

| Check | J-10C model | Published | Yak-130 model | Published |
|---|---|---|---|---|
| Top speed, sea level | Mach 1.11 (1,362 km/h) | 1.2 | 1,058 km/h | 1,060 km/h |
| Top speed, 11 km | Mach 1.84 | 1.8 | Mach 0.91 | 0.93 |
| Best climb | 275 m/s | 300 m/s | **99 m/s** | 65 m/s |
| Ceiling | 17,300 m | 17,000 m | 13,400 m | 12,500 m |
| Sustained g, 900 m at 230 m/s | 8.1 | none found | 6.9 | 7 |
| Sustained g, 3 km at 250 m/s | 7.6 | none found | 6.1 | 6 |
| Take-off run | 257 m | 350 m minimum | **294 m** | 550 m |
| Landing roll | 558 m from 141 kt | 400–650 m | 724 m from 102 kt | 750 m |
| 360° roll at 230 m/s | 1.5 s | none found | 2.4 s | 160°/s limit |
| 90% of max g after a full pull | 0.65 s | none found | 0.82 s | none found |

Published J-10 figures and most Yak-130 figures: [`aircraft_and_bases.md`, citing Wikipedia](https://en.wikipedia.org/wiki/Yakovlev_Yak-130). Yak-130 sustained g and roll rate: [FlightGlobal flight test](https://www.flightglobal.com/fixed-wing/2012/07/flight-test-yak-130-proves-versatility/).
The model costs 1.3 to 2.4 µs per step in Node 22, so 240 steps a second is negligible.

### Inferences
- The textbook F-16 aero tables have no Mach dependence at all (Mach is used only for thrust). Used alone, they give no drag rise and a wrong top speed. Add JSBSim's Mach table [derived from the code].
- Converting the F-16 table to a polar gives CD0 ≈ 0.021, k ≈ 0.11 at 5° rising to 0.15 at 15° and 0.23 at 25°, lift slope 3.58 /rad and CLmax ≈ 1.83 near 35° [derived]. The simple formulas above reproduce that shape.
- For the J-10C, aspect ratio 9.8²/37 = 2.60 with e = 0.8 gives k = 0.153, the same as the Rafale model. That makes the Rafale a fair stand-in.
- Do not ship JSBSim. The aircraft file still has to be invented, and it adds about 0.5 MB and a beta dependency. Use it offline to sanity-check numbers.
- Honest wording for the game: "Flight model fitted to published performance. Not manufacturer data."
- Licences: AeroBench is GPL-3, the JSBSim F-16 file and FlightGear F-16 are GPL. Take numbers from TP-1538 (US government report) and write fresh code. OpenSkyFlight, Tailfin and Cayley are MIT; İrtifa's code is Apache-2.0 but its assets are non-commercial.
- Treat the J-10's Mach 1.2 / 1.8 limits as placards with a warning tone. One thrust and drag set would not meet both exactly.

### Gaps
- No wind-tunnel data, inertia, or drag polar for either jet was found. The J-10 search returned specification pages only, and I did not search Chinese or Russian papers.
- J-10 and Yak-130 inertias in my file are scaled guesses.
- The Yak-130 model climbs too well and takes off too short. Published climb and sustained-g figures do not fit a single thrust and drag set at one weight, so I favoured turn performance. The FlightGlobal text also gives rotation about 12 s after brake release but roughly 800 m of roll, which cannot both be true at 105 kt.
- I did not run JSBSim's WebAssembly build or the Rafale bench, so neither is verified here.

## 2. Fly-by-wire feel

### Takeaway
Stick back asks for g, stick sideways asks for roll rate, and a released stick holds the flight path. The angle-of-attack limiter trims the g demand progressively instead of hitting a wall. NASA published the exact F-16 numbers.

### Cited Findings

**F-16 laws** — all from [TP-1538 Appendix A, pp. 34–35](https://github.com/duchn7/F-16_Bristol/blob/061019e/Documents/Original%20aerodynamic%20data.pdf)
- Pitch: the pilot commands normal acceleration. Washed-out pitch rate and filtered g are fed back, with a forward integrator.
- AoA limiter: the g limit falls by 0.322 g per degree from 15° to 20.4°, then 1.322 g per degree above that. The result is about 25° in 1 g flight.
- Roll: roll-rate command up to 308°/s. Above 29° α the pilot loses roll control and an anti-spin mode takes over.
- Rudder: pilot input fades to zero between 20° and 30° α. The yaw damper uses r − pα. Aileron-rudder interconnect gain is 0.075 per degree of α at low speed.
- Actuators: first-order lag 0.0495 s. Rate limits: stabilator 60°/s, aileron 80°/s, rudder 120°/s.
- Leading-edge flap: δ = 1.38·(2s+7.25)/(s+7.25)·α − 9.05·q̄/p + 1.45, lag 0.136 s, 25°/s, maximum 25°. Animate the slats with this.

**Stick gradients (F-16 force stick)**, from FlightGear's F-16, which cites report AD-A189-675 — [`Systems/jsb-controls.xml`](https://github.com/NikolaiVChr/f16/blob/7c320fd/Systems/jsb-controls.xml)
- Pitch: nothing below 1.75 lbf, 0.44 g at 6 lbf, 10.86 g at 32 lbf, clipped near 8 to 8.3 g.
- Roll: nothing below 1 lbf, 20°/s at 5, 80°/s at 9, 324°/s at 17.57 lbf.
- Minimum g limit falls from −1 at 34 psf dynamic pressure to −4 at 184 psf.
- Gear down: roll limited to 167°/s.

**Yak-130**, from a published flight test — [FlightGlobal, 2012](https://www.flightglobal.com/fixed-wing/2012/07/flight-test-yak-130-proves-versatility/)
- Four-channel digital system. A g-demand law works above 550 km/h, blending into an AoA-demand law below.
- First AoA limiter 25° with an audio warning; a 35° setting exists for advanced training.
- +8/−3 g. Roll limited to 160°/s by the Russian air force.
- Slats, flaps and trim are automatic; landing flap and speed brake are manual. Selectable light, medium and heavy handling.

**Other limits to calibrate against**
- Rafale model: +9/−3.2 g, 29° α, 270°/s; pitch response 4 rad/s with damping 0.75; roll time constant 0.12 s; full roll rate above 12 kPa dynamic pressure, scaled by its square root below — [`rafale.js`](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/js/constants/rafale.js).
- İrtifa F-16: AoA gain 2.0 (×2.2 at small α), pitch-rate gain 7, roll gain 8, pitch rate capped at 0.6 rad/s, 100°/s roll with gear down — [`spec.js`](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/aircraft/f16/spec.js).

**Input shaping used by open simulators**

| Input | OpenSkyFlight | İrtifa | Tailfin |
|---|---|---|---|
| Stick dead zone | 0.15 | 0.12 | 0.12 |
| Curve | power 1.6 | 0.35x + 0.65x³ | linear |
| Trigger dead zone | 0.05 | — | 0.04 |
| Held key | 0.7 of full stick, 0.3 s build-up | ramps 1.6/s pitch, 1.8/s roll; release 7/s; reverse 10/s | rate builds from 38% to 100% |
| Mouse | aim circle flown by an "instructor" | — | look only |

Sources: [`controls.js`](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/js/constants/controls.js) and [`SimulatedFlight.js`](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/js/flight/SimulatedFlight.js); [`input.js`](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/flight/input.js); [`gamepad-input.ts`](https://github.com/felixpy/tailfin/blob/c9e70a3/src/simulation/gamepad-input.ts) and [`attitude-axis.ts`](https://github.com/felixpy/tailfin/blob/c9e70a3/src/simulation/attitude-axis.ts).
- Mouse instructor constants: within 8° of the aim, fly upright and bank 10 rad per rad of side error up to 60°; beyond 20°, roll the aim above the canopy and pull. Gains: roll 1.6 with 0.15 damping, pitch 6 with 1.6 damping — [`MouseAim.js`](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/js/flight/MouseAim.js).
- Throttle: lever moves 0.45 of its travel per second, stops at the military detent, and needs a fresh press to enter afterburner — [`input.js`](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/flight/input.js).

### Control law to implement

```text
every fixed step (120 Hz; interpolate the drawn pose)
  n0    = cosγ / cosφ                          neutral stick, bank compensated to 60°, fading to 0 at 90°
  n0   += clamp(0.6·(γhold − γ)·V/g, −1, 1)·cosφ      γhold captured when the stick is released
  ncmd  = n0 + s·(nmax − n0)   for s ≥ 0;     n0 + s·(n0 − nmin)   for s < 0
  αcmd  = α that gives CL = ncmd·W/(q̄S)       closed form: (2αmax/π)·asin(CL/(CLmax·fM))
  αcmd  = αs + (αlim − αs)·tanh((αcmd − αs)/(αlim − αs))   above αs = αlim − 8°
  αref'' = ω²(αcmd − αref) − 2ζω·αref'         ω = 4 (J-10C), 3.2 (Yak-130), ζ = 0.75
  ω⃗     = path turn rate + p·v̂ + [αref' + 6(αref − α)]·right + 3(βcmd − β)·up
  p'    = (s_roll·pmax·clamp(√(q̄/q̄roll), .2, 1)·(1 − .75·clamp((α−15°)/20°,0,1)) − p)/τroll
  limit angular acceleration: pitch 4, yaw 2, roll 14 rad/s²; scale by clamp(q̄/1500, 0, 1)
```
Rolling about the velocity vector v̂, with β held at zero, is the turn coordination. No separate rudder mixing is needed.

| Limit | J-10C class | Yak-130 |
|---|---|---|
| g | +9 / −3 | +8 / −3 |
| AoA | 26° (placeholder) | 25°, option 35° |
| Roll rate | 270°/s (placeholder) | 160°/s |
| Gear down | cap roll at 100–167°/s | cap roll at 100°/s |

### Inferences
- **C\*** blends g and pitch rate: C* = n + (Vco/g)·q, with Vco ≈ 122 m/s, so Vco/g ≈ 12.4 s and pitch rate dominates below about 240 kt [memory]. For this game the g law above is enough. When the gear is down, command pitch rate instead (about 8°/s at full stick).
- The one open C* code found, TensorAeroSpace, uses n + (V/122.6)·q — [`ref_models.py`](https://github.com/TensorAeroSpace/TensorAeroSpace/blob/c4def9b/tensoraerospace/agent/aidi/ref_models.py). That does not match the textbook form as I remember it. Do not copy it unchecked.
- The real F-16 roll gradient is close to a square law: x² gives 0.08 and 0.26 of full rate where the table has 0.06 and 0.25 [derived].
- Suggested curves: gamepad roll = dead zone 0.12, then 0.35x + 0.65x³; gamepad pitch = 0.5x + 0.5x³; keyboard = ramps, not a step; mouse = aim circle.
- My model held altitude within 16 m over 20 s hands-off at 45° of bank, peaked at 9.0 g and 8.05 g, and stayed inside its AoA limit [own test]. That is what auto-trim should feel like.

### Gaps
- No published AoA limit or roll rate for the J-10C was found. 26° sits between the F-16's 25° and the Rafale's 29°.
- MIL-F-8785C, MIL-STD-1797 and C* documents were not opened. Only MIL-F-8785C turbulence values were seen, as quoted in JSBSim.

## 3. Pilot's view: HUD, field of view, canopy, head motion

### Takeaway
Draw the HUD as directions at infinity through the game camera, never as linear pixels per degree. Clip it to the glass. A screen cannot show a pilot's field of view at true size, so use about 60° vertical with a zoom key.

### Cited Findings

**HUD field of view**
- F-16C: 25° total, 20° × 13.5° seen at once. F-16A: 20° total, 13.4° × 9° — [comments in FlightGear F-16 `HUD_main.nas`](https://github.com/NikolaiVChr/f16/blob/7c320fd/Nasal/HUD/HUD_main.nas), which gives no source.
- Rafale: 30° × 20° total, attributed to Flight International — [OpenSkyFlight cockpit study](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/docs/cockpit-rafale.md).
- Yak-130: shares its HUD with MiG-29 and Su-27 systems. The test pilot recommended a wider one. Three 6 × 8 inch displays — [FlightGlobal](https://www.flightglobal.com/fixed-wing/2012/07/flight-test-yak-130-proves-versatility/).

**Symbology**
- Pitch ladder: rungs every 5°, solid above the horizon, dashed below, numbers at both ends, end ticks pointing to the horizon. Rungs below the horizon bend from 8° to 45° as the dive steepens, per a US manual cited in the code. There is a dashed line at −2.5° for the approach — [`HUD_main.nas`](https://github.com/NikolaiVChr/f16/blob/7c320fd/Nasal/HUD/HUD_main.nas).
- AoA bracket on approach: top 11°, bottom 15°, best 13° — [`f16-help.xml`](https://github.com/NikolaiVChr/f16/blob/7c320fd/Systems/f16-help.xml).
- Rafale layout: speed at left with Mach below it (shown from Mach 0.4), altitude at right, AoA left, g right, heading tape on top with a line for heading and a triangle for track, thrust chevrons beside the flight path marker — [cockpit study](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/docs/cockpit-rafale.md), rated secondary or simulator-derived there.
- The same study describes the middle display as also focused at infinity, so it slides like a window when the head moves.

**View geometry**
- F-16 eye point: 0.86 m up, default view pitched 15° down, 68.5° field of view in FlightGear — [`f16-base.xml`](https://github.com/NikolaiVChr/f16/blob/7c320fd/f16-base.xml). Tailfin cockpits use 60° to 69° vertical — [`camera-profiles.ts`](https://github.com/felixpy/tailfin/blob/c9e70a3/src/config/camera-profiles.ts). İrtifa allows 22° to 100° vertical and starts at 100° — [`camera.js`](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/ui/camera.js).
- Rafale seat recline 29° — [cockpit study](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/docs/cockpit-rafale.md). Yak-130 lateral view about 320° — [FlightGlobal](https://www.flightglobal.com/fixed-wing/2012/07/flight-test-yak-130-proves-versatility/).

**Head motion**, from İrtifa's cockpit camera — [`src/ui/camera.js`](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/ui/camera.js)
- Target offset: down 11 mm per extra g (limits −75 to +35 mm), sideways 3.5 mm and fore-aft 4 mm per m/s².
- Spring: natural frequency 10 rad/s, damping 0.55, stepped at 120 Hz.
- View drops 0.0045 rad per extra g. The neck pivot is 10 cm behind the eyes. Looking far back leans the head 11 cm.
- Shake at full strength: about 0.0026 rad pitch, 0.0018 yaw, 0.0022 roll, 3 to 4 mm of movement.

**Canopy glass**, from Tailfin — [`glazing.ts`](https://github.com/felixpy/tailfin/blob/c9e70a3/src/aircraft/glazing.ts): reflected sky × (0.091 + 0.69(1 − cosθ)⁵), tint (0.78, 0.945, 1.0), faded out for downward reflections, plus a faint warm cabin glow.

### Drawing recipe

```js
// Direction at infinity to canvas pixels. Subtracting no position is what makes it collimated.
const _d = new THREE.Vector3(), _q = new THREE.Quaternion();
function hudXY(dirWorld, cam, w, h) {
  _d.copy(dirWorld).applyQuaternion(_q.copy(cam.quaternion).invert());
  if (_d.z > -1e-3) return null;                                   // behind the eye
  const f = (h / 2) / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  return [w / 2 + (f * _d.x) / -_d.z, h / 2 - (f * _d.y) / -_d.z];
}
```
- Flight path marker: `hudXY(velocity.normalize())`. In wind, use ground velocity.
- Gun-cross or waterline: the body −Z axis.
- Rung at pitch θ: `cosθ·h + sinθ·up`, where h is the level heading direction. Offset both ends sideways by ±2° to ±7°.
- Horizon at altitude h dips below the 0° line by √(2h/R): 3.2° at 10 km. Leave the HUD line at 0°; the mismatch is real [derived].
- Clip to the glass with a stencil mask, or a canvas clip polygon from the projected glass corners. Head movement then hides symbols at the edges without shifting them.

### Inferences
- A linear pixels-per-degree HUD is wrong by 9 to 10% near the centre at 55° to 60°. At 60° vertical and 1080 pixels, the centre scale is 16.3 px/deg, not 18.0. A symbol at 10° belongs at 165 px, not 180 [derived].
- True-size vertical field of view is about 28° for a 24-inch monitor at 60 cm and 21° for a 13.6-inch laptop at 50 cm [derived]. Default to 60° vertical (91.5° horizontal at 16:9), with a hold-to-zoom of about 28° for runway and mountain views.
- Suggested HUD glass: 25° × 20° for the J-10C class, 20° × 14° for the Yak-130. These are my picks.
- HUD colour: thin additive green lines, 1.5 to 2 px, no glow. Refresh every frame, since any lag against the horizon is obvious.
- For sun glare, use HDR, bloom only from the sun and glints, slow exposure adaptation, and faint canopy scratches lit near the sun. OpenSkyFlight limits bloom this way — [README](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/README.md).

### Gaps
- MIL-STD-1787 was not opened. No official HUD figure for the J-10C or Yak-130 was found.
- The HUD snippet was checked by hand, not run.

## 4. Body and environment cues

### Takeaway
NASA's 1979 simulator already solved this simply: dim the scene from 5 g with a log-time rule, and shake from 6° AoA. In Bangladesh's humid air, wing vapour should appear in ordinary turns, but contrails need about 38,000 ft or more.

### Cited Findings

**g and vision**
- NASA rule: grey-out builds above 5 g and recovers below it. Time to blackout is log-linear in g: 300 s at 5 g, 10 s at 9 g, with tunnel vision in between — [TP-1538 Appendix C, p. 41](https://github.com/duchn7/F-16_Bristol/blob/061019e/Documents/Original%20aerodynamic%20data.pdf). As a formula: t = 300·(5/g)^5.79 [derived].

| g | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|
| Seconds to blackout | 300 | 104 | 43 | 20 | 10 |

- Unprotected people at about 1 g/s onset: grey-out 4.1 ± 0.7 g, blackout 4.7 ± 0.8 g, unconsciousness 5.4 ± 0.9 g. Average unconsciousness is 15 s, then 5 to 15 s of confusion — [FAA AC 91-61](https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC%2091-61.pdf).
- Negative g: discomfort at −1, blurred vision at −2 to −3, −5 g for 5 s is near the limit — [FAA AC 91-61](https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC%2091-61.pdf).
- FlightGear's F-16 adds red-out: 45 s at −2 g, 7.5 s at −4 g. Recovery takes 7 to 15 s — [`blackout.nas`](https://github.com/NikolaiVChr/f16/blob/7c320fd/Nasal/blackout.nas).

**Buffet**
- Buffet strength by AoA, read from the figure: 0 at 6°, 0.02 g rms at 15° (stated onset), 0.05 at 22.5°, 0.075 at 28°, 0.10 from 36° — [TP-1538 Fig. 67](https://github.com/duchn7/F-16_Bristol/blob/061019e/Documents/Original%20aerodynamic%20data.pdf).
- Yak-130: buffet limits turning to about 4.5 g at 600 km/h and 5,000 m. Full flap causes minor buffet — [FlightGlobal](https://www.flightglobal.com/fixed-wing/2012/07/flight-test-yak-130-proves-versatility/).
- İrtifa adds transonic buffet at up to 25% strength between Mach 0.93 and 1.15 — [`fixedwing.js`](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/flight/fixedwing.js).

**Turbulence (Dryden, MIL-F-8785C, as coded in JSBSim)** — [`FGWinds.cpp`](https://github.com/JSBSim-Team/jsbsim/blob/eee3eb0/src/models/atmosphere/FGWinds.cpp)

```text
h in feet, V in ft/s, ν = unit normal random, dt = step
below 1,000 ft:  Lu = h/(0.177+0.000823h)^1.2,  Lw = h,  σw = 0.1·W20,  σu = σw/(0.177+0.000823h)^0.4
above 2,000 ft:  Lu = Lw = 1750,  σu = σw = table below      (blend between 1,000 and 2,000)
u ← (1 − dt·V/Lu)·u  + σu·√(2dt·V/Lu)·ν
v ← (1 − 2dt·V/Lu)·v + σu·√(4dt·V/Lu)·ν        w ← same with Lw, σw
roll gust: σp = 1.9σw/√(Lw·b),  Lp = √(Lw·b)/2.6
```

| σ (ft/s) by altitude | 1,750 ft | 3,750 | 7,500 | 15,000 | 25,000 | 35,000 | 45,000 |
|---|---|---|---|---|---|---|---|
| Curve 3 | 6.9 | 7.4 | 6.7 | 4.6 | 2.7 | 0.4 | 0 |
| Curve 4 | 9.6 | 10.6 | 10.1 | 8.0 | 6.6 | 5.0 | 4.2 |
| Curve 5 | 13.0 | 16.0 | 15.1 | 11.6 | 9.7 | 8.1 | 8.2 |

- Simpler high-altitude settings: light 1.5, moderate 3, severe 6 m/s. Wind grows with height to the power 1/7 up to 300 m — [`weather.js`](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/flight/weather.js).

**Contrails**
- Threshold formula: G = 1.2232·1004·p / (0.622·43×10⁶·(1−η)); Tcrit(°C) = −46.46 + 9.43·ln(G−0.053) + 0.72·ln²(G−0.053), p in Pa — [OpenAP 2.6.2 `contrail.py`](https://pypi.org/project/openap/), citing Schumann 1996.
- Applied to two reference atmospheres, efficiency 0.3 [derived]; tropical profile from [pyrtlib](https://pypi.org/project/pyrtlib/):

| Relative humidity (water) | 30% | 60% | 90% |
|---|---|---|---|
| Tropical (Bangladesh, most of the year) | 40,800 ft | 39,800 ft | 38,000 ft |
| Standard atmosphere | 32,600 ft | 31,600 ft | 29,700 ft |

- A one-line version: colder than −38 °C and humidity above 60% — [FlightGear F-16 `trail.xml`](https://github.com/NikolaiVChr/f16/blob/7c320fd/Models/Effects/contrail/trail.xml).

**Wing vapour**
- FlightGear's trigger: humidity over 50%, above 0 °C, AoA over 9°, over 160 kt, pressure over 22 inHg — [`Models/F-16.xml`](https://github.com/NikolaiVChr/f16/blob/7c320fd/Models/F-16.xml).

**Sound in the cockpit** — İrtifa's working curves, [`common.js`](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/audio/profiles/common.js), [`f16.js`](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/audio/profiles/f16.js), [`fighter.js`](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/audio/profiles/fighter.js)

| Layer | Source | Control |
|---|---|---|
| Airflow | noise, low-pass at 2500 + 30·IAS Hz | gain min(2.2, (IAS/150)^1.5), IAS in m/s; +60% near Mach 0.94–1.0; −45% above Mach 1.3; +80% at high AoA |
| Buffet | low rumble | buffet level, Mach 0.86–1.06, and 4.5 to 8.5 g |
| Engine | roar and shaft tones | low-pass 1,500 Hz through the canopy; shaft tones 10 dB down, roar 12 dB down |
| Air conditioning | steady hiss | 0.75 + 0.25·power, −13 dB |
| Breathing | mask loop | louder and up to 45% faster between 2 and 8 g, −27 dB |
| Wheels | rumble | gain 0.35 to 1.2 over 0 to 80 m/s; low-pass 500 + 60·speed |

- Fully synthesised engine: fan 900 + 2900·n Hz, compressor 1500 + 5200·n Hz (n = shaft speed 0.6 to 1), roar low-pass 250 + 1700·power + 1500·afterburner, whole engine low-passed at 900 Hz in the cockpit — [`EngineSound.js`](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/js/audio/EngineSound.js).

### Inferences
- Vision state: `grey += dt / (300·(5/g)^5.79)` when g ≥ 5, else recover over 7 to 15 s. Draw it as desaturation first, then a shrinking vignette, then dimming, and fade the sound at the end. Keep the HUD centre visible longest.
- NASA's rule assumes an anti-g suit. For an unprotected mode, use the FAA numbers.
- Vapour physics [derived]: local pressure ratio r = 1 + 0.7M²Cp, local temperature T·r^0.286, cloud forms when RH·es(T)·r ≥ es(T·r^0.286).

| Air | Suction needed (Cp) at Mach 0.3 | 0.5 | 0.7 | 0.85 |
|---|---|---|---|---|
| 30 °C, 80% (monsoon) | −0.86 | −0.31 | −0.16 | −0.11 |
| 30 °C, 65% | −1.6 | −0.58 | −0.30 | −0.20 |
| 10 °C, 40% (winter) | −2.9 | −1.0 | −0.53 | −0.36 |

- Approximate wing suction as Cp ≈ −0.7·CL and vortex cores as −3·CL (my estimate). So low over the delta in monsoon, about 3 g at 330 kt already shows vapour. In dry winter air it needs a hard pull.
- Real buffet moves the head by well under 1 mm (0.05 g at 8 Hz is 0.27 mm) [derived]. Convey it through sound, blurred panels and 0.1 to 0.15° of camera jitter, not big camera shake.
- Layer order for realism: airflow noise should drown the engine above about 400 kt. This is a judgement, not a measurement.

### Gaps
- No measured cockpit noise levels were found.
- Buffet frequencies are not given in the TP-1538 text beyond "three structural modes". Use 6 to 15 Hz as a starting range; JSBSim's P-51 uses those values — [`alpha-buffet.xml`](https://github.com/JSBSim-Team/jsbsim/blob/eee3eb0/aircraft/p51d/Systems/alpha-buffet.xml).
- The effects of seat angle and of going from negative to positive g were not covered by the FAA text.

## 5. Take-off and landing

### Takeaway
Fly the approach by angle of attack, not speed: 13° for the J-10C class and 10° for the Yak-130. Three spring-and-damper legs with a shared friction limit are enough for believable ground handling.

### Cited Findings
- Yak-130: rotate at 103–108 kt, then climb at 20–25°. Gear up before 400 km/h. Circuit speeds: 300 km/h downwind, 270 base, 250 final, then 10° AoA for landing. Landing speed 103 kt. Crosswind limit 30 kt — [FlightGlobal](https://www.flightglobal.com/fixed-wing/2012/07/flight-test-yak-130-proves-versatility/).
- F-16 approach speed by weight: 17,000 lb 125 kt, 20,000 lb 136, 25,000 lb 152, 30,000 lb 167, 35,000 lb 180, cited there to a Greek air force manual — [`jsb-misc.xml`](https://github.com/NikolaiVChr/f16/blob/7c320fd/Systems/jsb-misc.xml).
- F-16: 13° best approach AoA, rotation about 150 kt when light — [`f16-help.xml`](https://github.com/NikolaiVChr/f16/blob/7c320fd/Systems/f16-help.xml).
- Rafale targets used by OpenSkyFlight: 125 kt at 16° and 15 t; 400 m take-off run; 450 m landing roll without a parachute; 3 m/s maximum touchdown sink — [`benchmarks.js`](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/js/flight/benchmarks.js), [`rafale.js`](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/js/constants/rafale.js).
- İrtifa's automatic flare: starts at 9 m, targets 1.0 m/s sink — [`spec.js`](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/aircraft/f16/spec.js).
- Lift increase near the ground, F-16: 1.12 at h/b 0.1, 1.105 at 0.3, 1.03 at 0.5, 1.0 at 1.0 — [`f16.xml`, kCLge](https://github.com/JSBSim-Team/jsbsim/blob/eee3eb0/aircraft/f16/f16.xml).

**Wheels**

| Item | Value | Source |
|---|---|---|
| F-16 main leg | 37,500 lbf/ft spring, 7,500 lbf·s/ft damping | [`f16.xml`](https://github.com/JSBSim-Team/jsbsim/blob/eee3eb0/aircraft/f16/f16.xml) |
| F-16 nose leg | 17,250 and 4,250 | same |
| Friction | 0.8 static, 0.5 sliding, 0.02 rolling | same |
| Rafale legs | main 430 kN/m, 50 kN·s/m; nose 220 and 20; travel 0.3 m | [`rafale.js`](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/js/constants/rafale.js) |
| Nose steering (F-16) | 80° at 10 ft/s, 15° at 50, 2° at 150 | [`f16.xml`](https://github.com/JSBSim-Team/jsbsim/blob/eee3eb0/aircraft/f16/f16.xml) |
| Tyre side force | μ·sin(2.8·atan(B − 1.03(B − atan B))), B = 0.06 × slip in degrees | [`FGLGear.cpp`](https://github.com/JSBSim-Team/jsbsim/blob/eee3eb0/src/models/FGLGear.cpp) |
| Lean tyre option | force builds linearly to 0.3 m/s side slip, total capped at 0.8 × load | [`GearContact.js`](https://github.com/jeanjerome/OpenSkyFlight/blob/d4d2fc9/js/flight/GearContact.js) |
| Gear travel time | 5 s | [`f16.xml`](https://github.com/JSBSim-Team/jsbsim/blob/eee3eb0/aircraft/f16/f16.xml) |

### Recipe

| Phase | J-10C class (estimates) | Yak-130 |
|---|---|---|
| Rotate | 130 kt, full afterburner | 105 kt |
| Climb-out | 10–12° AoA | 20–25° pitch path, 90% power |
| Final | 13° AoA, about 125–140 kt light, 2.5–3° path | 250 km/h, then 10° AoA |
| Flare | from about 9 m, sink to under 1 m/s | same |
| Rollout | hold the nose up to about 100 kt, then wheel brakes | same, speed brake out |
| Hard landing | over 3 m/s damage warning | same |

- Below 60 kt, steer with the nose wheel. Above it, use rudder and weathercock stability.
- Crosswind: keep the crab on final, then squeeze rudder at the flare. Wind acts on air-relative velocity only; wheels use ground velocity.
- On touchdown: tyre chirp, one damped jolt from the vertical speed, then rumble rising with ground speed.
- Choose leg stiffness as k = load/0.12 m and damping about 0.7 of critical. İrtifa uses 0.12 m static compression and 0.75 — [`spec.js`](https://github.com/erendikmenn/gokyuzu/blob/649374c/src/aircraft/f16/spec.js).

### Inferences
- With 30% fuel, my models give 141 kt at 10° and 125 kt at 13° for the J-10C class, and 102 kt at 10° for the Yak-130 [own test]. The Yak figure agrees with the published 103 kt landing speed.
- My reference file uses a one-strut wheel model for the runs only. The game needs the three-leg version with moments.

### Gaps
- No approach AoA, rotation speed or parachute procedure for the J-10C was found.
- Flare and crosswind handling were not tested in my model.

## 6. What existing browser simulators do well and badly

### Takeaway
Scenery and reach are solved; the sensation of being in a jet is not. None of the four open simulators I searched implements grey-out, and GeoFS needs a community add-on for it.

### Cited Findings

| Simulator | Good | Weak |
|---|---|---|
| [GeoFS](https://github.com/NVB9ALT/Realism-pack.) (judged from add-ons) | large add-on community | players added g blackout, fighter vapour, propwash, true-versus-indicated speed choice, clickable cockpits and HUD fixes |
| [Tailfin](https://github.com/felixpy/tailfin) (MIT, Three.js, WebGPU) | world scenery, weather, photo tools | states it does not simulate take-off, landing, crashes or spins; not for training |
| [İrtifa](https://github.com/erendikmenn/gokyuzu) (Apache-2.0 code) | F-16 and F-22 laws, layered audio, conformal F-22 HUD, Dryden turbulence, phones | first flight downloads about 50–130 MB; its default F-16 HUD scale is noted as compressed and non-conformal |
| [OpenSkyFlight](https://github.com/jeanjerome/OpenSkyFlight) (MIT) | Rafale force model, mouse aim, automatic checks against published figures | no wind in the flight model |
| [Cayley](https://github.com/lauramionel/cayley-flight-simulator) (MIT) | 40-strip wing, 240 steps/s, publishes its misses: 213 of 223 checks pass | light aircraft and gliders only |

- The GeoFS add-on starts blackout only above 9 g, in cockpit view — [Realism-pack README](https://github.com/NVB9ALT/Realism-pack./blob/fdffa5f/README.md). That is far later than NASA's or the FAA's figures above.
- İrtifa's own audit found that its ground effect had been 2 to 4 times too strong and that thrust did not fall above its table — [`fizik-denetimi.md`](https://github.com/erendikmenn/gokyuzu/blob/649374c/docs/flight/fizik-denetimi.md). Both are easy mistakes to repeat.

### Inferences
- Copy Cayley's and OpenSkyFlight's habit: a script that flies the aircraft and prints model versus published figures, misses included.
- Lean priority order for realism per hour of work:
  1. g and roll-rate law with flight-path hold
  2. conformal HUD
  3. airflow and engine sound against speed
  4. head spring and grey-out
  5. AoA buffet
  6. wing vapour
  7. turbulence near the ground
  8. three-leg gear
  9. contrails

### Gaps
- I did not fly GeoFS or any other simulator, and no web calls were left for reviews. The GeoFS row is indirect evidence from add-ons that date from 2024 to 2026; current versions may differ.
- The grey-out check was a text search of source code, not play testing.
