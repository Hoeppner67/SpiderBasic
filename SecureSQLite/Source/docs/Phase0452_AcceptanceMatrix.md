# Phase 0.4.5.2 – Acceptance matrix

This baseline matrix is superseded for the IndexedDB validation delta by the
48-item evidence-based matrix in
[Phase0452b_AcceptanceMatrix.md](Phase0452b_AcceptanceMatrix.md). The earlier
grouped rows did not provide sufficient evidence granularity. In particular,
implementation inspection alone is not a PASS, historical Edge evidence is
not evidence for the current engine, and a page reload is not a browser restart.

Current summary: Node PASS 87/87; isolated synthetic browser checks PASS for
the fault matrix, commit resolution, two-tab CAS, binary ownership, 24 cycles,
lifecycle, and the 64-MiB range. Edge execution, true browser restart, real
quota exhaustion, and process-abort evidence remain BLOCKED. Performance
min/median/max is DEFERRED because only medians were retained. No production
approval.
