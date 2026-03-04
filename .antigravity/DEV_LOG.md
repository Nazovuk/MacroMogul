# MacroMogul Development Checkpoint (Proposed)
## Proposed phase id
Phase_02_macro_simulation
## Current goal
Phase 2: Ultimate CEO Experience & Deep Simulation Engine
Evolve MacroMogul beyond industry benchmarks by implementing a realistic, breathing macro-economy, dynamic real-world map, and deep branching scenarios that make the player feel the true weight of running a global corporation.

## Last known state
- HQDashboard executive system (profiles, data mapping, multi-panel state) stabilized.
- Basic UI foundations for Finance, Marketing, and Career dashboards exist.
- Foundational ECS game loop and local data structures implemented.

## Next 3 tasks
[ ] 1. Architect the Macro-Economy Engine: Build the core supply/demand simulation loop, regional market dynamics, and realistic competitor AI trading behaviors.
[ ] 2. Dynamic World Map & Visual Fidelity: Enhance procedural node generation to reflect living cities, logistics routes, and visual depth (3D isometric feel).
[ ] 3. Branching Narrative & Scenario System: Implement the event engine that triggers deep corporate crises, PR scandals, and economic booms based on exact player decisions.

## Active working area
src/core/simulation/
src/ui/map/
src/core/scenarios/

## Constraints
- Ensure seamless integration with the existing ECS (`bitecs`) architecture.
- Maintain the premium, glassmorphism UI aesthetic.
- Changes must pass through the safe bash wrapper (`scripts/ag`).
- Maximize modularity; avoid giant monolithic files.

## Acceptance criteria
- The player experiences visible market reactions to their corporate decisions.
- The map visually represents market share and physical corporate assets dynamically.
- The scenario engine seamlessly injects real-world-style business events into the existing UI.
