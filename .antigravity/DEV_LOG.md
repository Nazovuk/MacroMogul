# MacroMogul Development Checkpoint (Proposed)

## Proposed phase id
Phase_06_global_domination

## Current goal
Phase 6: Global Domination & Market Supremacy
Deepen competition with predatory AI, implement global PR crisis management, and define the Tech Singularity endgame.

## Last known state
- Multi-city simulation and cross-city logistics are fully functional.
- Vertical integration (Mines/Farms) correctly feeds the production chain.
- Regional VPs automate local pricing and supply optimization.
- Project tagged as MM_CHECKPOINT_14.

## Next 3 tasks

- [ ] 1. Advanced Competitor AI: Implement predatory/defensive AI profiles and hostile takeover logic.
- [ ] 2. Global PR & Crises: Add a Public Trust system with city-wide scandal events and a Media Center UI.
- [ ] 3. Tech Singularity: Define the ultimate research-based victory condition and Quantum R&D tier.

## Active working area
src/core/ecs/systems/CompetitorSystem.ts
src/core/ecs/systems/PRSystem.ts
src/core/ecs/systems/ResearchSystem.ts

## Constraints
- Anti-Trust: Total monopoly must be discouraged via regulatory fines.
- Performance: AI background calculations must not cause frame drops in multi-city view.
- PR Impact: Crisis events should have cascading effects on stock prices and loan availability.

## Acceptance criteria
- AI companies can attempt to buy out player-owned buildings or subsidiaries.
- A "Product Scandal" event triggers a -30% drop in Global Brand Power.
- Reaching Level 100 in any product triggers the "Singularity" endgame event.
