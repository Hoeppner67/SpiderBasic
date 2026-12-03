# Phase 0.4.4.3.5b - Ergänzte Abnahmematrix

| # | Kriterium | Status | Nachweis |
|---|---|---|---|
| Artefakt JS/WASM | PASS | JS und eingebettetes WASM erfolgreich identifiziert |
| Backup init/step/finish faults | PASS | 8/8 Fault-Fälle |
| Fehleratomarität | PASS | Source unchanged in every fault |
| Temporäre Schlüsselberechtigungen | PASS | Wrong job/generation, transfer, reuse tests |
| Bridge negative handles | PASS | missing marks/invalid handles rejected |
| Konsolidierter Edge-Roundtrip | BLOCKED | Historical + target NormalRestore passed; full A1/A2/B1 sequence incomplete |
| NormalRestore target B | PASS | Edge H05 |
| Independent file verification | PASS | 15/15 |
| Candidate format compatibility | PARTIAL | Phase 0.5/3.4/3.5 structural format/profile passed |
| Candidate cross-HMAC/DEK | BLOCKED | no public DEK export; controlled fixture still missing |
| 64-MiB memory matrix | DEFERRED | 0.4.4.M |
