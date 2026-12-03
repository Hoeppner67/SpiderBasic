# WASM-Artefakt-Verifikation

Das eingebettete WASM wurde durch Abfangen des tatsächlichen Arguments von
`WebAssembly.instantiate` extrahiert:

- Größe: 3.216.436 Byte
- Magic: `0061736d01000000`
- SHA-256: `29f23a15901be98f9a42731ea42d9d903a89da9ffe8858c5a27f4311e9801a44`
- `WebAssembly.validate`: erfolgreich

Der zweite Clean Build erzeugte dieselbe Größe und denselben Hash.
