# Phase 0.4.4.3.2b - Praktische Exportvalidierung

## Zusammenfassung

Der tatsächliche Microsoft-Edge-Download wurde mit dem etablierten
DevTools-ActivePort-CDP-Routing nachgewiesen. Die zuvor blockierende direkte
WebSocket/JSON-Verbindung wurde durch den vorhandenen Edge-Runneransatz
ersetzt. Die heruntergeladene Datei wurde unverändert archiviert und
independently strukturell geprüft.

## Tatsächliche Browserergebnisse

- Browser: Microsoft Edge 158.0.4370.45
- Runner: Headless Edge über `DevToolsActivePort`
- Testseite: `Phase0443_2_FileExportTest.html`
- Testlauf: `149f0997-b821-4832-b19e-6d06e5ded12d`
- Dateiname: `SecurityLibrary-Snapshot-20261126-190820.sbsnap`
- Größe: 20.568 Byte
- SHA-256: `f98e7437c2f67bab1ceae6d6e32396b4200a80bf58f18eceaf6924d35d7bd909`
- Datenrevision: 7 vor/nach Export
- Kandidaten-Generation: 2
- Externe Requests: 0

Die Referenzwerte stimmen mit dem tatsächlichen Download und dem vorbereiteten
Blob überein.

## Independent structure verification

Die Datei bestand alle 15 unabhängigen Prüfungen:

- Magic
- Formatversion
- Algorithmus
- Profil
- Header- und HMAC-Länge
- deklarierte Datenbanklänge
- Gesamtgröße
- keine Zusatzbytes
- Größen- und Hashübereinstimmung

Der unabhängige Verifier besitzt keinen DEK und kann den HMAC nicht
kryptographisch verifizieren.

## Cryptographic roundtrip

Der Browser-Test führte einen Roundtrip über den vorhandenen
NormalRestore-Pfad aus. Der Nachweis verwendet den ursprünglichen
authentifizierten Snapshot-Puffer, nicht die Dateiauswahl der heruntergeladenen
Datei:

- Unicode vollständig
- BLOB vollständig
- Integritätsprüfung erfolgreich
- Fremdschlüsselerkennung leer

Damit ist der funktionale Snapshot-Puffer-Nachweis erbracht. Eine spätere
Datei-Import-Implementierung bleibt Phase 0.4.4.3.3 vorbehalten.

## Resources and lifecycle

Download ausgelöst, Object-URL-Release geplant, keine externen Requests.
Close/Release-Grenzen und wiederholte Exporte bleiben durch die Exporttests
abgedeckt.

## Remaining limits

- Kein manueller Windows-Benutzerklick gegen den endgültigen Dateisystempfad.
- Tatsächlicher Download war headless Edge/CDP, nicht manuelle Speicherung.
- HMAC nicht unabhängig mit DEK geprüft.
- Kein allgemeiner Datei-Import.
