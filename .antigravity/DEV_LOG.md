# MacroMogul Development Checkpoint (Proposed)

## Proposed phase id
Phase_05_global_conglomerate

## Current goal
Phase 5: Global Expansion & Vertical Integration
Expand the empire across multiple cities, implement raw material extraction (mines/farms), and introduce specialized corporate hierarchies (Regional VPs).

## Last known state
- Living Ecosystem (Weather, Scenarios, Legislation) is fully integrated.
- $1T Victory condition and End-game analytics screen completed.
- Federal Meclis (Legislation UI) allows player-involved assembly voting.
- PIXI precipitation filters and multi-system economic multipliers active.

## Next 3 tasks

- [ ] 1. Multi-City Simulation: Update ECS to support running multiple cities in parallel with cross-city logistics routes.
- [ ] 2. Vertical Integration: Implement Mines and Farms for raw material extraction to feed manufacturing factories.
- [ ] 3. Regional VPs: Expand the HQ system with specialized managers who automate regional operations.

## Active working area
src/core/ecs/world.ts
src/core/ecs/systems/LogisticsSystem.ts
src/ui/hud/CityNavigation.tsx

## Constraints
- Cross-city logistics: Costs must factor in map distance and inter-city tariffs.
- Raw Materials: Mines/Farms yield must be tied to regional terrain properties.
- Performance: Multi-city simulation must stay under 16ms frame budget (use bitECS efficiently).

## Acceptance criteria
- Player can toggle between at least 2 city maps via a new navigation UI.
- A factory in City A can be supplied by a warehouse in City B.
- Building a Mine on a "Mineral" tile produces raw iron/copper.
