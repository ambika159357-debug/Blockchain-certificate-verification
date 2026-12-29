const Student = require('../models/Student');
const Certificate = require('../models/Certificate');
const VerificationHistory = require('../models/VerificationHistory');
const certificateService = require('../services/certificateService');
const { sendSuccess } = require('../utils/responseHandler');

async function getAdminDashboard(req, res, next) {
  try {
    const [
      totalStudents,
      totalCertificatesIssued,
      totalCertificatesRegistered,
      totalCertificatesRevoked,
      totalVerificationRequests
    ] = await Promise.all([
      Student.countDocuments({ isActive: true }),
      Certificate.countDocuments(),
      Certificate.countDocuments({ blockchainRegistered: true }),
      Certificate.countDocuments({ revoked: true }),
      VerificationHistory.countDocuments()
    ]);

    return sendSuccess(res, 200, {
      totalStudents,
      totalCertificatesIssued,
      totalCertificatesRegistered,
      totalCertificatesRevoked,
      totalVerificationRequests
    });
  } catch (err) {
    return next(err);
  }
}

async function getStudentDashboard(req, res, next) {
  try {
    const student = await Student.findOne({
      $or: [{ studentId: req.user.studentId }, { email: req.user.email }]
    });

    const studentId = student ? student.studentId : req.user.studentId;
    const certs = studentId ? await Certificate.find({ studentId }).sort({ createdAt: -1 }) : [];

    return sendSuccess(res, 200, {
      profile: student
        ? {
            ...student.toObject(),
            studentName: student.name,
            courseName: student.course
          }
        : null,
      totalCertificates: certs.length,
      registeredCertificates: certs.filter((c) => c.blockchainRegistered).length,
      certificates: certs.map(certificateService.formatCertificateResponse)
    });
  } catch (err) {
    return next(err);
  }
}

async function getVerifierDashboard(req, res, next) {
  try {
    const filter = { verifierId: req.user.id };
    const [totalVerifications, validCount, modifiedCount, revokedCount] = await Promise.all([
      VerificationHistory.countDocuments(filter),
      VerificationHistory.countDocuments({ ...filter, verificationResult: 'VALID CERTIFICATE' }),
      VerificationHistory.countDocuments({ ...filter, verificationResult: 'CERTIFICATE MODIFIED' }),
      VerificationHistory.countDocuments({ ...filter, verificationResult: 'CERTIFICATE REVOKED' })
    ]);

    return sendSuccess(res, 200, {
      totalVerifications,
      validCount,
      modifiedCount,
      revokedCount,
      flaggedCount: modifiedCount + revokedCount
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getAdminDashboard,
  getStudentDashboard,
  getVerifierDashboard
};
