const VerificationHistory = require('../models/VerificationHistory');
const verificationService = require('../services/verificationService');
const { ApiError, sendSuccess } = require('../utils/responseHandler');

async function verifyUpload(req, res, next) {
  try {
    if (!req.file || !req.file.buffer) {
      throw new ApiError(400, 'Please upload a valid PDF certificate file.');
    }

    const suppliedCertId = req.body && req.body.certificateId ? req.body.certificateId.trim() : null;
    const result = await verificationService.verifyUploadedPdf(req.file.buffer, req.user, suppliedCertId);
    return sendSuccess(res, 200, result);
  } catch (err) {
    return next(err);
  }
}

async function verifyById(req, res, next) {
  try {
    const certificateId = req.params.certificateId || req.params.id;
    if (!certificateId) {
      throw new ApiError(400, 'Certificate ID is required.');
    }

    const result = await verificationService.verifyByCertificateId(certificateId.trim(), req.user);
    return sendSuccess(res, 200, result);
  } catch (err) {
    return next(err);
  }
}

async function getVerificationHistory(req, res, next) {
  try {
    const filter = req.user.role === 'verifier' ? { verifierId: req.user.id } : {};
    const logs = await VerificationHistory.find(filter).sort({ verifiedAt: -1 }).limit(200);

    return sendSuccess(res, 200, {
      history: logs.map((log) => ({
        id: log._id,
        certificateId: log.certificateId,
        result: log.verificationResult,
        status: log.verificationResult,
        verifiedAt: log.verifiedAt,
        verifier: req.user.role === 'admin' ? log.verifierEmail || 'Verifier' : 'Self'
      }))
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  verifyUpload,
  verifyById,
  getVerificationHistory
};
