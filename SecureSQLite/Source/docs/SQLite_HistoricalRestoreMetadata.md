# Historische Zielmetadaten

Die Ziel-Datenbank erhält das bestehende geschützte STRICT-Schema
`__phase0442a5_meta`. Die C-Kopie aktualisiert innerhalb einer begrenzten
privilegierten Operation:

- Datenbankidentität = zufällige neue 128-Bit-Identität
- Datenrevision = 1
- Schema-Version = 1

Der Authorizer läuft während der Operation im kontrollierten internen Zustand.
Nach Abschluss gilt die normale Default-Deny-Authorizer-Policy erneut.
