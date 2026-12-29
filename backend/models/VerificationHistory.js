const mongoose = require('mongoose');

const verificationHistorySchema = new mongoose.Schema(
  {
    certificateId: {
      type: String,
      default: null,
      trim: true,
      index: true
    },
    verificationResult: {
      type: String,
      enum: [
        'VALID CERTIFICATE',
        'CERTIFICATE MODIFIED',
        'CERTIFICATE REVOKED',
        'CERTIFICATE NOT FOUND',
        'VERIFICATION_UNAVAILABLE'
      ],
      required: true,
      index: true
    },
    uploadedFileHash: {
      type: String,
      default: null,
      trim: true
    },
    verifierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    verifierEmail: {
      type: String,
      default: null
    },
    verifiedAt: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  {
    timestamps: false
  }
);

module.exports = mongoose.model('VerificationHistory', verificationHistorySchema);
