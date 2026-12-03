# Kandidatenkompatibilität

Phase 0.5, 3.4 und 3.5 erzeugten jeweils synthetische Snapshots mit
Magic `SBSNAUTH`, Formatversion 1 und Profil 1. Das Format ist strukturell
kompatibel.

Vier Cross-HMAC/DEK-Restore-Kombinationen bleiben unvollständig, weil kein
öffentlicher DEK-Export verwendet werden darf.
