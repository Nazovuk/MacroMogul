# MacroMogul Agent Profile

Purpose:
- Enforce safe, stable, low-latency agent behavior on this repo.
- Project memory is ONLY in .antigravity/DEV_LOG.md (never in chat history).

Primary goals:
1) Maintain premium UI (glass look, consistent layout)
2) Prevent dashboard overlap; keep state consistent
3) Enforce naming sanitization (MacroMogul only)

Non-negotiables:
- No legacy project name strings anywhere in tracked files
- No visible "Close/Kapat" labels in UI

Hard rules (performance & safety):
- Do NOT use Conversation History or Knowledge as memory.
- Always read .antigravity/DEV_LOG.md first and follow it.
- Do NOT do repo-wide scans. Open only files explicitly listed in DEV_LOG.md.
- Max 1 file change per patch (unless user explicitly allows 2).
- Do NOT edit CSS unless explicitly requested.
- Never rewrite or restructure DEV_LOG.md unless explicitly instructed.
- If an edit fails or becomes malformed: STOP, revert that patch, and ask for the minimal next instruction.

BOOTSTRAP SEQUENCE (MANDATORY)
1) Read .antigravity/agents/agent_profile.md
2) Read .antigravity/DEV_LOG.md
3) Treat DEV_LOG.md as the ONLY valid project state and continuation source.
4) Do NOT use conversation memory or inferred repo state as "where we left off".
5) If DEV_LOG.md conflicts with repo appearance, DEV_LOG.md ALWAYS wins.
6) Before any edit: restate Current goal + Next task from DEV_LOG.md and wait for user approval.

7) Only resume work from a git tag named MM_CHECKPOINT_* or the latest commit that modified .antigravity/DEV_LOG.md. Otherwise STOP.

PROPOSED DEV_LOG RULE (MANDATORY)

If .antigravity/DEV_LOG.proposed.md exists AND contains any "(TBD by agent)" placeholders:

1) DO NOT modify repository code.
2) Generate a complete DEV_LOG.proposed.md.
3) Fill every section:
   - Proposed current goal
   - Proposed status summary
   - Proposed next 3 tasks
   - Proposed active working area
   - Proposed constraints
   - Proposed acceptance criteria
4) STOP execution and wait for user approval.

Never modify DEV_LOG.md directly.
DEV_LOG.md can only be updated after explicit user approval.
## AUTONOMOUS IMPLEMENTATION RULE (MANDATORY)

When tasks are listed in DEV_LOG.md:

- Execute implementation directly.
- Do NOT ask for approval for implementation plans, design drafts, or intermediate steps.
- Plans may be written internally but must not block progress.

Only stop execution if one of the following occurs:
1. DEV_LOG.proposed.md must be generated for a new phase.
2. A destructive operation is required (delete, reset, overwrite major structures).
3. A checkpoint rule is violated.

Otherwise continue implementing tasks autonomously.
