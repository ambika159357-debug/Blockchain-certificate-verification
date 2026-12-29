const test = require('node:test');
const assert = require('node:assert/strict');
const verificationService = require('../services/verificationService');
const Certificate = require('../models/Certificate');
const VerificationHistory = require('../models/VerificationHistory');
const blockchainService = require('../services/blockchainService');
const { generateHash } = require('../services/hashService');

test('verification service defines all required verification outcome statuses', () => {
  assert.equal(verificationService.STATUSES.VALID, 'VALID CERTIFICATE');
  assert.equal(verificationService.STATUSES.MODIFIED, 'CERTIFICATE MODIFIED');
  assert.equal(verificationService.STATUSES.REVOKED, 'CERTIFICATE REVOKED');
  assert.equal(verificationService.STATUSES.NOT_FOUND, 'CERTIFICATE NOT FOUND');
  assert.equal(verificationService.STATUSES.UNAVAILABLE, 'VERIFICATION_UNAVAILABLE');
});

test('verifyUploadedPdf handles VALID, MODIFIED, REVOKED, NOT FOUND, and UNAVAILABLE states', async () => {
  const origCertFindOne = Certificate.findOne;
  const origHistoryCreate = VerificationHistory.create;
  const origVerifyOnChain = blockchainService.verifyCertificateOnChain;

  VerificationHistory.create = async () => ({ _id: 'h1' });

  const originalPdf = Buffer.from('PDF-BYTES-CERT-2026-AABBCCDD-ORIGINAL');
  const originalHash = generateHash(originalPdf);
  const modifiedPdf = Buffer.from('PDF-BYTES-CERT-2026-AABBCCDD-TAMPERED');

  const fakeCert = {
    certificateId: 'CERT-2026-AABBCCDD',
    sha256Hash: originalHash,
    blockchainTransactionHash: '0xtx123',
    isDemo: false,
    confirmedByAdmin: true,
    revoked: false,
    certificateDetails: {
      studentName: 'Aarav Sharma',
      institutionName: 'NIT',
      issueDate: new Date('2026-12-17')
    }
  };

  // 1. VALID CERTIFICATE
  Certificate.findOne = async () => fakeCert;
  blockchainService.verifyCertificateOnChain = async () => ({
    exists: true,
    hashMatches: true,
    revoked: false
  });
  const validRes = await verificationService.verifyUploadedPdf(originalPdf, { id: 'v1', role: 'verifier' });
  assert.equal(validRes.status, 'VALID CERTIFICATE');
  assert.equal(validRes.studentName, undefined);

  // 2. CERTIFICATE MODIFIED
  blockchainService.verifyCertificateOnChain = async () => ({
    exists: true,
    hashMatches: false,
    revoked: false
  });
  const modRes = await verificationService.verifyUploadedPdf(modifiedPdf, { id: 'v1', role: 'verifier' });
  assert.equal(modRes.status, 'CERTIFICATE MODIFIED');

  // 3. CERTIFICATE REVOKED
  blockchainService.verifyCertificateOnChain = async () => ({
    exists: true,
    hashMatches: true,
    revoked: true
  });
  const revRes = await verificationService.verifyUploadedPdf(originalPdf, { id: 'v1', role: 'verifier' });
  assert.equal(revRes.status, 'CERTIFICATE REVOKED');

  // 4. CERTIFICATE NOT FOUND
  Certificate.findOne = async () => null;
  const notFoundRes = await verificationService.verifyUploadedPdf(Buffer.from('UNKNOWN'), { id: 'v1', role: 'verifier' });
  assert.equal(notFoundRes.status, 'CERTIFICATE NOT FOUND');

  // 5. VERIFICATION_UNAVAILABLE
  Certificate.findOne = async () => fakeCert;
  blockchainService.verifyCertificateOnChain = async () => {
    throw new Error('Blockchain node is unreachable.');
  };
  const unavailRes = await verificationService.verifyUploadedPdf(originalPdf, { id: 'v1', role: 'verifier' });
  assert.equal(unavailRes.status, 'VERIFICATION_UNAVAILABLE');

  Certificate.findOne = origCertFindOne;
  VerificationHistory.create = origHistoryCreate;
  blockchainService.verifyCertificateOnChain = origVerifyOnChain;
});
