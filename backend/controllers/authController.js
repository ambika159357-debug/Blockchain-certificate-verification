const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Student = require('../models/Student');
const { revokeToken } = require('../middleware/authMiddleware');
const { validateStudentSignup, validateVerifierSignup } = require('../utils/validators');
const { ApiError, sendSuccess } = require('../utils/responseHandler');

function signToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new ApiError(500, 'JWT_SECRET is not configured.');
  }
  return jwt.sign(
    {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
      studentId: user.studentId || null
    },
    secret,
    { expiresIn: '12h' }
  );
}

function generateEmailVerificationToken() {
  const token = crypto.randomBytes(24).toString('hex');
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
  return { token, expires };
}

async function registerStudent(req, res, next) {
  try {
    if (req.body.role && req.body.role !== 'student') {
      throw new ApiError(403, 'Public registration is restricted to Student and Verifier roles.');
    }

    const { valid, errors, normalized } = validateStudentSignup(req.body);
    if (!valid) {
      throw new ApiError(400, errors.join(' '));
    }

    // Validate USN / Student ID and Email against existing institutional student records
    const institutionalRecord = await Student.findOne({
      studentId: normalized.studentId,
      email: normalized.email,
      isActive: true
    });

    if (!institutionalRecord) {
      throw new ApiError(
        404,
        'No matching active institutional student record found for this USN / Student ID and Email Address.'
      );
    }

    const existingUser = await User.findOne({
      $or: [{ email: normalized.email }, { studentId: normalized.studentId }]
    });
    if (existingUser) {
      throw new ApiError(409, 'An account with this Email Address or Student ID is already registered.');
    }

    const passwordHash = await bcrypt.hash(normalized.password, 12);
    const { token: verificationToken, expires } = generateEmailVerificationToken();

    const user = await User.create({
      name: normalized.name,
      email: normalized.email,
      studentId: normalized.studentId,
      passwordHash,
      role: 'student',
      emailVerified: false,
      emailVerificationToken: verificationToken,
      emailVerificationExpires: expires,
      accountStatus: 'pending_verification',
      isActive: true
    });

    return sendSuccess(res, 201, {
      message: 'Student registration successful. Please verify your email to activate your account.',
      user: user.toSafeObject(),
      emailVerificationRequired: true,
      verificationToken
    });
  } catch (err) {
    return next(err);
  }
}

async function registerVerifier(req, res, next) {
  try {
    if (req.body.role && req.body.role !== 'verifier') {
      throw new ApiError(403, 'Public registration is restricted to Student and Verifier roles.');
    }

    const { valid, errors, normalized } = validateVerifierSignup(req.body);
    if (!valid) {
      throw new ApiError(400, errors.join(' '));
    }

    const existingUser = await User.findOne({ email: normalized.email });
    if (existingUser) {
      throw new ApiError(409, 'An account with this Official Email is already registered.');
    }

    const passwordHash = await bcrypt.hash(normalized.password, 12);
    const { token: verificationToken, expires } = generateEmailVerificationToken();

    const user = await User.create({
      name: normalized.name,
      organizationName: normalized.organizationName,
      email: normalized.email,
      passwordHash,
      role: 'verifier',
      emailVerified: false,
      emailVerificationToken: verificationToken,
      emailVerificationExpires: expires,
      accountStatus: 'pending_verification',
      isActive: true
    });

    return sendSuccess(res, 201, {
      message: 'Verifier registration successful. Please verify your email to activate your account.',
      user: user.toSafeObject(),
      emailVerificationRequired: true,
      verificationToken
    });
  } catch (err) {
    return next(err);
  }
}

async function verifyEmail(req, res, next) {
  try {
    const token = String(req.body.token || req.query.token || '').trim();
    if (!token) {
      throw new ApiError(400, 'Verification token is required.');
    }

    const user = await User.findOne({
      emailVerificationToken: token,
      emailVerificationExpires: { $gt: new Date() }
    }).select('+emailVerificationToken +emailVerificationExpires');

    if (!user) {
      throw new ApiError(400, 'Invalid or expired email verification token.');
    }

    user.emailVerified = true;
    user.accountStatus = 'active';
    user.emailVerificationToken = null;
    user.emailVerificationExpires = null;
    await user.save();

    const authToken = signToken(user);
    return sendSuccess(res, 200, {
      message: 'Email verified successfully. Your account is now active.',
      token: authToken,
      user: user.toSafeObject()
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const identifier = (req.body.identifier || req.body.email || req.body.username || req.body.studentId || '').trim();
    const password = req.body.password;
    const expectedRole = req.params.role || req.body.role || null;

    if (!identifier || !password) {
      throw new ApiError(400, 'Identifier (email/username/student ID) and password are required.');
    }

    const query = {
      $or: [{ email: identifier.toLowerCase() }, { studentId: identifier }]
    };

    if (expectedRole) {
      query.role = expectedRole;
    }

    const user = await User.findOne(query).select('+passwordHash');
    if (!user) {
      throw new ApiError(401, 'Not Registered: No account found with these credentials.', 'NOT_REGISTERED');
    }

    if (!user.isActive || user.accountStatus === 'suspended') {
      throw new ApiError(403, 'Account Inactive: This account has been deactivated or suspended.', 'ACCOUNT_INACTIVE');
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new ApiError(401, 'Invalid credentials.');
    }

    if (user.role !== 'admin' && !user.emailVerified) {
      throw new ApiError(
        403,
        'Email Verification Pending: Please verify your email address before signing in.',
        'EMAIL_NOT_VERIFIED'
      );
    }

    const token = signToken(user);
    return sendSuccess(res, 200, {
      token,
      registrationStatus: user.getRegistrationStatus(),
      user: user.toSafeObject()
    });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    if (req.token) {
      revokeToken(req.token);
    }
    return sendSuccess(res, 200, { message: 'Logged out successfully.' });
  } catch (err) {
    return next(err);
  }
}

async function getProfile(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      throw new ApiError(404, 'User not found.');
    }
    return sendSuccess(res, 200, { user: user.toSafeObject() });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  registerStudent,
  registerVerifier,
  verifyEmail,
  login,
  logout,
  getProfile
};
