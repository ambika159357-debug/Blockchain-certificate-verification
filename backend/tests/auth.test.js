const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { authMiddleware, revokeToken } = require('../middleware/authMiddleware');
const { requireRoles } = require('../middleware/roleMiddleware');
const { validateStudentSignup, validateVerifierSignup } = require('../utils/validators');
const authController = require('../controllers/authController');
const Student = require('../models/Student');
const User = require('../models/User');

function createMockRes() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
}

test('authMiddleware rejects requests without Bearer token', () => {
  const req = { headers: {} };
  let nextErr = null;
  authMiddleware(req, {}, (err) => {
    nextErr = err;
  });
  assert.equal(nextErr.statusCode, 401);
});

test('authMiddleware accepts valid JWT and rejects revoked token after logout', () => {
  process.env.JWT_SECRET = 'test_secret_key';
  const token = jwt.sign({ id: 'u1', role: 'admin', email: 'admin@test.edu' }, process.env.JWT_SECRET);

  const req = { headers: { authorization: `Bearer ${token}` } };
  let nextErr = null;
  authMiddleware(req, {}, (err) => {
    nextErr = err || null;
  });
  assert.equal(nextErr, null);
  assert.equal(req.user.role, 'admin');

  revokeToken(token);
  let revokedErr = null;
  authMiddleware(req, {}, (err) => {
    revokedErr = err;
  });
  assert.equal(revokedErr.statusCode, 401);
});

test('requireRoles enforces role-based access control', () => {
  const adminOnly = requireRoles('admin');
  let errResult = null;
  adminOnly({ user: { role: 'student' } }, {}, (err) => {
    errResult = err;
  });
  assert.equal(errResult.statusCode, 403);

  let okResult = 'unset';
  adminOnly({ user: { role: 'admin' } }, {}, (err) => {
    okResult = err || null;
  });
  assert.equal(okResult, null);
});

test('signup validators enforce password confirmation and required fields', () => {
  const mismatch = validateStudentSignup({
    fullName: 'Aarav',
    studentId: '1RV22CS001',
    email: 'aarav@college.edu',
    password: 'Password123',
    confirmPassword: 'OtherPassword123'
  });
  assert.equal(mismatch.valid, false);

  const validVerifier = validateVerifierSignup({
    fullName: 'Priya',
    organizationName: 'Acme Corp',
    email: 'hr@acme.com',
    password: 'Password123',
    confirmPassword: 'Password123'
  });
  assert.equal(validVerifier.valid, true);
});

test('registerStudent rejects invalid/non-existent institutional student ID', async () => {
  const origStudentFindOne = Student.findOne;
  Student.findOne = async () => null;

  const req = {
    body: {
      fullName: 'Unknown Student',
      studentId: 'INVALID999',
      email: 'unknown@college.edu',
      password: 'Password123',
      confirmPassword: 'Password123'
    }
  };
  let caughtErr = null;
  await authController.registerStudent(req, createMockRes(), (err) => {
    caughtErr = err;
  });

  Student.findOne = origStudentFindOne;
  assert.equal(caughtErr.statusCode, 404);
});

test('registerStudent and registerVerifier reject duplicate accounts', async () => {
  const origStudentFindOne = Student.findOne;
  const origUserFindOne = User.findOne;

  Student.findOne = async () => ({ studentId: '1RV22CS001', email: 's@college.edu', isActive: true });
  User.findOne = async () => ({ _id: 'existing' });

  let dupStudentErr = null;
  await authController.registerStudent(
    {
      body: {
        fullName: 'Aarav',
        studentId: '1RV22CS001',
        email: 's@college.edu',
        password: 'Password123',
        confirmPassword: 'Password123'
      }
    },
    createMockRes(),
    (err) => {
      dupStudentErr = err;
    }
  );
  assert.equal(dupStudentErr.statusCode, 409);

  let dupVerifierErr = null;
  await authController.registerVerifier(
    {
      body: {
        fullName: 'HR',
        organizationName: 'Acme',
        email: 'hr@acme.com',
        password: 'Password123',
        confirmPassword: 'Password123'
      }
    },
    createMockRes(),
    (err) => {
      dupVerifierErr = err;
    }
  );
  assert.equal(dupVerifierErr.statusCode, 409);

  Student.findOne = origStudentFindOne;
  User.findOne = origUserFindOne;
});
