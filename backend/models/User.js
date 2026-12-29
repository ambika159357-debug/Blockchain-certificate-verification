const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    studentId: {
      type: String,
      trim: true,
      sparse: true,
      unique: true
    },
    organizationName: {
      type: String,
      trim: true,
      default: null
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    role: {
      type: String,
      enum: ['admin', 'student', 'verifier'],
      required: true,
      index: true
    },
    emailVerified: {
      type: Boolean,
      default: false
    },
    emailVerificationToken: {
      type: String,
      select: false,
      default: null
    },
    emailVerificationExpires: {
      type: Date,
      select: false,
      default: null
    },
    accountStatus: {
      type: String,
      enum: ['pending_verification', 'active', 'suspended'],
      default: 'active'
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: { createdAt: true, updatedAt: true }
  }
);

userSchema.methods.getRegistrationStatus = function () {
  if (!this.isActive || this.accountStatus === 'suspended') {
    return 'Account Inactive';
  }
  if (!this.emailVerified || this.accountStatus === 'pending_verification') {
    return 'Email Verification Pending';
  }
  return 'Registered';
};

userSchema.methods.toSafeObject = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    studentId: this.studentId || null,
    organizationName: this.organizationName || null,
    role: this.role,
    emailVerified: Boolean(this.emailVerified),
    accountStatus: this.accountStatus || (this.emailVerified ? 'active' : 'pending_verification'),
    registrationStatus: this.getRegistrationStatus(),
    createdAt: this.createdAt
  };
};

module.exports = mongoose.model('User', userSchema);
