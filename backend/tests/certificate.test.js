const test = require('node:test');
const assert = require('node:assert/strict');
const { generateHash } = require('../services/hashService');
const { generateCertificateId } = require('../utils/generateCertificateId');
const { validateStudentPayload, validateCertificatePayload } = require('../utils/validators');

test('generateHash produces deterministic 64-char SHA-256 hex digest and detects 1-byte changes', () => {
  const buf1 = Buffer.from('Academic Certificate PDF Bytes v1');
  const buf2 = Buffer.from('Academic Certificate PDF Bytes v2');

  const hash1 = generateHash(buf1);
  const hash1Repeat = generateHash(buf1);
  const hash2 = generateHash(buf2);

  assert.equal(hash1.length, 64);
  assert.match(hash1, /^[a-f0-9]{64}$/);
  assert.equal(hash1, hash1Repeat);
  assert.notEqual(hash1, hash2);
});

test('generateCertificateId produces unique formatted IDs', () => {
  const id1 = generateCertificateId();
  const id2 = generateCertificateId();
  assert.match(id1, /^CERT-\d{4}-[A-F0-9]{8}$/);
  assert.notEqual(id1, id2);
});

test('student and certificate payload validators reject missing required fields', () => {
  const badStudent = validateStudentPayload({ studentName: 'Test' });
  assert.equal(badStudent.valid, false);
  assert.ok(badStudent.errors.length > 0);

  const badCert = validateCertificatePayload({ studentId: 'S001' });
  assert.equal(badCert.valid, false);
  assert.ok(badCert.errors.length > 0);
});
