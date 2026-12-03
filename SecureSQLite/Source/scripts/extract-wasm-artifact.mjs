import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const bundlePath = process.argv[2];
const outputPath = process.argv[3];
if (!bundlePath) {
  throw new Error('Usage: node scripts/extract-wasm-artifact.mjs <sqlcipher.mjs> [output.wasm]');
}

const resolvedBundle = path.resolve(bundlePath);
const originalInstantiate = WebAssembly.instantiate;
let captured = null;
WebAssembly.instantiate = async function (binary, imports) {
  if (!captured) captured = new Uint8Array(binary instanceof ArrayBuffer
    ? binary
    : binary.buffer.slice(binary.byteOffset, binary.byteOffset + binary.byteLength));
  return originalInstantiate.call(WebAssembly, binary, imports);
};

try {
  const moduleFactory = (await import(pathToFileURL(resolvedBundle).href)).default;
  await moduleFactory();
} finally {
  WebAssembly.instantiate = originalInstantiate;
}

if (!captured) throw new Error('WebAssembly.instantiate received no binary.');
if (!WebAssembly.validate(captured)) throw new Error('Captured WASM failed validation.');
const magic = Array.from(captured.slice(0, 8))
  .map(value => value.toString(16).padStart(2, '0'))
  .join('');
if (magic !== '0061736d01000000') throw new Error(`Invalid WASM magic: ${magic}`);

const sha256 = crypto.createHash('sha256').update(captured).digest('hex');
if (outputPath) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, captured);
}
console.log(JSON.stringify({
  bundle: resolvedBundle,
  embeddedBytes: captured.length,
  magic,
  webAssemblyValidated: true,
  sha256,
  output: outputPath ? path.resolve(outputPath) : null
}, null, 2));
