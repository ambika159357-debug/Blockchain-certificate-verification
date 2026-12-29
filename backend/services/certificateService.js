const fs = require('fs');
const crypto = require('crypto');
const Student = require('../models/Student');
const Certificate = require('../models/Certificate');
const HackathonSelection = require('../models/HackathonSelection');
const { generateCertificateId } = require('../utils/generateCertificateId');
const { generateCertificatePdf } = require('./pdfService');
const { generateHash } = require('./hashService');
const blockchainService = require('./blockchainService');
const { ApiError } = require('../utils/responseHandler');

const FIXED_HACKATHON_USNS = ['1AK24CS008', '1AK24CS032', '1AK24CS006', '1AK24CS009'];
const DEFAULT_ISSUE_DATE = new Date('2026-12-17T00:00:00.000Z');

function computeRegistrationStatus(certDoc) {
  if (certDoc.revoked) return 'REVOKED';
  if (certDoc.blockchainRegistered && certDoc.blockchainTransactionHash) return 'REGISTERED ON BLOCKCHAIN';
  if (certDoc.registrationStatus === 'REGISTRATION FAILED') return 'REGISTRATION FAILED';
  if (certDoc.isDemo) return 'DEMO CERTIFICATE';
  if (!certDoc.confirmedByAdmin) return 'PENDING APPROVAL';
  return certDoc.registrationStatus || 'GENERATED';
}

function formatCertificateResponse(certDoc) {
  const details = certDoc.certificateDetails || {};
  const regStatus = computeRegistrationStatus(certDoc);
  return {
    id: certDoc._id,
    certificateId: certDoc.certificateId,
    studentId: certDoc.studentId,
    category: certDoc.category || 'academic',
    certificateType:
      certDoc.category === 'java_course'
        ? 'Java Course Completion'
        : certDoc.category === 'hackathon'
          ? 'Hackathon Participation'
          : 'Academic Certificate',
    isDemo: Boolean(certDoc.isDemo),
    confirmedByAdmin: certDoc.confirmedByAdmin !== false,
    certificateTitle: details.certificateTitle || 'ACADEMIC CERTIFICATE',
    studentName: details.studentName,
    course: details.course,
    learningPlatform: details.learningPlatform || '',
    eventName: details.eventName || '',
    department: details.department,
    institutionName: details.institutionName,
    academicYear: details.academicYear,
    issueDate: details.issueDate || DEFAULT_ISSUE_DATE,
    grade: details.grade,
    issuingAuthority: details.issuingAuthority || '',
    sha256Hash: certDoc.sha256Hash,
    blockchainTxRef: certDoc.blockchainTransactionHash,
    blockchainTransactionHash: certDoc.blockchainTransactionHash,
    blockchainRegistered: certDoc.blockchainRegistered,
    blockchainRegisteredAt: certDoc.blockchainRegisteredAt || null,
    registrationError: certDoc.registrationError || '',
    registrationStatus: regStatus,
    status: regStatus,
    revoked: certDoc.revoked,
    revocationReason: certDoc.revocationReason,
    issuedAt: certDoc.issuedAt,
    revokedAt: certDoc.revokedAt
  };
}

function buildCategoryDetails(student, category, overrides = {}) {
  const issueDate = overrides.issueDate ? new Date(overrides.issueDate) : DEFAULT_ISSUE_DATE;
  if (category === 'java_course') {
    return {
      certificateTitle: 'CERTIFICATE OF COURSE COMPLETION',
      course: 'OBJECT ORIENTED PROGRAMMING IN JAVA',
      learningPlatform: 'Infosys Springboard',
      eventName: '',
      department: student.department || 'Computer Science and Engineering',
      institutionName: student.collegeName || 'Akshaya Institute of Technology, Tumakuru',
      academicYear: student.academicYear || '2024-26',
      issueDate,
      grade: overrides.grade || '',
      issuingAuthority: overrides.issuingAuthority || 'Head of Department (CSE), AIT Tumakuru',
      isDemo: overrides.isDemo !== undefined ? Boolean(overrides.isDemo) : true,
      confirmedByAdmin: overrides.confirmedByAdmin !== undefined ? Boolean(overrides.confirmedByAdmin) : false
    };
  }

  if (category === 'hackathon') {
    return {
      certificateTitle: 'CERTIFICATE OF PARTICIPATION',
      course: 'HACKATHON PARTICIPATION',
      learningPlatform: '',
      eventName: 'HACKATHON',
      department: student.department || 'Computer Science and Engineering',
      institutionName: student.collegeName || 'Akshaya Institute of Technology, Tumakuru',
      academicYear: student.academicYear || '2024-26',
      issueDate,
      grade: '',
      issuingAuthority: overrides.issuingAuthority || 'Hackathon Organizing Committee, AIT Tumakuru',
      isDemo: overrides.isDemo !== undefined ? Boolean(overrides.isDemo) : true,
      confirmedByAdmin: overrides.confirmedByAdmin !== undefined ? Boolean(overrides.confirmedByAdmin) : false
    };
  }

  return {
    certificateTitle: overrides.certificateTitle || 'ACADEMIC CERTIFICATE',
    course: overrides.course || student.course,
    learningPlatform: overrides.learningPlatform || '',
    eventName: overrides.eventName || '',
    department: overrides.department || student.department,
    institutionName: overrides.institutionName || student.collegeName,
    academicYear: overrides.academicYear || student.academicYear,
    issueDate,
    grade: overrides.grade || '',
    issuingAuthority: overrides.issuingAuthority || 'Controller of Examinations / Principal',
    isDemo: Boolean(overrides.isDemo),
    confirmedByAdmin: overrides.confirmedByAdmin !== undefined ? Boolean(overrides.confirmedByAdmin) : true
  };
}

async function generateCertificate(payload) {
  const student = await Student.findOne({ studentId: payload.studentId.trim(), isActive: true });
  if (!student) {
    throw new ApiError(404, `No active student found with Student ID "${payload.studentId}". Register the student first.`);
  }

  const category = payload.category || 'academic';

  if (category !== 'academic' && !payload.forceNew) {
    const existingCategoryCert = await Certificate.findOne({ studentId: student.studentId, category });
    if (existingCategoryCert) {
      return formatCertificateResponse(existingCategoryCert);
    }
  }

  let certificateId = payload.certificateId ? payload.certificateId.trim() : generateCertificateId();
  const existing = await Certificate.findOne({ certificateId });
  if (existing) {
    throw new ApiError(409, `Certificate ID "${certificateId}" already exists.`);
  }

  const catDetails = buildCategoryDetails(student, category, payload);
  const details = {
    certificateId,
    studentName: student.name,
    studentId: student.studentId,
    ...catDetails
  };

  const { filePath, pdfBuffer } = await generateCertificatePdf(details);
  const sha256Hash = generateHash(pdfBuffer);

  const initialRegStatus = details.isDemo
    ? 'DEMO CERTIFICATE'
    : details.confirmedByAdmin
      ? 'GENERATED'
      : 'PENDING APPROVAL';

  const certDoc = await Certificate.create({
    certificateId,
    studentId: student.studentId,
    category,
    isDemo: details.isDemo,
    confirmedByAdmin: details.confirmedByAdmin,
    registrationStatus: initialRegStatus,
    certificateDetails: {
      certificateTitle: details.certificateTitle,
      studentName: details.studentName,
      studentId: details.studentId,
      course: details.course,
      learningPlatform: details.learningPlatform,
      eventName: details.eventName,
      department: details.department,
      institutionName: details.institutionName,
      academicYear: details.academicYear,
      issueDate: details.issueDate,
      grade: details.grade,
      issuingAuthority: details.issuingAuthority
    },
    filePath,
    sha256Hash,
    blockchainRegistered: false,
    revoked: false
  });

  return formatCertificateResponse(certDoc);
}

async function getOrCreateHackathonSelection() {
  const existing = await HackathonSelection.findOne({ selectionKey: 'default_hackathon' });
  if (existing && existing.students && existing.students.length === 10) {
    return existing.students;
  }

  const allStudents = await Student.find({ isActive: true }).sort({ studentId: 1 });
  const fixedStudents = allStudents.filter((s) => FIXED_HACKATHON_USNS.includes(s.studentId));
  const remainingStudents = allStudents.filter((s) => !FIXED_HACKATHON_USNS.includes(s.studentId));

  const pool = [...remainingStudents];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const randomSix = pool.slice(0, 6);
  const selected = [
    ...fixedStudents.map((s) => ({ ...s.toObject(), isFixed: true })),
    ...randomSix.map((s) => ({ ...s.toObject(), isFixed: false }))
  ].map((s) => ({
    studentId: s.studentId,
    name: s.name,
    email: s.email,
    department: s.department,
    course: s.course,
    collegeName: s.collegeName,
    academicYear: s.academicYear,
    isFixed: Boolean(s.isFixed)
  }));

  await HackathonSelection.findOneAndUpdate(
    { selectionKey: 'default_hackathon' },
    { $set: { students: selected } },
    { upsert: true, new: true }
  );

  return selected;
}

async function bulkGenerateCertificates(category, options = {}) {
  let targetStudents = [];
  if (category === 'java_course') {
    targetStudents = await Student.find({ isActive: true }).sort({ studentId: 1 });
  } else if (category === 'hackathon') {
    targetStudents = await getOrCreateHackathonSelection();
  } else {
    throw new ApiError(400, 'Bulk generation supports "java_course" or "hackathon" categories.');
  }

  const results = [];
  let createdCount = 0;

  for (const s of targetStudents) {
    const existing = await Certificate.findOne({ studentId: s.studentId, category });
    if (existing) {
      if (options.refreshPdf) {
        existing.certificateDetails.issueDate = DEFAULT_ISSUE_DATE;
        if (existing.isDemo && !existing.confirmedByAdmin) {
          existing.registrationStatus = 'DEMO CERTIFICATE';
        }
        const { filePath, pdfBuffer } = await generateCertificatePdf({
          certificateId: existing.certificateId,
          ...existing.certificateDetails.toObject(),
          isDemo: existing.isDemo,
          confirmedByAdmin: existing.confirmedByAdmin
        });
        existing.filePath = filePath;
        existing.sha256Hash = generateHash(pdfBuffer);
        await existing.save();
      }
      results.push(formatCertificateResponse(existing));
      continue;
    }

    const created = await generateCertificate({
      studentId: s.studentId,
      category,
      issueDate: DEFAULT_ISSUE_DATE,
      isDemo: true,
      confirmedByAdmin: false
    });
    createdCount += 1;
    results.push(created);
  }

  return {
    category,
    totalTargetStudents: targetStudents.length,
    newlyGenerated: createdCount,
    certificates: results
  };
}

async function confirmCertificate(certificateId, payload = {}) {
  const cert = await Certificate.findOne({ certificateId });
  if (!cert) {
    throw new ApiError(404, `Certificate "${certificateId}" not found.`);
  }

  cert.isDemo = false;
  cert.confirmedByAdmin = true;
  if (!cert.blockchainRegistered && !cert.revoked) {
    cert.registrationStatus = 'GENERATED';
  }
  if (payload.issueDate) {
    cert.certificateDetails.issueDate = new Date(payload.issueDate);
  } else if (!cert.certificateDetails.issueDate) {
    cert.certificateDetails.issueDate = DEFAULT_ISSUE_DATE;
  }

  const { filePath, pdfBuffer } = await generateCertificatePdf({
    certificateId: cert.certificateId,
    ...cert.certificateDetails.toObject(),
    isDemo: false,
    confirmedByAdmin: true
  });

  cert.filePath = filePath;
  cert.sha256Hash = generateHash(pdfBuffer);
  await cert.save();

  return formatCertificateResponse(cert);
}

async function getRegistrationSummary() {
  const all = await Certificate.find().sort({ category: 1, studentId: 1 });
  const formatted = all.map(formatCertificateResponse);
  const javaCourseCount = formatted.filter((c) => c.category === 'java_course').length;
  const hackathonCount = formatted.filter((c) => c.category === 'hackathon').length;
  const registeredCount = formatted.filter((c) => c.registrationStatus === 'REGISTERED ON BLOCKCHAIN').length;
  const failedCount = formatted.filter((c) => c.registrationStatus === 'REGISTRATION FAILED').length;
  const pendingCount = formatted.filter(
    (c) => !c.blockchainRegistered && c.registrationStatus !== 'REGISTRATION FAILED' && !c.revoked
  ).length;

  return {
    totalCertificates: formatted.length,
    javaCourseCount,
    hackathonCount,
    registeredCount,
    pendingCount,
    failedCount,
    report: formatted
  };
}

async function bulkRegisterCertificates(category = 'all') {
  const query = category && category !== 'all' ? { category } : {};
  const certs = await Certificate.find(query).sort({ category: 1, studentId: 1 });

  let newlyRegistered = 0;
  let alreadyRegistered = 0;
  let skippedDemoOrUnapproved = 0;
  let failed = 0;

  for (const cert of certs) {
    if (cert.blockchainRegistered && cert.blockchainTransactionHash) {
      alreadyRegistered += 1;
      continue;
    }

    // Authenticity requirement: never register sample/demo or unapproved certificates as genuine
    if (cert.isDemo || !cert.confirmedByAdmin) {
      skippedDemoOrUnapproved += 1;
      continue;
    }

    try {
      // Check on-chain first to prevent duplicate registration
      const existingChain = await blockchainService.getCertificateFromChain(cert.certificateId);
      if (existingChain.exists) {
        if (existingChain.sha256Hash === cert.sha256Hash) {
          cert.blockchainRegistered = true;
          cert.registrationStatus = existingChain.revoked ? 'REVOKED' : 'REGISTERED ON BLOCKCHAIN';
          await cert.save();
          alreadyRegistered += 1;
          continue;
        }
        throw new Error('Certificate ID already registered on-chain with a different hash.');
      }

      const txResult = await blockchainService.registerCertificateOnChain(cert.certificateId, cert.sha256Hash);
      const verifiedChain = await blockchainService.getCertificateFromChain(cert.certificateId);

      if (!verifiedChain.exists || verifiedChain.sha256Hash !== cert.sha256Hash) {
        throw new Error('On-chain record verification failed after transaction.');
      }

      cert.blockchainRegistered = true;
      cert.blockchainTransactionHash = txResult.transactionHash;
      cert.blockchainRegisteredAt = new Date();
      cert.registrationStatus = 'REGISTERED ON BLOCKCHAIN';
      cert.registrationError = '';
      await cert.save();
      newlyRegistered += 1;
    } catch (err) {
      cert.blockchainRegistered = false;
      cert.registrationStatus = 'REGISTRATION FAILED';
      cert.registrationError = err.message || 'Blockchain registration failed.';
      await cert.save();
      failed += 1;
    }
  }

  const summary = await getRegistrationSummary();
  return {
    newlyRegistered,
    alreadyRegistered,
    skippedDemoOrUnapproved,
    failed,
    ...summary
  };
}

async function runTestBlockchainRegistration() {
  const testCertId = `CERT-TEST-${Date.now()}`;
  const testPdf = await generateCertificatePdf({
    certificateId: testCertId,
    certificateTitle: 'BLOCKCHAIN REGISTRATION TEST CERTIFICATE',
    studentName: 'BLOCKCHAIN TEST RECORD',
    studentId: 'TEST-USN-000',
    course: 'BLOCKCHAIN VERIFICATION TEST',
    department: 'Computer Science and Engineering',
    institutionName: 'Akshaya Institute of Technology, Tumakuru',
    academicYear: '2024-26',
    issueDate: DEFAULT_ISSUE_DATE,
    issuingAuthority: 'System Verification Test',
    isDemo: false,
    confirmedByAdmin: true
  });

  const sha256Hash = generateHash(testPdf.pdfBuffer);
  const txResult = await blockchainService.registerCertificateOnChain(testCertId, sha256Hash);
  const chainRecord = await blockchainService.getCertificateFromChain(testCertId);

  return {
    certificateId: testCertId,
    sha256Hash,
    transactionHash: txResult.transactionHash,
    blockNumber: txResult.blockNumber,
    verifiedOnChain: Boolean(chainRecord.exists && chainRecord.sha256Hash === sha256Hash),
    issueDate: '17-12-2026'
  };
}

async function registerCertificate(certificateId) {
  const cert = await Certificate.findOne({ certificateId });
  if (!cert) {
    throw new ApiError(404, `Certificate "${certificateId}" not found.`);
  }
  if (cert.isDemo || !cert.confirmedByAdmin) {
    throw new ApiError(
      400,
      'Sample/Demo certificates cannot be registered on the blockchain. Approve the certificate first.'
    );
  }
  if (cert.blockchainRegistered) {
    throw new ApiError(409, `Certificate "${certificateId}" is already registered on the blockchain.`);
  }

  try {
    const txResult = await blockchainService.registerCertificateOnChain(cert.certificateId, cert.sha256Hash);
    cert.blockchainRegistered = true;
    cert.blockchainTransactionHash = txResult.transactionHash;
    cert.blockchainRegisteredAt = new Date();
    cert.registrationStatus = 'REGISTERED ON BLOCKCHAIN';
    cert.registrationError = '';
    await cert.save();
  } catch (err) {
    cert.blockchainRegistered = false;
    cert.registrationStatus = 'REGISTRATION FAILED';
    cert.registrationError = err.message || 'Blockchain registration failed.';
    await cert.save();
    throw err;
  }

  return formatCertificateResponse(cert);
}

async function revokeCertificate(certificateId, reason) {
  const cert = await Certificate.findOne({ certificateId });
  if (!cert) {
    throw new ApiError(404, `Certificate "${certificateId}" not found.`);
  }
  if (cert.revoked) {
    throw new ApiError(409, `Certificate "${certificateId}" is already revoked.`);
  }
  if (!cert.blockchainRegistered) {
    throw new ApiError(400, `Certificate "${certificateId}" is not registered on the blockchain yet.`);
  }

  const txResult = await blockchainService.revokeCertificateOnChain(cert.certificateId);
  cert.revoked = true;
  cert.registrationStatus = 'REVOKED';
  cert.revocationReason = reason || 'Revoked by administrator';
  cert.revokedAt = new Date();
  await cert.save();

  return {
    ...formatCertificateResponse(cert),
    revocationTxHash: txResult.transactionHash
  };
}

async function getCertificateById(certificateId, requestingUser) {
  const cert = await Certificate.findOne({ certificateId });
  if (!cert) {
    throw new ApiError(404, `Certificate "${certificateId}" not found.`);
  }

  if (requestingUser.role === 'student' && requestingUser.studentId !== cert.studentId) {
    throw new ApiError(403, 'Students can only access their own certificates.');
  }

  return formatCertificateResponse(cert);
}

async function getCertificateFilePath(certificateId, requestingUser) {
  const cert = await Certificate.findOne({ certificateId });
  if (!cert) {
    throw new ApiError(404, `Certificate "${certificateId}" not found.`);
  }

  if (requestingUser.role === 'student' && requestingUser.studentId !== cert.studentId) {
    throw new ApiError(403, 'Students can only download their own certificates.');
  }

  if (!fs.existsSync(cert.filePath)) {
    throw new ApiError(404, 'Certificate PDF file not found in off-chain storage.');
  }

  return cert.filePath;
}

module.exports = {
  DEFAULT_ISSUE_DATE,
  formatCertificateResponse,
  generateCertificate,
  getOrCreateHackathonSelection,
  bulkGenerateCertificates,
  confirmCertificate,
  getRegistrationSummary,
  bulkRegisterCertificates,
  runTestBlockchainRegistration,
  registerCertificate,
  revokeCertificate,
  getCertificateById,
  getCertificateFilePath
};
