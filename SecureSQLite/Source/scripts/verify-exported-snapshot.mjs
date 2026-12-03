import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';

const snapshotPath = process.argv[2];
const reportPath = process.argv[3];

function fail(code, message) {
  console.error(`FAIL ${code}: ${message}`);
  process.exitCode = 1;
}

function sha256(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

if (!snapshotPath || !reportPath) {
  fail('ERR_USAGE', 'Usage: node scripts/verify-exported-snapshot.mjs <file.sbsnap> <reference.json>');
  process.exit();
}
if (!fs.existsSync(snapshotPath)) fail('ERR_FILE_MISSING', snapshotPath);
if (!fs.existsSync(reportPath)) fail('ERR_REPORT_MISSING', reportPath);
if (process.exitCode) process.exit();

const bytes = fs.readFileSync(snapshotPath);
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
const magic = bytes.subarray(0, 8).toString('ascii');
const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const size = bytes.byteLength;
const actualHash = sha256(bytes);
const expectedSize = report.expectedFileSize;
const expectedHash = report.expectedSnapshotSha256;
const preparedHash = report.preparedBlobSha256;

const checks = [];
function check(id, passed, detail) {
  checks.push({ id, passed, detail });
  if (!passed) fail(id, detail);
}

check('F01', fs.existsSync(snapshotPath), 'Downloaded file exists');
check('F02', size === expectedSize, `Size ${size} expected ${expectedSize}`);
check('F03', actualHash === expectedHash, `SHA-256 ${actualHash} expected ${expectedHash}`);
check('F04', actualHash === preparedHash, actualHash === preparedHash
  ? `Snapshot and prepared blob hashes match: ${actualHash}`
  : `Snapshot and prepared blob hashes differ: ${actualHash} / ${preparedHash}`);
check('F05', magic === 'SBSNAUTH', magic === 'SBSNAUTH'
  ? 'Magic matches SBSNAUTH'
  : `Magic ${JSON.stringify(magic)} is not SBSNAUTH`);
check('F06', size >= 56 + 16 + 32, size >= 56 + 16 + 32
  ? 'File length is not shorter than a minimum snapshot'
  : 'File is shorter than a minimum snapshot');

const version = view.getUint16(8, false);
const algorithm = view.getUint16(10, false);
const profile = view.getUint32(12, false);
const generation = view.getBigUint64(32, false);
const revision = view.getBigUint64(40, false);
const databaseLength = view.getBigUint64(48, false);

check('F07', version === 1, `Format version ${version}`);
check('F08', algorithm === 1, `Algorithm ID ${algorithm}`);
check('F09', profile === 1, `Snapshot profile ${profile}`);
check('F10', size === 56 + Number(databaseLength) + 32, size === 56 + Number(databaseLength) + 32
  ? 'Declared length matches actual length'
  : 'Declared length differs from actual length');
check('F11', databaseLength >= 16n && databaseLength <= 72n * 1024n * 1024n, databaseLength >= 16n && databaseLength <= 72n * 1024n * 1024n
  ? 'Database length is within the 72 MiB evaluation range'
  : 'Database length outside 72 MiB evaluation range');
check('F12', generation >= 1n && revision >= 1n, generation >= 1n && revision >= 1n
  ? 'Generation and revision are valid positive integers'
  : 'Generation or revision is invalid');
check('F13', size <= 75497560, size <= 75497560
  ? 'File is within the 75.497.560-byte maximum'
  : 'File exceeds 75.497.560-byte maximum');
check('F14', Number(databaseLength) >= 16, Number(databaseLength) >= 16
  ? 'Encrypted database length is not too short'
  : 'Encrypted database is too short');
check('F15', bytes.byteLength === size, bytes.byteLength === size
  ? 'In-memory and file lengths match'
  : 'In-memory length mismatch');

console.log(JSON.stringify({
  verifier: 'independent structural/byte verifier',
  file: path.resolve(snapshotPath),
  report: path.resolve(reportPath),
  fileSize: size,
  sha256: actualHash,
  magic,
  formatVersion: version,
  algorithmId: algorithm,
  snapshotProfile: profile,
  headerLength: 56,
  hmacLength: 32,
  declaredDatabaseLength: Number(databaseLength),
  candidateGeneration: Number(generation),
  dataRevision: Number(revision),
  hmacFieldPresent: size >= 56 + Number(databaseLength) + 32,
  cryptographicHmacValidated: false,
  hmacLimitation: 'This independent verifier has no DEK and cannot validate HMAC cryptographically',
  checks,
  passed: !process.exitCode
}, null, 2));
