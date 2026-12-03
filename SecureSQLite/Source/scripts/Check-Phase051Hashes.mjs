import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const [sourcePath, packagePath] = process.argv.slice(2);
if (!sourcePath || !packagePath) throw new Error('Provide the source and packaged SQLCipher module paths.');

const expectedModuleHash = '57522152F9C1A0094346599F4301A4A16197B82551068F59A3949FC658B5013F';
const expectedWasmHash = '29F23A15901BE98F9A42731EA42D9D903A89DA9FFE8858C5A27F4311E9801A44';
const expectedWasmLength = 3216436;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex').toUpperCase();
const source = await readFile(sourcePath);
const packaged = await readFile(packagePath);
assert.equal(sha256(source), expectedModuleHash, 'The SQLCipher JavaScript source hash changed.');
assert.equal(sha256(packaged), expectedModuleHash, 'The packaged SQLCipher JavaScript hash changed.');

const { default: initializeSqlCipher } = await import(pathToFileURL(sourcePath).href);
const originalInstantiate = WebAssembly.instantiate;
let wasm;
WebAssembly.instantiate = async function (binary, imports) {
  if (binary instanceof ArrayBuffer) wasm = Buffer.from(binary);
  else if (ArrayBuffer.isView(binary)) wasm = Buffer.from(binary.buffer, binary.byteOffset, binary.byteLength);
  return originalInstantiate.call(this, binary, imports);
};
try {
  await initializeSqlCipher();
} finally {
  WebAssembly.instantiate = originalInstantiate;
}
assert.ok(wasm, 'The SQLCipher runtime did not instantiate a captured WebAssembly binary.');
assert.equal(wasm.byteLength, expectedWasmLength, 'The embedded WebAssembly byte length changed.');
assert.equal(sha256(wasm), expectedWasmHash, 'The embedded WebAssembly SHA-256 changed.');
console.log(JSON.stringify({
  sqlCipherJavaScriptSha256: sha256(source),
  embeddedWasmBytes: wasm.byteLength,
  embeddedWasmSha256: sha256(wasm)
}, null, 2));
