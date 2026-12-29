const test = require('node:test');
const assert = require('node:assert/strict');
const { CONTRACT_ABI } = require('../config/contractConfig');
const blockchainService = require('../services/blockchainService');

test('contractConfig exposes required CertificateVerification ABI signatures', () => {
  const abiText = CONTRACT_ABI.join('\n');
  assert.ok(abiText.includes('registerCertificate'));
  assert.ok(abiText.includes('getCertificate'));
  assert.ok(abiText.includes('verifyCertificate'));
  assert.ok(abiText.includes('revokeCertificate'));
  assert.ok(abiText.includes('checkCertificateStatus'));
});

test('blockchainService returns VERIFICATION_UNAVAILABLE when RPC node is unreachable', async () => {
  process.env.BLOCKCHAIN_RPC_URL = 'http://127.0.0.1:19999';
  process.env.CONTRACT_ADDRESS = '0x0000000000000000000000000000000000000001';

  await assert.rejects(
    () => blockchainService.getCertificateFromChain('CERT-TEST-0001'),
    (err) => err.statusCode === 503 || err.statusCode === 502
  );
});
