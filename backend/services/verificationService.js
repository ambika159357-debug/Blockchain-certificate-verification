const Certificate = require('../models/Certificate');
const VerificationHistory = require('../models/VerificationHistory');
const { generateHash } = require('./hashService');
const blockchainService = require('./blockchainService');

const STATUSES = {
  VALID: 'VALID CERTIFICATE',
  MODIFIED: 'CERTIFICATE MODIFIED',
  REVOKED: 'CERTIFICATE REVOKED',
  NOT_FOUND: 'CERTIFICATE NOT FOUND',
  UNAVAILABLE: 'VERIFICATION_UNAVAILABLE'
};

async function recordHistory({ certificateId, result, uploadedFileHash, user }) {
  return VerificationHistory.create({
    certificateId: certificateId || null,
    verificationResult: result,
    uploadedFileHash: uploadedFileHash || null,
    verifierId: user ? user.id : null,
    verifierEmail: user ? user.email : null,
    verifiedAt: new Date()
  });
}

function extractCertificateIdFromPdf(fileBuffer) {
  try {
    const text = fileBuffer.toString('latin1');
    const match = text.match(/CERT-\d{4}-[A-F0-9]{4,}/i);
    return match ? match[0].toUpperCase() : null;
  } catch (_) {
    return null;
  }
}

async function verifyUploadedPdf(fileBuffer, user, suppliedCertificateId = null) {
  const uploadedHash = generateHash(fileBuffer);
  const cleanedSuppliedId = suppliedCertificateId ? String(suppliedCertificateId).trim() : null;

  let cert = null;
  if (cleanedSuppliedId) {
    cert = await Certificate.findOne({ certificateId: cleanedSuppliedId });
  } else {
    cert = await Certificate.findOne({ sha256Hash: uploadedHash });
    if (!cert) {
      const extractedId = extractCertificateIdFromPdf(fileBuffer);
      if (extractedId) {
        cert = await Certificate.findOne({ certificateId: extractedId });
      }
    }
  }

  if (!cert) {
    const verifiedAt = new Date();
    await recordHistory({
      certificateId: cleanedSuppliedId || null,
      result: STATUSES.NOT_FOUND,
      uploadedFileHash: uploadedHash,
      user
    });
    return {
      status: STATUSES.NOT_FOUND,
      certificateId: cleanedSuppliedId || null,
      uploadedFileHash: uploadedHash,
      verificationMode: 'PDF_UPLOAD',
      verifiedAt
    };
  }

  if (cert.isDemo || !cert.confirmedByAdmin) {
    const verifiedAt = new Date();
    await recordHistory({
      certificateId: cert.certificateId,
      result: STATUSES.NOT_FOUND,
      uploadedFileHash: uploadedHash,
      user
    });
    return {
      status: STATUSES.NOT_FOUND,
      certificateId: cert.certificateId,
      isDemo: true,
      institution: cert.certificateDetails ? cert.certificateDetails.institutionName : undefined,
      issueDate: cert.certificateDetails ? cert.certificateDetails.issueDate : undefined,
      uploadedFileHash: uploadedHash,
      verificationMode: 'PDF_UPLOAD',
      verificationNote: 'DEMO CERTIFICATE: Sample/demo certificates are not genuine academic credentials and are not registered on the blockchain.',
      verifiedAt
    };
  }

  let chainResult;
  try {
    chainResult = await blockchainService.verifyCertificateOnChain(cert.certificateId, uploadedHash);
  } catch (err) {
    const verifiedAt = new Date();
    await recordHistory({
      certificateId: cert.certificateId,
      result: STATUSES.UNAVAILABLE,
      uploadedFileHash: uploadedHash,
      user
    });
    return {
      status: STATUSES.UNAVAILABLE,
      message: err.message,
      certificateId: cert.certificateId,
      uploadedFileHash: uploadedHash,
      verificationMode: 'PDF_UPLOAD',
      verifiedAt
    };
  }

  let status;
  if (!chainResult.exists) {
    status = STATUSES.NOT_FOUND;
  } else if (chainResult.revoked) {
    status = STATUSES.REVOKED;
  } else if (!chainResult.hashMatches) {
    status = STATUSES.MODIFIED;
  } else {
    status = STATUSES.VALID;
  }

  const verifiedAt = new Date();
  await recordHistory({
    certificateId: cert.certificateId,
    result: status,
    uploadedFileHash: uploadedHash,
    user
  });

  const details = cert.certificateDetails || {};
  return {
    status,
    certificateId: cert.certificateId,
    studentName: user && user.role === 'admin' ? details.studentName : undefined,
    institution: details.institutionName,
    issueDate: details.issueDate,
    blockchainTxRef: cert.blockchainTransactionHash,
    uploadedFileHash: uploadedHash,
    verificationMode: 'PDF_UPLOAD',
    verifiedAt
  };
}

async function verifyByCertificateId(certificateId, user) {
  const cert = await Certificate.findOne({ certificateId });
  if (!cert) {
    const verifiedAt = new Date();
    await recordHistory({
      certificateId,
      result: STATUSES.NOT_FOUND,
      user
    });
    return {
      status: STATUSES.NOT_FOUND,
      certificateId,
      verificationMode: 'ID_ONLY',
      verificationNote: 'ID-only verification confirms the registered blockchain record, not the integrity of an uploaded PDF.',
      verifiedAt
    };
  }

  if (cert.isDemo || !cert.confirmedByAdmin) {
    const verifiedAt = new Date();
    await recordHistory({
      certificateId: cert.certificateId,
      result: STATUSES.NOT_FOUND,
      user
    });
    return {
      status: STATUSES.NOT_FOUND,
      certificateId: cert.certificateId,
      isDemo: true,
      institution: cert.certificateDetails ? cert.certificateDetails.institutionName : undefined,
      issueDate: cert.certificateDetails ? cert.certificateDetails.issueDate : undefined,
      verificationMode: 'ID_ONLY',
      verificationNote: 'DEMO CERTIFICATE: Sample/demo certificates are not genuine academic credentials and are not registered on the blockchain.',
      verifiedAt
    };
  }

  let chainRecord;
  try {
    chainRecord = await blockchainService.getCertificateFromChain(certificateId);
  } catch (err) {
    const verifiedAt = new Date();
    await recordHistory({
      certificateId,
      result: STATUSES.UNAVAILABLE,
      user
    });
    return {
      status: STATUSES.UNAVAILABLE,
      message: err.message,
      certificateId,
      verificationMode: 'ID_ONLY',
      verifiedAt
    };
  }

  let status;
  if (!chainRecord.exists) {
    status = STATUSES.NOT_FOUND;
  } else if (chainRecord.revoked) {
    status = STATUSES.REVOKED;
  } else if (chainRecord.sha256Hash !== cert.sha256Hash) {
    status = STATUSES.MODIFIED;
  } else {
    status = STATUSES.VALID;
  }

  const verifiedAt = new Date();
  await recordHistory({
    certificateId: cert.certificateId,
    result: status,
    user
  });

  const details = cert.certificateDetails || {};
  return {
    status,
    certificateId: cert.certificateId,
    studentName: user && user.role === 'admin' ? details.studentName : undefined,
    institution: details.institutionName,
    issueDate: details.issueDate,
    blockchainTxRef: cert.blockchainTransactionHash,
    verificationMode: 'ID_ONLY',
    verificationNote: 'ID-only verification confirms the registered blockchain record and revocation status, not the integrity of an uploaded PDF.',
    verifiedAt
  };
}

module.exports = {
  STATUSES,
  verifyUploadedPdf,
  verifyByCertificateId
};
