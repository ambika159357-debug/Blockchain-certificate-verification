const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema(
  {
    certificateId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true
    },
    studentId: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    category: {
      type: String,
      enum: ['academic', 'java_course', 'hackathon'],
      default: 'academic',
      index: true
    },
    isDemo: {
      type: Boolean,
      default: false
    },
    confirmedByAdmin: {
      type: Boolean,
      default: true
    },
    registrationStatus: {
      type: String,
      enum: [
        'GENERATED',
        'PENDING APPROVAL',
        'REGISTERED ON BLOCKCHAIN',
        'REGISTRATION FAILED',
        'REVOKED',
        'DEMO CERTIFICATE'
      ],
      default: 'GENERATED',
      index: true
    },
    registrationError: {
      type: String,
      default: ''
    },
    blockchainRegisteredAt: {
      type: Date,
      default: null
    },
    certificateDetails: {
      certificateTitle: { type: String, trim: true, default: 'ACADEMIC CERTIFICATE' },
      studentName: { type: String, required: true, trim: true },
      studentId: { type: String, required: true, trim: true },
      course: { type: String, required: true, trim: true },
      learningPlatform: { type: String, trim: true, default: '' },
      eventName: { type: String, trim: true, default: '' },
      department: { type: String, required: true, trim: true },
      institutionName: { type: String, required: true, trim: true },
      academicYear: { type: String, required: true, trim: true },
      issueDate: { type: Date, default: null },
      grade: { type: String, trim: true, default: '' },
      issuingAuthority: { type: String, trim: true, default: 'Controller of Examinations / Principal' }
    },
    filePath: {
      type: String,
      required: true
    },
    sha256Hash: {
      type: String,
      required: true,
      match: /^[a-f0-9]{64}$/i,
      index: true
    },
    blockchainTransactionHash: {
      type: String,
      default: null,
      trim: true
    },
    blockchainRegistered: {
      type: Boolean,
      default: false,
      index: true
    },
    revoked: {
      type: Boolean,
      default: false,
      index: true
    },
    revocationReason: {
      type: String,
      default: ''
    },
    issuedAt: {
      type: Date,
      default: Date.now
    },
    revokedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Certificate', certificateSchema);
