# Yu-Gi-Oh! 3D Card Vault

Interactive 3D viewer for Yu-Gi-Oh! cards: browse and filter the catalog, inspect cards on a WebGL card slab with holographic foil shaders, save favorites, and play a Tier List tournament with them.

## Features

- **Card catalog** — search, filter by type, attribute and release year, lazy-loaded grid.
- **3D card inspector** — Three.js card mesh with tilt controls, environment lighting, and quality settings.
- **Holographic foil shaders** — custom GLSL shaders covering 15 rarities (Secret, Ultra, Ultimate, Ghost, Platinum, Quarter Century, etc.).
- **Favorites** — persisted in `localStorage`, favorites are pinned to the top of the catalog.
- **Tier List Battle** — unlocks when you have 20 favorite cards.
- **Sound effects** — lightweight UI audio manager.
- **Offline card cache** — card metadata and images cached locally via IndexedDB.
- **Desktop app** — Electron shell and Windows launcher (`Launch-YuGiOh-3D.bat`).

## Requirements

- Node.js 22+
- Python 3.12+ (only for the spec pipeline; `pip install jsonschema` for validation)

## Getting started

```bash
npm install
npm run dev          # Vite dev server
npm run build        # production build to dist/
npm run electron:start  # run the desktop app (requires a build first)
```

On Windows you can also double-click `Launch-YuGiOh-3D.bat`; it builds `dist/` if needed and starts Electron.

## Tests and validation

```bash
npm test                 # Vitest unit tests
npm run test:spec        # Python spec pipeline tests
npm run validate:spec    # rebuild + validate yugioh_rarity_shader_spec.json
npm run verify           # everything above plus production build
```

## Project structure

```
src/
  api/        YGOProDeck API client, IndexedDB cache, favorites, image loader
  audio/      UI sound manager
  three/      card scene, card mesh, textures, fallback assets
    shaders/  rarity presets, holo shaders, card foil GLSL
  ui/         catalog, inspector, tier list
electron/     Electron main process
dev/          standalone foil shader lab (foil-lab.html)
tests/        Vitest unit tests and Python spec pipeline tests
docs/         shader validation notes and source data
make_spec.py, validate_spec.py   rarity spec build/validation pipeline
```

## Data

Card data and images come from the public [YGOProDeck API](https://ygoprodeck.com/api-guide/). The foil shader presets are generated from `docs/data.txt` into `yugioh_rarity_shader_spec.json` by `make_spec.py`.
