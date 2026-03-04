# MacroMogul Development Checkpoint (Proposed)

## Proposed phase id
Phase_04_living_ecosystem

## Current goal
Phase 4: Living Ecosystem & Scenarios (Dynamic World Map & Endless Gameplay)
Transform the simulation into a breathing, unpredictable world. We'll add visual life to the map (traffic, weather) that directly impacts the economy, deepen the legislative event system, and introduce concrete victory conditions and an endless sandbox mode.

## Last known state
- Player can acquire controlling stakes in rivals via Hostile Takeovers using existing Stock logic.
- Geopolitical system actively monitors and penalizes monopolies (Antitrust fines).
- Corporate Espionage is active, allowing tech theft and C-Suite poaching.
- The UI features a comprehensive Intelligence Dashboard with Covert Ops.

## Next 3 tasks
- [x] 1. Dynamic Environment & Weather: Implement seasonal changes and extreme weather events (storms, heatwaves) that affect building output, logistics efficiency, and retail foot traffic.
- [x] 2. Advanced Legislation & Scenarios: Expand the Event System to include player-voteable city ordinances (e.g., minimum wage hikes, carbon taxes, zoning laws).
- [ ] 3. Victory Conditions & Analytics: Implement specific campaign win-states (e.g., $1 Trillion Valuation, Tech Singularity) alongside a comprehensive post-game chronological data-graph breakdown.

## Active working area
src/ui/components/LegislationModal.tsx
src/core/ecs/systems/ScenarioSystem.ts
src/core/ecs/systems/LegislationSystem.ts
src/ui/components/EndGameScreen.tsx

## Constraints
- Weather Visuals: Clear/Rain/Snow/Storm/Heatwave integrated into Pixi renderer.
- Legislation Modal: Voting on Federal Minimum Wage and Carbon Tax.
- Legislative scenarios must actively manipulate `CityEconomicData` parameters over time.
- End-game analytics should utilize off-thread Web Workers to process historical graph data without stuttering the engine.

## Acceptance criteria
- Weather visually changes on the map (rain/snow) and dynamically alters logistics parameters.
- Players receive notifications for incoming legislation and can expend PR/Reputation to lobby against them.
- Reaching a $1T net worth triggers the Victory UI showing a comprehensive company history line chart.
