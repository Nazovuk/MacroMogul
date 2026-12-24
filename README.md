# MacroMogul

Interactive economic empire simulation built with Vite, React, TypeScript, and PixiJS (`by BizneScope / Nazov Ventures`).

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg) ![Build: Passing](https://img.shields.io/badge/Build-Passing-brightgreen.svg)

## Preview

![MacroMogul main menu](./docs/screenshots/app.png)

## Overview

- Renders a dark WebGL-backed simulation menu and canvas with PixiJS.
- Supports bilingual (`EN` / `TR`) interface controls and client-side save/load workflows.
- Runs entirely in the browser with no shared backend or API keys required.

## Architecture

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
```

Build and tests:

```bash
npm run build
npm test
```
