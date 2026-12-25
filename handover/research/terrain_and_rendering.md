# Terrain, imagery and rendering for a browser jet simulator over Bangladesh and surrounding Asia

Checked 25-26 December 2026. "Own test" means a request or build run for these notes, not a published source. Own tests: HTTP requests with an `Origin: https://example.github.io` header, tile decoding, and a headless Chromium build (software GPU, 1280x720). Files are in the `img/` folder beside this note: `smoke_test_main.js` (working page source), `line_of_sight.py`, and screenshots `rangpur.png`, `dhaka_post.png`, `everest_zoom.png`, `coxs.png`, `clouds_low.png`, `cmp.png` (imagery comparison).

## 1. Which elevation tiles work straight from a static page?

### Takeaway
Use Mapterhorn terrain first (Copernicus 30 m, no key, open CORS, no rate limit stated). Fall back to AWS Terrain Tiles (same Terrarium encoding, still online). Raw Copernicus files and Cesium World Terrain are not suitable for this static page.

### Cited Findings

| Source | URL pattern | Key | CORS (own test) | Max zoom here | Tile | Licence / cost |
|---|---|---|---|---|---|---|
| **Mapterhorn terrain (use this)** | `https://tiles.mapterhorn.com/{z}/{x}/{y}.webp` | None | `*` | 12 (z13 gives 404 at all 16 test points) | 512 px lossless WebP, Terrarium | Free; Copernicus notice needed |
| **AWS / Mapzen Terrain Tiles (fallback)** | `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png` | None | `*` | 15 (z16 gives 404) | 256 px PNG, Terrarium | Free; attribution list needed |
| Copernicus GLO-30 raw files | `https://copernicus-dem-30m.s3.amazonaws.com/...tif` | None | **No CORS header returned** | n/a | About 40-50 MB GeoTIFF per degree | Free; offline baking only |
| Cesium World Terrain | through Cesium ion | Access token (not confirmed on the pricing page) | not tested | not tested | Quantized mesh | Free plan is evaluation only |

- Mapterhorn publishes Terrarium-encoded lossless WebP tiles, 512 px wide, from a single-tile endpoint with Cloudflare providing storage and bandwidth — [Mapterhorn data access page source](https://github.com/mapterhorn/mapterhorn/blob/main/website/data-access/index.html)
- Its FAQ allows commercial and non-commercial use of the endpoint, allows caching and self-hosting, and says there is currently no rate limit; bulk users are asked to take PMTiles extracts — [Mapterhorn FAQ source](https://github.com/mapterhorn/mapterhorn/blob/main/website/faq/index.html)
- Crediting Mapterhorn is requested, not required; the underlying sources do need credit — [Mapterhorn FAQ source](https://github.com/mapterhorn/mapterhorn/blob/main/website/faq/index.html)
- The source list has no national dataset for Bangladesh, India, Nepal, Myanmar, Thailand, Malaysia, Indonesia or Sri Lanka, so this region uses Copernicus GLO-30 at 30 m — [Mapterhorn source catalogue](https://github.com/mapterhorn/mapterhorn/tree/main/source-catalog), [GLO-30 metadata](https://github.com/mapterhorn/mapterhorn/blob/main/source-catalog/glo30/metadata.json)
- Required notice for adapted Copernicus elevation (exact wording from the licence): "produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved". Article 6(c) also asks for this liability sentence: "The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30" — [licence PDF in the Mapterhorn repo](https://github.com/mapterhorn/mapterhorn/blob/main/source-catalog/glo30/LICENSE.pdf)
- Mapterhorn recommends moving from the AWS tiles by swapping the URL and setting tile size 512 instead of 256; the encoding stays the same — [Mapterhorn README](https://github.com/mapterhorn/mapterhorn#migrate-from-aws-elevation-tiles-tilezen-joerd)
- Terrarium decode: `height = R * 256 + G + B / 256 - 32768` metres — [Joerd formats](https://github.com/tilezen/joerd/blob/master/docs/formats.md), [3DTilesRenderer source](https://github.com/NASA-AMMOS/3DTilesRendererJS/blob/master/src/three/plugins/images/terrain-rgb/TerrariumMeshPlugin.js)
- AWS tiles go to zoom 15 but land data here is SRTM (nominally 30 m, about zoom 12) and sea floor is ETOPO1 (nominally 2.5 km) — [Joerd data sources](https://github.com/tilezen/joerd/blob/master/docs/data-sources.md)
- The AWS docs say the S3 endpoint is meant for traffic from inside Amazon and has no CDN in front — [Joerd use-service](https://github.com/tilezen/joerd/blob/master/docs/use-service.md)
- AWS dataset is still in the open data registry, with a second bucket in the EU region — [registry entry](https://github.com/awslabs/open-data-registry/blob/main/datasets/terrain-tiles.yaml). The Joerd repo's last commit was November 2017 (own check of the git log); sampled tiles carry a 2017 modified date.
- AWS credit text relevant to this region (from the required list): "Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration" and "...global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey" — [Joerd attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
- GLO-30 Public has no ocean tiles (assume zero height), and a few countries' tiles are withheld — [registry entry](https://github.com/awslabs/open-data-registry/blob/main/datasets/copernicus-dem.yaml)
- Cesium ion's free Community plan is labelled evaluation only and individual use only, with 15 GB of streaming a month; Commercial is $149 a month — [Cesium ion pricing](https://cesium.com/platform/cesium-ion/pricing/)
- Own test, quality over Dhaka at z12: Mapterhorn heights ran 0 to 30.5 m; AWS ran **-63** to 36 m, so AWS has pits in flat Bangladesh.
- Own test, zoom 12 pixel size: 19.1 m at the equator, 17.5 m at Dhaka's latitude.
- **Trap (own test):** Mapterhorn returns HTTP 404 with a text body for open-sea tiles. 3DTilesRenderer then logs "The source image could not be decoded" and drops the tile. Returning a flat zero-height tile (RGB 128,0,0) for 404s fixed it; the code is in `smoke_test_main.js`. AWS serves real zero tiles at sea.

### Inferences
- Mapterhorn is best on quality; AWS is best on longevity and sea coverage. Keep the URL in a config value and switch if Mapterhorn fails.
- Neither endpoint carries an uptime promise that I found. For safety, bake a low-zoom copy into the repo (see section 4).

### Gaps
- Whether any territory in this region is on the withheld GLO-30 list was not checked. All 16 landmark points except the open sea returned terrain.
- Cesium World Terrain resolution and credit rules were not on the page I read.

## 2. Which imagery can a free public game legally use with only a credit line?

### Takeaway
Yes with a credit line: Mapterhorn Imagery, EOX Sentinel-2 cloudless **2016 only**, and NASA GIBS. Not on a credit line alone: EOX 2018 onward (non-commercial, share-alike), Esri, Google and Cesium ion. Recommended: Mapterhorn Imagery as the base, with EOX 2016 patched over the Dhaka area.

### Cited Findings

| Source | URL pattern | Key | CORS (own test) | Useful max zoom | Licence | Verdict |
|---|---|---|---|---|---|---|
| **Mapterhorn Imagery** | `https://tiles.mapterhorn.com/imagery/{z}/{x}/{y}.webp` (512 px) | None | `*` | 13 (8.7 m per pixel at Dhaka) | Sentinel-2 open licence + NASA public domain | **Use as base** |
| **EOX cloudless 2016** | `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg` (256 px, **row before column**) | None | Echoes the caller's origin | about 14 | CC BY 4.0 | **Use as patch and fallback** |
| EOX 2017 | `s2cloudless-2017_3857` | None | same | n/a | CC BY 4.0 | **Unusable here: land is blank white** |
| EOX 2018-2025 | `s2cloudless-2024_3857` etc. | None | same | about 14 | CC BY-NC-SA 4.0 | Avoid unless the game stays non-commercial |
| NASA Blue Marble | `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg` | None | `*` | 8 | NASA open data, credit asked | Far distance and last fallback |
| NASA Landsat WELD true colour | `.../Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual/default/2000-12-01/GoogleMapsCompatible_Level12/{z}/{y}/{x}.jpg` | None | `*` on GIBS | 12 | same | Decent land, but data is from 2000 or older |
| NASA HLS | `HLS_S30_Nadir_BRDF_Adjusted_Reflectance` | None | same | 12 | same | Daily swaths, not a cloud-free mosaic |
| Esri World Imagery | `server.arcgisonline.com/.../World_Imagery/MapServer/tile/{z}/{y}/{x}` | Needed by terms | n/a | 22 listed | Esri terms | **No** |
| Google Photorealistic 3D Tiles | Map Tiles API | Key + billing | n/a | n/a | Paid | **No** |

- EOX licence by year, read from the service's own capabilities file: 2016 and 2017 are CC BY 4.0; 2018 through 2025 are CC BY-NC-SA 4.0 with a pointer to a commercial licence — [EOX WMTS capabilities](https://tiles.maps.eox.at/wmts/1.0.0/WMTSCapabilities.xml)
- EOX tile matrix sets `g` and `GoogleMapsCompatible` list zooms 0 to 21, but tiles past the native 10 m detail are only resampled or blank — [EOX WMTS capabilities](https://tiles.maps.eox.at/wmts/1.0.0/WMTSCapabilities.xml) for the zoom list; own test for the blanks
- EOX credit line to show (2016 layer): "EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016)", with a CC BY 4.0 link — [EOX WMTS capabilities](https://tiles.maps.eox.at/wmts/1.0.0/WMTSCapabilities.xml)
- Own test on EOX 2017: Dhaka, Cox's Bazar, Everest, Sri Lanka, Toba, Andaman, Phuket and Krakatau tiles are white on land with only sea drawn. An Austrian tile was fine.
- Mapterhorn Imagery is new (version 0.0.1) and blends Sentinel-2 at 10 m with NASA Blue Marble; planet file z0-13 — [imagery download list](https://download.mapterhorn.com/imagery/download_urls.json), [Sentinel-2 metadata](https://github.com/mapterhorn/mapterhorn/blob/main/imagery/source-catalog/sentinel2/metadata.json), [Blue Marble metadata](https://github.com/mapterhorn/mapterhorn/blob/main/imagery/source-catalog/zzbluemarble/metadata.json)
- Notice for adapted Sentinel imagery: "Contains modified Copernicus Sentinel data [Year]" — [Sentinel legal notice in the Mapterhorn repo](https://github.com/mapterhorn/mapterhorn/blob/main/imagery/source-catalog/sentinel2/LICENSE.pdf)
- NASA's requested credit: "We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS)." — [GIBS docs](https://github.com/nasa-gibs/gibs-api-docs/blob/main/docs/index.md)
- WELD annual dates offered: 1983-1985, 1988-1990, 1998-2000 — [GIBS capabilities](https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/1.0.0/WMTSCapabilities.xml)
- Esri says use of its services must be licensed through an API key or an ArcGIS identity, plus attribution. The bare tile URL answering without a key is not a licence — [Esri Leaflet README, Terms](https://github.com/Esri/esri-leaflet#terms)
- Google Photorealistic 3D Tiles: Enterprise tier, 1,000 free events a month, then $6.00 per 1,000 up to 100,000 — [Google pricing, updated 16 Dec 2026](https://developers.google.com/maps/billing-and-pricing/pricing)
- Google's coverage table shows 3D for only Malaysia and Singapore among the twelve countries checked here; Bangladesh, India, Nepal, Bhutan, Myanmar, Thailand, Indonesia, Sri Lanka and the Maldives are 2D only — [Google coverage, updated 16 Dec 2026](https://developers.google.com/maps/documentation/tile/coverage)

Own visual comparison (`cmp.png`):
- **Himalaya:** Mapterhorn is far better, with clean snow ridges. EOX 2016 has blown-out snow, cloud and a hard seam.
- **Dhaka:** EOX 2016 is far better. Mapterhorn has large flat brown patches north-west of the city at z11-12.
- **Chattogram and Kaptai:** both good.
- **Open sea:** both show patchwork and seams. Black blotches appear in the Sundarbans on Mapterhorn; Adam's Peak has leftover cloud.

### Inferences
- Do not draw the sea from imagery. Use a water shader wherever terrain height is 0 or the tile is a 404, and keep imagery only for a shallow band near coasts and reefs.
- Suggested in-game credit: "Terrain and imagery: Mapterhorn. Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved. Contains modified Copernicus Sentinel data. Dhaka imagery: EOxCloudless 2016 by EOX, CC BY 4.0. Distant imagery: NASA GIBS." Put the liability sentence on a credits page.

### Gaps
- No published traffic limit was found for the EOX tile server; s2maps.eu itself was not opened (the licence text came from the service).
- The Sentinel-2 year for Mapterhorn's notice was not found.
- Only sampled tiles were inspected. Other brown or cloudy patches in Mapterhorn Imagery probably exist.
- Esri's deployment page came back empty, so its free allowance and price are unconfirmed.
- Google's definition of a billable 3D tile event was not on the pricing page. The coverage result is a reading of a combined "2D / 3D" column.

## 3. What is the state of Three.js and the geospatial libraries in December 2026?

### Takeaway
Build on `three@0.187.0`, `3d-tiles-renderer@0.5.5`, `postprocessing@6.39.6`, `@takram/three-atmosphere@0.19.1` and `@takram/three-clouds@0.7.6`, using WebGLRenderer. This exact set was built and rendered real terrain, atmosphere and clouds with no errors in an own test.

### Cited Findings

| Package | Version | Date | Licence | Three.js range | Role |
|---|---|---|---|---|---|
| [three](https://www.npmjs.com/package/three) | 0.188.0 latest; **pin 0.187.0** | 21 Dec 2026; 30 Oct 2026 | MIT | - | Renderer |
| [3d-tiles-renderer](https://www.npmjs.com/package/3d-tiles-renderer) | 0.5.5 | 15 Dec 2026 | Apache-2.0 | >=0.167 | Globe, tile LOD, terrain, imagery |
| [@takram/three-atmosphere](https://www.npmjs.com/package/@takram/three-atmosphere) | 0.19.1 | 6 May 2026 | MIT | >=0.170 | Sky, sun, haze |
| [@takram/three-clouds](https://www.npmjs.com/package/@takram/three-clouds) | 0.7.6 | 6 May 2026 | MIT | >=0.170 | Volumetric clouds |
| [@takram/three-geospatial](https://www.npmjs.com/package/@takram/three-geospatial) | 0.9.1 | 6 May 2026 | MIT | >=0.170 | Coordinates |
| [postprocessing](https://www.npmjs.com/package/postprocessing) | 6.39.6 | 1 Nov 2026 | Zlib | **>=0.168 and <0.188** | Effect passes |

**Why pin r187, not r188**
- `postprocessing` declares it does not support r188 — [npm](https://www.npmjs.com/package/postprocessing)
- r188 stops `LightProbe` from contributing light — [migration guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide). Takram's `SkyLightProbe` extends `LightProbe` — [source](https://github.com/takram-design-engineering/three-geospatial/blob/main/packages/atmosphere/src/SkyLightProbe.ts)
- Own test: the same page also ran on r188 with no errors when lit in post-processing, so r188 is possible but unsupported.
- Takram develops against three 0.184.0 — [package.json](https://github.com/takram-design-engineering/three-geospatial/blob/main/package.json)

**3DTilesRenderer already does the hard part**
- `TerrariumMeshPlugin` loads Terrarium tiles onto the WGS84 globe, drapes an image overlay, adds skirts, stitches tile edges and offers `sampleCartographicElevation(lat, lon)` for ground height — [plugin source](https://github.com/NASA-AMMOS/3DTilesRendererJS/blob/master/src/three/plugins/images/terrain-rgb/TerrainRGBMeshPlugin.js)
- Since 0.5.5 each tile is a 64 x 64 mesh displaced on the GPU — [changelog](https://github.com/NASA-AMMOS/3DTilesRendererJS/blob/master/CHANGELOG.md)
- The official demo uses the AWS Terrarium URL — [terrainrgb.js](https://github.com/NASA-AMMOS/3DTilesRendererJS/blob/master/example/three/terrainrgb.js). It also uses Esri imagery; replace that.

**WebGPU**
- three.js calls `WebGPURenderer` the new alternative to `WebGLRenderer`; it falls back to WebGL 2 when WebGPU is missing — [r188 source](https://github.com/mrdoob/three.js/blob/r188/src/renderers/webgpu/WebGPURenderer.js)
- r188 removed many WebGL-only add-ons (SSAO, GTAO, SSR and Water2 passes) in favour of WebGPU versions — [migration guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)
- Takram's atmosphere and core are done for WebGPU; **clouds are still work in progress** and WebGL only — [status table](https://github.com/takram-design-engineering/three-geospatial#status-of-webgpu-support), [clouds README](https://github.com/takram-design-engineering/three-geospatial/blob/main/packages/clouds/README.md)

**Cloud performance (the author's own figures, measured at version 0.0.1)** — [clouds README](https://github.com/takram-design-engineering/three-geospatial/blob/main/packages/clouds/README.md#performance-tweaks)

| Device | Preset | FPS | Canvas |
|---|---|---|---|
| iPhone 13 | Low | 36-53 | 780x1326 |
| iPad Pro M4 | Medium | 60 | 2420x1520 |
| iPad Pro M4 | High | 43-55 | 2420x1520 |
| MacBook Pro M3 Max | High | 92-95 | 4K |
| MacBook Pro M3 Max | High, no temporal upscaling | 31 | 4K |
| GeForce 4090 | Ultra | 60 | 4K |

- The author suggests a skybox if Low is still too slow. Known faults include ghosting and smearing with temporal upscaling, and at most 4 cloud layers — [clouds README](https://github.com/takram-design-engineering/three-geospatial/blob/main/packages/clouds/README.md#limitations)

**Other libraries looked at**

| Library | Version / licence | Why not first choice |
|---|---|---|
| [cesium](https://www.npmjs.com/package/cesium) | 1.148.1, Apache-2.0 | Complete globe, but not Three.js |
| [three-tile](https://www.npmjs.com/package/three-tile) | 0.12.2, MIT | Pinned to three 0.183.1 |
| [@giro3d/giro3d](https://www.npmjs.com/package/@giro3d/giro3d) | 3.1.0, MIT | Needs three <0.187 |
| [itowns](https://www.npmjs.com/package/itowns) | 2.47.0, CeCILL-B or MIT | Pinned to three 0.182; itself uses 3d-tiles-renderer and takram atmosphere |
| [geo-three](https://www.npmjs.com/package/geo-three) | 0.1.15, MIT | Last updated October 2024 |

### Inferences
- WebGL is the right choice now, because real volumetric clouds are the biggest visual gain and are not on WebGPU yet.
- Offer cloud settings Off / Low / Medium with Low as the laptop default, and lower the pixel ratio first when frames drop.

### Gaps
- No independent cloud benchmarks were found. The figures are the author's and old.
- Own tests ran on a software GPU, so they prove compatibility, not frame rate. **Frame rate on a real laptop is unmeasured.**
- Own test gotcha: `PrecomputedTexturesGenerator` never finished in headless Chromium and gave a black screen. `PrecomputedTexturesLoader` with the bundled EXR files worked. Cause not investigated.

## 4. How should precision, scale, view distance and level of detail be handled?

### Takeaway
Use the true globe (ECEF coordinates), a world origin that moves with the aircraft, logarithmic depth, a far plane near 1,000 km, and a separate pass for the cockpit. Measured load for a 12 km view: about 300,000 triangles, 35 draw calls, 25 MB downloaded, 280 MB of tile cache.

### Cited Findings
**Depth**
- WebGLRenderer has both options, off by default. Reversed depth needs the `EXT_clip_control` extension — [r188 source](https://github.com/mrdoob/three.js/blob/r188/src/renderers/WebGLRenderer.js)
- Takram clouds 0.7.0 to 0.7.3 fixed logarithmic depth — [changelog](https://github.com/takram-design-engineering/three-geospatial/blob/main/packages/clouds/CHANGELOG.md). A source search found reversed-depth handling only in the WebGPU code. So use **logarithmic depth** with this WebGL stack.
- CesiumJS offers the same approach: with logarithmic depth its far-to-near ratio per frustum is 1e9, against 1,000 with normal depth — [Scene.js](https://github.com/CesiumGS/cesium/blob/main/packages/engine/Source/Scene/Scene.js)

**Origin**
- Takram exposes `worldToECEFMatrix` so the scene can sit near the origin while the atmosphere still knows the true Earth position — [atmosphere README](https://github.com/takram-design-engineering/three-geospatial/blob/main/packages/atmosphere/README.md#worldtoecefmatrix)
- 32-bit float step size (own calculation): 0.5 m at Earth's radius, 0.06 m at 1,000 km, 0.008 m at 100 km, 0.001 m at 10 km.
- 3DTilesRenderer places each tile mesh at its own centre, so vertex values stay small — [plugin source](https://github.com/NASA-AMMOS/3DTilesRendererJS/blob/master/src/three/plugins/images/terrain-rgb/TerrainRGBMeshPlugin.js)

**Level of detail and memory defaults**
- 3DTilesRenderer refines by screen-space error. The terrain plugin sets `errorTarget` to 1; cache defaults are about 322 MB kept and 430 MB maximum, with 6 downloads per origin — [renderer API](https://github.com/NASA-AMMOS/3DTilesRendererJS/blob/master/src/core/renderer/API.md)
- CesiumJS defaults to a screen-space error of 2 and a 100-tile cache — [Globe.js](https://github.com/CesiumGS/cesium/blob/main/packages/engine/Source/Scene/Globe.js)

**Measured on this stack (own test, 1280x720, `errorTarget` 2 unless noted, cold cache)**

| View | Visible tiles | Triangles per scene pass | Tile cache | Downloaded |
|---|---|---|---|---|
| Over Dhaka, 12 km, looking north-west | 35 | 304,640 | 281 MB | 25.5 MB in 250 requests |
| Near Rangpur, 9 km, looking north | 38 | about 331,000 | 294 MB* | 32.9 MB |
| Off Cox's Bazar, 4 km | 23 | about 200,000 | 242 MB* | 19.0 MB |
| South Andaman, 9 km | 33 | 287,232 | 251 MB | 14.1 MB |
| Dhaka, 9 km, `errorTarget` 6, clouds Low | 18 | about 157,000 | 200 MB | 18.7 MB |

*Still decoding when measured. The optional normal pass draws the terrain again and doubles the triangle count.

- Fixed downloads (own build): JavaScript 290 KB gzipped; atmosphere tables 9.6 MB as EXR; cloud textures 2.9 MB; noise texture 1 MB. By default takram fetches these from GitHub's media host, so copy them into the project — [npm package files](https://www.npmjs.com/package/@takram/three-atmosphere)

**GitHub Pages limits**
- Sites may be up to 1 GB, with a soft limit of 100 GB of traffic a month — [GitHub docs](https://github.com/github/docs/blob/main/content/pages/getting-started-with-github-pages/github-pages-limits.md)
- PMTiles files can be hosted on GitHub Pages if they fit — [Protomaps docs](https://github.com/protomaps/docs/blob/main/pmtiles/cloud-storage.md)
- Mapterhorn's planet files are 356 GB (terrain) and 563 GB (imagery), and `pmtiles extract --bbox=...` pulls one region — [data access page](https://github.com/mapterhorn/mapterhorn/blob/main/website/data-access/index.html)

Estimated bake size (own sampling, 24 tiles per row, so treat as rough):

| Area | Zooms | Terrain | Imagery |
|---|---|---|---|
| Whole box 68-125E, 10S-36N | 5-8 | about 140 MB | about 117 MB |
| Whole box | 9 only | about 340 MB | about 280 MB |
| Bangladesh | 10-11 | about 82 MB | about 119 MB |
| Himalaya strip 85-92.5E | 10-11 | about 104 MB | about 79 MB |

### Inferences
- **Recommended settings:** `errorTarget` 2 (4 to 6 on weak laptops), near 1 m and far 1,000 km for the world, pixel ratio capped at 1.5, cache cap left at 430 MB. Budget: at most 0.5 million terrain triangles and 100 draw calls.
- **Cockpit:** draw it in a second scene with its own camera (near about 0.05 m), after clearing depth. This is standard practice, not taken from a source here.
- **Origin:** three.js builds model-view matrices in 64-bit on the CPU, so tiles stay stable even at ECEF scale; world-space maths inside effect shaders is the weak point. Rebase the origin every 10 to 20 km.
- **Curvature** comes free with the globe. A flat world would put the horizon and mountains in the wrong place.
- **View distance must exceed 400 km.** From 12 km the sea horizon is 391 km, but a summit as high as Everest can clear it from about 727 km. Only a few low-zoom tiles are needed that far out.
- **Mountain lighting:** the normal pass does not know about GPU-displaced terrain, so post-process lighting treats slopes as flat. On r187, try the terrain plugin's own lit material (`unlit: false`) with takram's sun light and sky probe.
- **Baking:** stream live and bake only z5-8 for the whole box as an offline fallback (about 256 MB). Streaming also protects the 100 GB Pages allowance.

### Gaps
- No source was found for how named browser flight simulators handle these points; the evidence is from the CesiumJS, takram and 3DTilesRenderer code.
- Jitter in motion, frame rate and real GPU memory were not tested.
- GitHub's per-file size limit and range-request behaviour on Pages were not checked.

## 5. Can you really see Everest or Kanchenjunga, and which landmarks are worth flying to?

### Takeaway
Kanchenjunga is really seen from the ground in northern Bangladesh. Everest is geometrically in view from there too. From over Dhaka you need roughly 1,200 m for Kanchenjunga and 3,300 m for Everest, but haze nearly hides them; the strong mountain view is from Rangpur or Panchagarh.

### Cited Findings
- Kanchenjunga (8,586 m) is watched from Panchagarh and Thakurgaon, usually mid-October to January, best in the morning; many days are too hazy. The article does not claim Everest is visible — [The Business Standard](https://www.tbsnews.net/features/explorer/see-mighty-kanchenjunga-bangladesh-529646)
- Other coverage of the Tetulia view: [bdnews24](https://bdnews24.com/lifestyle/magnificent-kanchenjunga-is-visible-from-tetulia), [The Daily Star](https://www.thedailystar.net/weekend-read/news/calls-the-kanchenjunga-3166961) (search results only, not read)

**Arithmetic (own calculation)**
- Horizon distance `d = sqrt(2 * R * h)`, R = 6,371 km. Standard refraction (k = 0.13) stretches it about 7%.
- A summit shows when `d(aircraft) + d(summit)` is more than the distance between them.
- Everest's own term is 336 km and Kanchenjunga's is 331 km (no refraction).

| Altitude | Horizon, no refraction | With refraction |
|---|---|---|
| 1,000 m | 113 km | 121 km |
| 5,000 m | 252 km | 271 km |
| 10,000 m | 357 km | 383 km |
| 12,000 m | 391 km | 419 km |
| 15,000 m | 437 km | 469 km |

Minimum altitude for the summit tip, checked against real terrain in between (`line_of_sight.py`, Mapterhorn z10):

| From | Kanchenjunga distance / bearing | Altitude needed | Everest distance / bearing | Altitude needed |
|---|---|---|---|---|
| Tetulia | 136 km / 352° | Ground level | 218 km / 320° | Ground level |
| Panchagarh | 157 km / 345° | Ground level | 245 km / 319° | Ground level (marginal) |
| Rangpur | 243 km / 334° | Ground level | 339 km / 318° | Ground level (marginal) |
| Bogura | 340 km / 339° | About ground level | 426 km / 326° | About 330 m |
| Dhaka | 485 km / 333° | About 1,200 m (1,860 m without refraction) | 577 km / 324° | About 3,300 m (4,560 m without refraction) |
| Chattogram | 710 km / 329° | About 8,700 m | 805 km / 323° | About 13,600 m |

Size on a 1080-line screen with a 60° vertical field of view: from Dhaka at 12 km, Kanchenjunga stands about 18 px high and Everest about 13 px. From Rangpur at 9 km they are about 36 px and 27 px.

- Own render check: with physically based haze, the peaks are barely visible from Dhaka at 12 km (`everest_zoom.png`), but a clear white Himalayan wall shows from 26.2N 88.9E at 9 km (`rangpur.png`).

**Landmarks** (peak heights from [Natural Earth](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_geography_regions_elevation_points.geojson) where marked NE; "DEM" is an own reading of Mapterhorn z12, which rounds off sharp summits)

| # | Place | Lat, Lon | Elevation | From Dhaka |
|---|---|---|---|---|
| 1 | Everest | 27.988, 86.925 | 8,848 m NE | 577 km |
| 2 | Kanchenjunga | 27.703, 88.147 | 8,586 m NE | 485 km |
| 3 | Gangkar Punsum, Bhutan | 28.047, 90.455 | 7,570 m NE | 467 km |
| 4 | Shillong plateau (highest point) | 25.531, 91.850 | 1,960 m DEM | 238 km |
| 5 | Sundarbans coast (Kotka) | 21.85, 89.77 | 0-13 m DEM | 231 km |
| 6 | Meghna mouth (Hatiya) | 22.40, 91.10 | 0-12 m DEM | 176 km |
| 7 | Kaptai lake | 22.65, 92.20 | Water about 28 m DEM | 227 km |
| 8 | Cox's Bazar beach | 21.42, 91.97 | Sea level | 314 km |
| 9 | Saint Martin's Island | 20.62, 92.32 | Under 15 m DEM | 410 km |
| 10 | Mowdok Mual, Myanmar border | 21.786, 92.610 | 1,052 m NE and DEM | 322 km |
| 11 | Barren Island volcano, Andaman | 12.28, 93.86 | 352 m DEM | 1,337 km |
| 12 | Havelock, Andaman | 12.00, 92.97 | 199 m DEM | 1,345 km |
| 13 | Phang Nga Bay (Ko Tapu area) | 8.27, 98.50 | Karst to about 310 m DEM | 1,934 km |
| 14 | Phi Phi Islands | 7.74, 98.77 | 220 m DEM (likely low) | 2,003 km |
| 15 | Langkawi (Gunung Raya) | 6.369, 99.819 | 874 m DEM | 2,188 km |
| 16 | Lake Toba, Sumatra | 2.75, 98.75 | Water about 907 m DEM | 2,511 km |
| 17 | Krakatau | -6.10, 105.42 | 813 m NE | 3,707 km |
| 18 | Adam's Peak, Sri Lanka | 6.810, 80.499 | 2,188 m DEM (likely low) | 2,169 km |
| 19 | Malé, Maldives | 4.175, 73.509 | Sea level | 2,840 km |

### Inferences
- Start one mission from the north (Rangpur, Saidpur or Lalmonirhat area) so the mountains appear at once.
- Add a haze slider. True haze is honest but hides the view the user asked for; a "clear winter morning" preset is defensible, since that is when people really see the peaks.
- Island places are 1,300 to 3,700 km from Dhaka. At 900 km/h Havelock is about 1.5 hours away. Use mid-air starts or regional sorties instead of one continuous flight.

### Gaps
- No source confirming a sighting of Everest from Bangladeshi soil was found. The Everest result is geometry only.
- Coordinates for the islands, lakes and coast points were set by hand and checked against the terrain tiles, not a gazetteer.
- Z12 heights miss sharp summits (Everest reads 8,736 m), so label peaks from a table, not from the tiles.
