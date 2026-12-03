# Phase 0.4.5.2g – reduzierte Browserkompatibilität

## Status: PASS für den Referenzbrowser

| Umgebung | Web Crypto / PBKDF2 | AES-GCM / HKDF | IndexedDB | Web Locks | SQLCipher WASM | Reload / Neustart | Mehrfenster / Crash |
|---|---|---|---|---|---|---|---|
| Microsoft Edge 158.0.4370.45, Windows, headless | PASS, regulärer Envelope-Pfad; PBKDF2-600.000 im Browserlauf | PASS | PASS | PASS | PASS | PASS, tatsächlicher Reload und regulärer Neustart | PASS, Mehrfenster- und Wiederholungsfälle; beide erzwungenen Prozessabbrüche |
| VS-Code-integriertes Chromium 150.0.7871.250 | Vorherige Phase-f-Einzelfälle PASS; in Phase g nicht erneut als Referenzbrowser ausgeführt | Vorherige Phase-f-Einzelfälle PASS | PASS | PASS | PASS | PASS in Phase f | Einzelfälle PASS; kein Phase-g-Prozessabbruch |
| Google Chrome, Firefox, WebKit, Safari/iOS, mobile Geräte | NOT TESTED in Phase g | NOT TESTED in Phase g | NOT TESTED in Phase g | NOT TESTED in Phase g | NOT TESTED in Phase g | NOT TESTED in Phase g | NOT TESTED in Phase g |

Der reduzierte Auftrag verlangt Microsoft Edge als Referenzbrowser; weitere
Browser blockieren diese isolierte Entwicklungsphase nicht. Frühere
Chromium-Ergebnisse werden nur als historische Zusatznachweise aufgeführt.
WebKit-Emulation ist kein Safari-/iOS-Nachweis. Es wurden keine unsicheren
Kompatibilitäts-Fallbacks implementiert.

Details und Reproduktionsbefehl:
[Phase0452g_TestReport.md](Phase0452g_TestReport.md).
