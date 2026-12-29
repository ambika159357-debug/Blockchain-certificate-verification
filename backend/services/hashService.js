const crypto = require('crypto');

/**
 * Generates a 64-character lowercase hexadecimal SHA-256 digest
 * from the exact bytes of a file buffer.
 * @param {Buffer} fileBuffer
 * @returns {string}
 */
function generateHash(fileBuffer) {
  if (!Buffer.isBuffer(fileBuffer)) {
    throw new Error('File buffer is required for SHA-256 hash generation.');
  }
  return crypto.createHash('sha256').update(fileBuffer).digest('hex');
}

module.exports = { generateHash };
