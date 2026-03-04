# MacroMogul Development Checkpoint (Proposed)

## Proposed phase id
Phase_03_global_boardroom

## Current goal
Phase 3: The Global Boardroom (M&A, Espionage & Geopolitics)
Elevate the simulation from supply chains to high-stakes corporate warfare. Introduce hostile takeovers, geopolitical reactions to monopolies, and corporate espionage, finalizing the player's journey from a startup to a global megacorporation.

## Last known state
- Macro-Economy Engine (supply/demand pricing, AI reactions) is fully functional.
- Dynamic World Map (3D depth, living truck logistics, building tech-tints) is visually polished.
- Branching Narrative System (Economic Booms, Supplier Strikes) is integrated into the core ECS loop with interactive React UI Modals.

## Next 3 tasks
[ ] 1. Advanced M&A & Corporate Bonds: Implement hostile takeovers, subsidiary management, and the ability to issue bonds to raise capital for massive acquisitions.
[ ] 2. Geopolitical Simulation: Introduce City/Global policies (tax hikes, antitrust regulations) that trigger automatically when a company approaches a monopoly state. 
[ ] 3. Corporate Espionage & Talent Poaching: Develop systems allowing players and AI to sabotage rivals, steal R&D tech, and poach high-level executives (C-Suite).

## Active working area
src/core/ecs/systems/AcquisitionSystem.ts
src/core/ecs/systems/EspionageSystem.ts
src/core/simulation/geopolitics/

## Constraints
- Geopolitical rules must tie directly back to the ECS `CityEconomicData` component.
- Hostile takeovers must utilize the existing stock market logic (`Stock` component).
- Keep UI seamless, utilizing the premium glassmorphism aesthetic.

## Acceptance criteria
- Player can acquire a controlling stake in a rival and absorb their buildings.
- Governments actively penalize players who command >70% market share in a region.
- Espionage events occasionally leak R&D tech from the lead company to a struggling rival.
