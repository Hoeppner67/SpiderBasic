# Phase 0.4.5.2b – Restart and process-abort evidence

All data is synthetic. No production profile or personal data was used.

| Check | Status | Evidence / limitation |
|---|---|---|
| Page reload | PASS, limited | Reload marker/local browser checks only; this is not a browser-process restart. |
| Full browser restart with the same profile | BLOCKED | No verified Edge shutdown/restart cycle and no persisted IndexedDB readback after restart. |
| Process termination during an IndexedDB transaction | BLOCKED | The isolated Edge process/profile could not be safely controlled and cleaned up. No crash-consistency claim is made. |
| Simulated quota fault | PASS | Injected `QuotaExceededError`; reopened database retained the prior head. |
| Real quota exhaustion | BLOCKED | Not attempted: reliable isolation and a trustworthy per-origin quota budget were unavailable. |

The Edge launcher returned before the browser process lifecycle could be
established. A later attempt to inspect or stop processes was denied because
the temporary process/profile association was not sufficiently verified.
Those processes/profiles were not confirmed cleaned up. Do not retry destructive
process actions without first establishing exact ownership through an approved
control path.

Carry full-profile restart and process-abort testing into Phase 0.4.5.6 with a
dedicated disposable Edge profile, controlled graceful shutdown, exact PID
ownership, persistent-state verification, and cleanup evidence. Until then,
durability across process termination remains BLOCKED.
