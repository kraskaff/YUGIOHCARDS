# Yu-Gi-Oh! Card Foil Shader — Architecture & Runtime Validation

Date: 2026-07-23  
Project: Yu-Gi-Oh! 3D Card Viewer

## Status

The normalized data pipeline, modular runtime shader, scene integration, tests, production build, and real WebGL runtime smoke tests pass. Visual parameter values remain preliminary where the source analysis marked them preliminary or uncertain.

## Files and responsibilities

| File | Responsibility |
|---|---|
| `docs/data.txt` | Only confirmed primary text source; contains four adjacent JSON documents. |
| `make_spec.py` | Sequential JSON extraction, merge/deduplication, normalization, report/CSV generation. |
| `yugioh_rarity_shader_spec.json` | Canonical normalized specification for 15 analyzed rarities. |
| `normalized_schema.json` | Draft 2020-12 structural schema. |
| `validate_spec.py` | Schema plus semantic validation. |
| `merge_validation_report.md` | Source inventory, corrections, conflicts, uncertainties. |
| `rarity_coverage.csv` | Coverage audit. |
| `src/three/shaders/rarityPresets.js` | Runtime preset data and quality overrides; no GLSL logic. |
| `src/three/shaders/holoShaders.js` | One modular `ShaderMaterial`, texture generation, preset application and debug modes. |
| `src/three/cardMesh.js` | Rounded card slab, front/side/back groups and materials. |
| `src/three/cardScene.js` | Renderer, camera, lights, texture lifecycle, quality/debug/runtime updates. |
| `src/ui/inspectorUI.js` | Rarity, environment, quality, debug and calibration controls. |

## Runtime flow

```text
API/fallback card data
        |
        v
base-color texture (sRGB)
        |
        +----------------------------+
        |                            |
        v                            v
CardSceneManager              rarityPresets.js
camera/light/rotation          preset + quality data
        |                            |
        +------------+---------------+
                     v
             one Card Foil Shader
                     |
   +-----------------+------------------+
   |                 |                  |
region masks    technical maps     angle/light basis
2 x RGBA        Linear             N, V, L, H, T, B
   |                 |                  |
   +-----------------+------------------+
                     v
 base + dielectric + foil/diffraction + pattern
 + stable sparkles + emboss/parallax + metal blocks
 + security hologram + QC watermark
                     |
                     v
          ACES tone map -> sRGB output
```

## Packed masks

### `uRegionMask0` — Linear RGBA

| Channel | Region |
|---|---|
| R | artwork |
| G | card name/title |
| B | artwork border |
| A | outer border |

### `uRegionMask1` — Linear RGBA

| Channel | Region |
|---|---|
| R | card background/frame fill |
| G | text box |
| B | full printed surface |
| A | security hologram |

Additional independent Linear textures:

- `uPatternTexture`: R coverage, G local orientation, B spectrum phase, A intensity variation;
- `uNormalHeightTexture`: tangent-space normal plus height;
- `uFullSurfaceExclusionTexture`: zones excluded from a full-surface metal layer;
- `uWatermarkTexture`: Quarter Century watermark mask.

The security hologram is a common layer. It is not included in any rarity's main effect mask.

## Shading model (rewritten 2026-07-26)

The first implementation composited every iridescent term additively on top of
the print. That produced the failure mode the reference comparison rejected: a
static rainbow ramp painted across the artwork, a washed-out card, and an effect
that changed brightness but not structure when the card was rotated.

The current model is specular-gated and energy-shared:

1. **Foil is a reflection, not a paint.** One `specularEnergy` term is computed
   from an anisotropy-aware GGX lobe plus an analytic environment. Every
   iridescent term multiplies it, so away from the reflection direction the
   printed card is what you see.
2. **Diffraction tints, it does not add.** A grating redistributes reflected
   energy across wavelengths. The spectrum is therefore a tint on
   `specularEnergy`, not a summed layer. Its phase comes from the half-vector
   projected onto the local grating direction, so the spectrum sweeps across the
   card as the camera, card or light moves.
3. **The metallised layer sits under the ink.** Reflected light is filtered by
   the printed colour on the way in and out (`inkTransmission`). This is what
   keeps dark artwork dark and confines the sheen to lighter areas, and it is
   the single change that made the result read as a card rather than a sticker.
4. **Off-specular scatter.** A small angle-dependent scatter term keeps a subtle
   hue shift at every angle, so a foil rarity never collapses into a Common.
5. **Highlights are compressed, not clamped.** The normalized GGX peak reaches
   the hundreds; a hard clamp flattened it into a plateau that washed the whole
   card, so the lobe is soft-compressed and keeps its falloff shape.
6. **Patterns modulate, they do not colour.** A pattern drives local coverage,
   grating orientation and spectral phase; it never writes colour directly.

GLSL now lives in `src/three/shaders/cardFoil.glsl.js`, separate from the JS
wiring in `holoShaders.js` and the preset data in `rarityPresets.js`.

## Rarity routing coverage

Audited against the live catalog cache: 4147 cards, 19 923 set printings, 41
distinct `set_rarity` strings.

`getRarityShaderType` is ordered most-specific-first. The final `rare` test
matches nearly every printed rarity name, so any specific treatment placed after
it is silently swallowed — that is how gold rarities were rendering with a
silver foil title. Regression tests in `tests/unit/shaderUtils.test.js` lock the
ordering.

Routing corrections (809 printings):

| Rarity string | Printings | Was | Now |
|---|---:|---|---|
| Ultimate Rare | 562 | Rare (silver title) | Collector's Rare (emboss) |
| Gold Rare | 188 | Rare (silver title) | Gold Ultra Rare |
| Premium Gold Rare | 30 | Rare (silver title) | Gold Ultra Rare |
| Normal Parallel Rare | 16 | Rare (silver title) | Common |
| Gold Secret Rare | 7 | Legacy Secret fallback | Gold Ultra Rare |
| Ghost/Gold Rare | 6 | Rare (silver title) | Gold Ultra Rare |

Known approximations in the current routing:

- **Ultimate Rare** gets the emboss preset, whose title is silver where the
  physical card is gold, and whose relief is not calibrated to Ultimate Rare.
- **Gold Rare** gets Gold Ultra Rare, which applies artwork diffraction that the
  physical Gold Rare artwork does not have.
- **Ultra/Super Parallel Rare** keep their title treatment but lose the
  full-surface parallel foil; no parallel preset exists yet.

Still uncovered by the normalized specification, rendering on approximations:

| Rarity string | Printings | Renders as |
|---|---:|---|
| Secret Rare | 823 | explicitly uncalibrated legacy fallback |
| Starlight Rare | 79 | Rare (silver title) |
| Ghost Rare | 24 | Rare (silver title) |
| Extra / Ultra Secret Rare | 3 | legacy fallback |

`Short Print`, `Reprint`, `New artwork`, `European debut` and bare numerals are
print-run or annotation strings rather than foil treatments; they correctly fall
back to Common.

## Calibration harness

`dev/foil-lab.html` renders every preset into its own scissored tile under
identical framing, light and card texture, which is how the regressions above
were found and fixed. It is dev-only and not part of the production bundle.

```text
/dev/foil-lab.html                        all presets, default angle
/dev/foil-lab.html?yaw=-0.55&pitch=0.25   second angle, to verify the sweep
/dev/foil-lab.html?debug=12               isolate one layer across all presets
/dev/foil-lab.html?only=16                one preset, full viewport
/dev/foil-lab.html?card=<url>             substitute a real card scan
```

`window.captureFrame(name)` writes the current frame to `dev/captures/` through a
dev-server-only middleware in `vite.config.js` (`apply: 'serve'`).

## Shader layers

The single material composes these optional layers:

1. sRGB printed base;
2. dielectric reflection;
3. view-dependent foil reflection;
4. light-dependent reflection;
5. Fresnel response;
6. diffraction spectrum;
7. directional line pattern;
8. static full-surface pattern;
9. deterministic UV-cell sparkles;
10. artwork and border emboss normals;
11. High-only optional parallax;
12. clear coat;
13. independent metallic text;
14. independent border metal;
15. independent silver foil;
16. independent gold foil;
17. common security hologram;
18. independent Quarter Century watermark.

`rarityPresets.js` controls layer toggles and parameters. Rarity branches do not duplicate complete shader programs.

## Coordinate systems and determinism

- Base textures and masks use card UV coordinates.
- Tangent and bitangent axes are built from card geometry and transformed to view space.
- Camera, directional light and half-vector calculations are performed in view space.
- Static patterns and sparkle cell placement are UV-anchored.
- Every sparkle cell receives a deterministic pseudo-random micro-normal and spectrum phase.
- There is no `uTime`, per-frame random seed, or `Math.random()` pattern generation.
- Rotating the card, camera, or light changes angular response without moving the physical pattern.

## Quality tiers

| Tier | Behaviour |
|---|---|
| Low | Cheap path; normal map, emboss, parallax and sparkles disabled. |
| Medium | Standard pattern and normal/emboss path; parallax disabled. |
| High | Full authored-map path; parallax allowed only where the preset enables it. |

Collector's Rare enables height/parallax only on High.

## Debug modes

The UI exposes Final Composite plus 17 isolated views:

- seven regional masks;
- security hologram mask;
- view reflection;
- light reflection;
- Fresnel;
- diffraction;
- pattern;
- stable sparkles;
- emboss normals;
- metallic regions;
- watermark.

## Real WebGL runtime evidence

Environment: Vite development server at `http://127.0.0.1:5173/`.

- canvas: `464 x 558`;
- card visibly rendered with the base texture;
- black viewport defect: not reproduced after the fix;
- WebGL compile/link errors: none;
- `gl.getError()`: `0`;
- JavaScript runtime errors: none;
- unrelated browser warning: localStorage quota fallback.

### Preset framebuffer sweep

The center `64 x 64` pixels were read after switching each analyzed preset through the real UI. `nonBlack=1.000` and `glError=0` for all entries.

| rarity | mean RGB luma | range | result |
|---|---:|---:|---|
| Rare | 51.23 | 174.00 | PASS |
| Super Rare | 59.82 | 176.67 | PASS |
| Ultra Rare | 60.39 | 176.67 | PASS |
| Prismatic Secret Rare | 121.15 | 230.33 | PASS |
| Speed Duel Prismatic Secret Rare | 126.06 | 233.00 | PASS |
| Platinum Secret Rare | 101.59 | 236.67 | PASS |
| Gold Ultra Rare | 60.30 | 173.33 | PASS |
| Gold Movie Pack | 101.59 | 236.67 | PASS |
| Starfoil Rare | 70.88 | 204.33 | PASS |
| Shatterfoil Rare | 93.07 | 220.33 | PASS |
| Mosaic Rare | 100.96 | 210.67 | PASS |
| Duel Terminal | 77.83 | 233.67 | PASS |
| Platinum Rare | 42.22 | 150.67 | PASS |
| Collector's Rare | 54.27 | 153.33 | PASS |
| Quarter Century Secret Rare | 119.03 | 204.33 | PASS |

### Debug and quality sweeps

- Debug modes tested: `0..17` — all produced a nonzero framebuffer, all returned `glError=0`.
- Collector's Rare Low/Medium/High — all rendered, all returned `glError=0`.
- Center mean luma: Low `54.167`, Medium `54.162`, High `54.265`.

A small mean difference is expected with the procedural flat normal/height fallback. The important structural distinction is verified by unit tests: Collector parallax is disabled for Low/Medium and enabled for High.

### Static-frame determinism

Five consecutive Quarter Century frames were hashed with stationary camera, card and light:

```text
ee544cad
ee544cad
ee544cad
ee544cad
ee544cad
```

Result: `stable=true`, unique hashes: `1`, `glError=0`.

## Automated verification

```text
python validate_spec.py
VALIDATION PASSED

python -m unittest discover -s tests/python -p 'test_*.py' -v
6 merge/normalization/mutation tests passed

npm test -- --reporter=verbose
11 test files passed
67 tests passed

npm run build
29 modules transformed
build completed successfully
```

The persistent Python tests additionally prove that duplicate rarity records are merged field-by-field, observed provenance wins over inferred status without implicit confidence escalation, isotropic presets cannot keep active tangent dependencies, anisotropy quality toggles remain independent, texture inventory references cannot dangle, and RGBA pattern mappings cannot use R8 storage.

Run the complete verification pipeline with:

```bash
npm run verify
```

Vite reports a non-blocking bundle-size warning: the main JS bundle is approximately 657 kB before gzip and can be code-split later.

## Preliminary visual calibration matrix

The source reference observations take precedence over the approximate runtime numbers below. No row should be marked final without side-by-side comparison against the original reference frames under matched camera and lighting.

| Rarity | Implemented baseline | Remaining manual calibration / expected discrepancy |
|---|---|---|
| Rare | Isotropic silver title; separate metal block. | Calibrate linear silver color; verify whether microscopic directional brushing exists. |
| Super Rare | Isotropic smooth artwork diffraction. | Exact diffraction mechanism, bandwidth, roughness and intensity remain approximate. |
| Ultra Rare | Super-style artwork plus independent gold title. | Calibrate gold linear RGB per print run; check title roughness independently from artwork. |
| Prismatic Secret Rare | Separate horizontal, vertical and junction terms. | Match H/V balance and junction boost to reference; current equality is a baseline assumption. |
| Speed Duel Prismatic Secret Rare | Prismatic artwork/name plus independent watermark path. | Verify watermark groove orientation and intensity; currently assumes orientation compatible with main foil. |
| Platinum Secret Rare | Artwork pattern plus independent silver border layer. | Verify whether diffraction bleeds into the silver borders; current separation is strict. |
| Gold Ultra Rare | Isotropic artwork plus independent gold title/border. | Calibrate gold color and determine whether stars/attribute contain micro-emboss. |
| Gold Movie Pack | Diagonal artwork response plus gold metal regions. | Verify pattern overlap at gold borders; current masks prevent overlap. |
| Starfoil Rare | Stable full-surface star geometry. | Replace procedural fallback with authored/measured R8 texture; calibrate star scale and density. |
| Shatterfoil Rare | Full-surface RGBA shards with local orientation/phase/intensity. | Replace procedural fallback with authored RGBA shard map; calibrate shard scale and edge width. |
| Mosaic Rare | Full-surface RGBA cells. | Replace procedural fallback with authored RGBA mosaic map; calibrate square scale and variation. |
| Duel Terminal | Stable full-surface dot geometry. | Replace procedural fallback with authored R8 texture; calibrate exact dot scale and spacing. |
| Platinum Rare | Independent full-surface silver layer with exclusion mask. | Calibrate silver RGB and per-region roughness; provide exact exclusion mask. |
| Collector's Rare | Separate artwork/border emboss and High-only parallax path. | Supply authored normal/height maps; never infer exact relief normals from albedo brightness; calibrate raised versus recessed rainbow response. |
| Quarter Century Secret Rare | H/V/junctions, stable micro-normals, independent watermark. | Supply exact watermark mask; verify non-watermark differences versus the physical reference. |

## Known limitations

1. Procedural masks are safe fallbacks, not final per-card authored masks. They
   were authored to match `fallbackTexture.js` exactly. Real card scans differ by
   roughly one to two percent of card height at the title band and text box, so
   region alignment against genuine scans is still an open calibration item; it
   could not be verified here because the environment has no external network.
2. Pattern textures are deterministic technical fallbacks, not measurements of a physical card.
3. The fallback normal/height texture is flat; Collector's Rare needs authored maps for convincing relief.
4. Exact metal colors and physical BRDF values remain calibration parameters.
5. `Secret Rare` is retained in the UI only as an explicitly labelled uncalibrated legacy fallback; it is not one of the 15 normalized source rarities.
6. No copyrighted card artwork is stored as a new shader/demo asset. Runtime card images continue to come from the application's existing external data path.
