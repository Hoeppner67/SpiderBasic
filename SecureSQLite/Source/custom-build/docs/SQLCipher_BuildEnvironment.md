# Entwicklungsumgebung und Installationsplanung

Die folgende Bestandsaufnahme beschreibt **Phase 0.4.S.1 vor der
Installation**. Der aktuelle Stand nach Freigabe steht im
[Build- und Prüfbericht](./Phase04S2_Progress.md).

Nicht destruktiv geprüft am 25.11.2026:

| Komponente | Beobachtung |
|---|---|
| Windows | Windows 11 Pro 26H2, Build 26300.10075 |
| RAM | 16.397.952 KiB sichtbar; bei Messung 2.451.572 KiB frei, stark schwankend |
| Laufwerk C | bei Messung 524.295.393.280 Bytes frei |
| Node / npm | 24.18.0 / 11.16.0 |
| Git | 2.56.1.windows.1, unter `C:\Program Files\Git\cmd\git.exe`, nicht im PATH |
| Python | nur WindowsApps-Stub im PATH; ausführbarer Interpreter nicht nachgewiesen |
| CMake, Ninja, Make, emcc, emsdk, Docker, Podman, Nix | nicht im PATH gefunden; nicht als systemweit definitiv abwesend bewiesen |
| WSL | `wsl.exe --version`: 2.4.13.0, Kernel 5.15.167.4-1; keine Distribution installiert. WSL2-Betrieb einer Distribution nicht getestet |

Es wurden keine Programme installiert, Windows-Funktionen aktiviert oder
Systemeinstellungen verändert. Speicherangaben sind Momentaufnahmen.

## Vergleich

| Umgebung | Installation / lokaler Betrieb | Anpassung / Automatisierung | Wartbarkeit | Reproduzierbarkeit, Ressourcen, Risiken |
|---|---|---|---|---|
| A Windows + emsdk | Python, emsdk sowie Bash, Make, Tcl, Perl und Build-Werkzeuge nötig; lokal | Bash-/Linux-Pfade, Nix-Source-Integration und OpenSSL-Konfiguration portieren | eigener Windows-Port dauerhaft zu pflegen | höhere Abweichung vom Upstream; Toolchain und alle Downloads pinnen |
| B WSL2 Linux | WSL-Programm vorhanden; Linux-Distribution und ggf. Windows-Funktionen/Neustart fehlen | Linux-Skripte grundsätzlich passend, allein nicht gepinnt | Paketversionen und Linux-Umgebung separat pflegen | lokale Linux-Dateisystemleistung, VM-RAM; Pakete müssen festgelegt werden |
| C Docker/Podman | weder CLI im PATH; Engine und unter Windows typischerweise Linux-Backend nötig | automatisierbar, Containerdatei muss erstellt werden | Containerrezept und Sicherheitsupdates pflegen | Image-Digest, Build-Rezepte und Netzquellen pinnen; Daemon-Rechte, Cache und Ressourcen prüfen |
| D WSL2 + Nix | Distribution plus Nix-Installation nötig | Upstream-Flake als Ausgangspunkt; Shell-Abhängigkeiten vervollständigen | nah an Upstream, Lockfile und Abweichungen pflegen | bevorzugt für Referenznähe; Lockfile und Compiler fixieren, aber `nix develop` allein ist nicht hermetisch |
| E GitHub Actions | kein lokaler Build; gehosteter Linux-Runner | gute Automatisierung, Upstream verwendet Actions | Workflow, Action-Pins und Runneränderungen überwachen | `ubuntu-latest`/Tags/Caches sind beweglich; Runnerimage, Actions und Artefakte pinnen. Externe Übertragung nur nach ausdrücklicher Zustimmung und falls zulässig |

Empfehlung **D**, später um einen explizit freigegebenen unabhängigen
CI-Nachbau ergänzen. Das Flake enthält die historischen emcc- und
SQLCipher-Pins, aber `build-wasm.sh` benötigt `rsync`, das in den
angegebenen Shell-Inputs nicht explizit aufgeführt ist. Host-PATH und
Upstream-Download von OpenSSL ohne verifizierten Hash sind offene
Reproduzierbarkeitsrisiken. Einen vollständigen unveränderten Build unter
Windows oder WSL haben wir nicht ausgeführt.

## Mögliche Installation – ausschließlich nach ausdrücklicher Zustimmung

Voraussetzungen: Administratorrechte für erforderliche Windows-Funktionen,
Hardwarevirtualisierung, ausreichend Speicher und Netz; gegebenenfalls
Neustart. Die folgenden Befehle sind **Anleitung, nicht ausgeführt**. Einen
exakten Distributionsnamen erst nach Ausgabe des ersten Befehls auswählen:

```powershell
wsl.exe --list --online
wsl.exe --install --distribution Ubuntu-24.04
wsl.exe --list --verbose
```

Falls `Ubuntu-24.04` nicht angeboten wird, nicht raten; verfügbare unterstützte
Distribution auswählen. Nach Neustart Erstinitialisierung und Benutzerkonto
abschließen. Falls die Ausgabe nicht Version 2 zeigt, nur nach Zustimmung:

```powershell
wsl.exe --set-version Ubuntu-24.04 2
```

In der Distribution nach separater Zustimmung Grundwerkzeuge installieren
(Paketquellen und Versionen vor dem Referenzbau dokumentieren):

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git xz-utils
```

Nix benötigt für `/nix` ggf. `sudo`. Den aktuellen offiziellen Installer
separat herunterladen, Inhalt und Herkunft gemäß Herstelleranleitung prüfen;
erst danach ausführen. Er ist ein beweglicher Einstieg und noch kein
versionsfixierter reproduzierbarer Toolchain-Pin:

```bash
curl --proto '=https' --tlsv1.2 -fsSLo "$HOME/nix-installer" https://nixos.org/nix/install
less "$HOME/nix-installer"
sh "$HOME/nix-installer" --no-daemon
```

Nach Anbieteranleitung eine neue Shell öffnen und `nix --version` prüfen;
für Flakes z. B. `nix --extra-experimental-features 'nix-command flakes'
develop` verwenden. `nix develop` lädt zahlreiche Abhängigkeiten herunter;
auch dies erfordert vorherige Zustimmung. Der Upstream-Checkout und
Buildbefehle müssen in einem **separaten** Arbeitsverzeichnis stattfinden,
nicht unter der vorhandenen `dist`- oder `vendor`-Struktur.

Für den späteren **separaten experimentellen** Test von emsdk 7.0.1 kann in
WSL nach erneuter Zustimmung und nach Herkunftsprüfung des Upstreams folgender
Weg verwendet werden. Dies ersetzt nicht den zunächst geforderten
Nix-Referenzbau; erfordert Python 3 und lädt weitere Toolchain-Dateien:

```bash
sudo apt-get install -y python3
mkdir -p "$HOME/sqlcipher-tools"
git clone https://github.com/emscripten-core/emsdk.git "$HOME/sqlcipher-tools/emsdk"
git -C "$HOME/sqlcipher-tools/emsdk" checkout --detach a7c808831a666cc903fedb906c171a718cd97341
git -C "$HOME/sqlcipher-tools/emsdk" rev-parse HEAD
```

Commit/Tag und Herkunft unabhängig prüfen, heruntergeladene Toolchain-Pakete
und deren Hashes erfassen. Erst danach:

```bash
cd "$HOME/sqlcipher-tools/emsdk"
./emsdk install 7.0.1
./emsdk activate 7.0.1
source ./emsdk_env.sh
emcc --version
```

Das Aktivieren ändert emsdk-Konfigurationsdateien und `source` den PATH der
aktuellen Shell. Referenz- und Update-Umgebung nicht vermischen; ob die
Upstream-Buildskripte 7.0.1 unverändert unterstützen, ist ungeprüft.

Quellen: [Microsoft WSL](https://learn.microsoft.com/en-us/windows/wsl/install),
[Nix-Installation](https://nixos.org/download/),
[emsdk](https://emscripten.org/docs/getting_started/downloads.html),
[GitHub-Runner](https://docs.github.com/en/actions/reference/runners/github-hosted-runners).
