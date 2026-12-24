# MacroMogul

Economic strategy simulation built with Vite, React, TypeScript, and PixiJS.

## Architecture

```mermaid
flowchart LR
  UI["React UI / HUD"] --> Sim["Simulation Engine (TypeScript)"]
  Sim --> Render["PixiJS WebGL Canvas"]
  Sim --> State["Client-Side Scenario State"]
```

## Local Development

```bash
npm install
npm run dev
```

## Build & Test

```bash
npm run build
npm test
```

## Self-Hosting / Configuration

No shared backend or API keys are required for local simulation builds.

## License

MIT — see [LICENSE](./LICENSE).
