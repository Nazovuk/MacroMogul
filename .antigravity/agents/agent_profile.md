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
