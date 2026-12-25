# Status

Play it: https://tanzir71.github.io/shongkhochil/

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

## Next

Milestone 2, ground worth flying low over.
