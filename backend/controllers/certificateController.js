const Certificate = require('../models/Certificate');
const certificateService = require('../services/certificateService');
const { validateCertificatePayload } = require('../utils/validators');
const { ApiError, sendSuccess } = require('../utils/responseHandler');

async function generateCertificate(req, res, next) {
  try {
    const category = req.body.category || 'academic';
    if (category === 'academic') {
      const { valid, errors } = validateCertificatePayload(req.body);
      if (!valid) {
        throw new ApiError(400, errors.join(' '));
      }
    } else if (!req.body.studentId) {
      throw new ApiError(400, 'Student ID is required.');
    }

    const certificate = await certificateService.generateCertificate(req.body);
    return sendSuccess(res, 201, {
      message: 'Certificate generated successfully.',
      certificate
    });
  } catch (err) {
    return next(err);
  }
}

async function getHackathonSelection(req, res, next) {
  try {
    const students = await certificateService.getOrCreateHackathonSelection();
    return sendSuccess(res, 200, { total: students.length, students });
  } catch (err) {
    return next(err);
  }
}

async function bulkGenerateCertificates(req, res, next) {
  try {
    const category = req.body.category;
    const summary = await certificateService.bulkGenerateCertificates(category);
    return sendSuccess(res, 200, {
      message: `Generated ${summary.newlyGenerated} new sample/demo certificates (${summary.totalTargetStudents} total in category).`,
      ...summary
    });
  } catch (err) {
    return next(err);
  }
}

async function confirmCertificate(req, res, next) {
  try {
    const certificateId = req.params.certificateId || req.body.certificateId;
    const certificate = await certificateService.confirmCertificate(certificateId, req.body);
    return sendSuccess(res, 200, {
      message: 'Certificate approved and confirmed by Admin.',
      certificate
    });
  } catch (err) {
    return next(err);
  }
}

async function getBlockchainHistory(req, res, next) {
  try {
    const certs = await Certificate.find({
      $or: [
        { blockchainRegistered: true },
        { registrationStatus: { $in: ['REGISTERED ON BLOCKCHAIN', 'REGISTRATION FAILED', 'REVOKED'] } }
      ]
    }).sort({ updatedAt: -1 });
    return sendSuccess(res, 200, {
      history: certs.map(certificateService.formatCertificateResponse)
    });
  } catch (err) {
    return next(err);
  }
}

async function getCertificates(req, res, next) {
  try {
    const filter = req.user.role === 'student' ? { studentId: req.user.studentId } : {};
    const certs = await Certificate.find(filter).sort({ createdAt: -1 });
    return sendSuccess(res, 200, {
      certificates: certs.map(certificateService.formatCertificateResponse)
    });
  } catch (err) {
    return next(err);
  }
}

async function getCertificateById(req, res, next) {
  try {
    const certificateId = req.params.certificateId || req.params.id;
    const certificate = await certificateService.getCertificateById(certificateId, req.user);
    return sendSuccess(res, 200, { certificate });
  } catch (err) {
    return next(err);
  }
}

async function downloadCertificate(req, res, next) {
  try {
    const certificateId = req.params.certificateId || req.params.id;
    const filePath = await certificateService.getCertificateFilePath(certificateId, req.user);
    return res.download(filePath, `certificate-${certificateId}.pdf`);
  } catch (err) {
    return next(err);
  }
}

async function registerCertificate(req, res, next) {
  try {
    const certificateId = req.params.certificateId || req.body.certificateId;
    if (!certificateId) {
      throw new ApiError(400, 'Certificate ID is required.');
    }
    const certificate = await certificateService.registerCertificate(certificateId);
    return sendSuccess(res, 200, {
      message: 'Certificate registered on blockchain.',
      certificate
    });
  } catch (err) {
    return next(err);
  }
}

async function revokeCertificate(req, res, next) {
  try {
    const certificateId = req.params.certificateId || req.body.certificateId;
    const reason = (req.body.reason || '').trim();
    if (!certificateId) {
      throw new ApiError(400, 'Certificate ID is required.');
    }
    if (!reason) {
      throw new ApiError(400, 'Revocation reason is required.');
    }

    const certificate = await certificateService.revokeCertificate(certificateId, reason);
    return sendSuccess(res, 200, {
      message: 'Certificate revoked successfully.',
      certificate,
      blockchainTxRef: certificate.revocationTxHash
    });
  } catch (err) {
    return next(err);
  }
}

async function getRegistrationSummary(req, res, next) {
  try {
    const summary = await certificateService.getRegistrationSummary();
    return sendSuccess(res, 200, summary);
  } catch (err) {
    return next(err);
  }
}

async function bulkRegisterCertificates(req, res, next) {
  try {
    const category = (req.body && req.body.category) || 'all';
    const result = await certificateService.bulkRegisterCertificates(category);
    return sendSuccess(res, 200, {
      message: `Bulk registration finished. Newly registered: ${result.newlyRegistered}, Skipped (Sample/Demo or Unapproved): ${result.skippedDemoOrUnapproved}, Failed: ${result.failed}.`,
      ...result
    });
  } catch (err) {
    return next(err);
  }
}

async function testBlockchainRegistration(req, res, next) {
  try {
    const result = await certificateService.runTestBlockchainRegistration();
    return sendSuccess(res, 200, {
      message: 'Explicit test certificate registered and verified on blockchain.',
      result
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  generateCertificate,
  getHackathonSelection,
  bulkGenerateCertificates,
  confirmCertificate,
  getBlockchainHistory,
  getRegistrationSummary,
  bulkRegisterCertificates,
  testBlockchainRegistration,
  getCertificates,
  getCertificateById,
  downloadCertificate,
  registerCertificate,
  revokeCertificate
};
