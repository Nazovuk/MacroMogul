# MacroMogul

**Interactive economic empire simulation built for the browser**

A client-side strategy simulation built with Vite, React, TypeScript, and PixiJS. Features WebGL canvas rendering, bilingual (`EN`/`TR`) interface controls, and local save/load state with no external backend required.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Build](https://img.shields.io/badge/build-passing-brightgreen.svg)

## Preview

![MacroMogul main menu](./docs/screenshots/app.png)

## Features

- **WebGL Simulation Canvas** - Dark PixiJS-backed rendering for simulation scenes and HUD overlays
- **Bilingual Interface** - Built-in `EN` / `TR` language switching across menus and controls
- **Local Save / Load** - Client-side empire state persistence with zero external backend required
- **Modular Scenario State** - Structured TypeScript simulation engine and settings controls

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React, TypeScript, Vite |
| Rendering | PixiJS (WebGL) |
| Testing | Vitest |

## Project Structure

```text
MacroMogul/
├── src/            # React UI, simulation engine, and PixiJS scenes
├── public/         # Static assets
├── plan/           # Simulation design notes
├── scripts/        # Asset and build helpers
├── docs/           # Documentation and screenshots
└── vite.config.ts  # Vite build configuration
```

```mermaid
flowchart LR
  UI["React UI / HUD"] --> Sim["Simulation Engine (TypeScript)"]
  Sim --> Render["PixiJS WebGL Canvas"]
  Sim --> State["Client-Side Scenario State"]
```

## Quick Start

```bash
npm install
npm run dev
npm run build
npm test
```

## License

MIT — see [LICENSE](./LICENSE).
