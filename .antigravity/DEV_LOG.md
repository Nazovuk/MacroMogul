# MacroMogul Development Checkpoint

## Current goal
Stabilize HQDashboard executive system and restore correct role identity rendering and profile interaction flow.

## Last known state
- Executive cards render.
- Role names recently restored.
- Profile popup opens but scroll/content hierarchy inconsistent.
- No backend/API dependency.
- Data is local (JSON/TS based).

## Next 3 tasks
1. Fix executive profile popup layout and scrolling behavior.
2. Ensure role → profile data mapping is single-source (no duplication).
3. Prevent dashboard overlap and state desync between panels.

## Active working area
src/ui/components/HQDashboard.tsx

## Constraints
- No global refactor.
- No repo-wide scan.
- Patch only affected components.
- Max 2 files per change.

## Acceptance criteria
- Executive profile opens smoothly.
- Scroll works correctly.
- No UI overlap.
- Existing dashboards remain functional.
