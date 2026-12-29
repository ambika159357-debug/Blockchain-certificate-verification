const bcrypt = require('bcryptjs');
const Student = require('../models/Student');
const User = require('../models/User');
const { validateStudentPayload } = require('../utils/validators');
const { ApiError, sendSuccess } = require('../utils/responseHandler');

async function addStudent(req, res, next) {
  try {
    const { valid, errors, normalized } = validateStudentPayload(req.body);
    if (!valid) {
      throw new ApiError(400, errors.join(' '));
    }

    const existingStudent = await Student.findOne({
      $or: [{ studentId: normalized.studentId }, { email: normalized.email }]
    });
    if (existingStudent) {
      throw new ApiError(409, 'A student with this Student ID or email already exists.');
    }

    const student = await Student.create(normalized);

    // Optionally create a student login user if password is provided
    if (req.body.password) {
      const passwordHash = await bcrypt.hash(String(req.body.password), 10);
      await User.create({
        name: normalized.name,
        email: normalized.email,
        studentId: normalized.studentId,
        passwordHash,
        role: 'student'
      });
    }

    return sendSuccess(res, 201, {
      message: 'Student registered successfully.',
      student
    });
  } catch (err) {
    return next(err);
  }
}

async function getAllStudents(req, res, next) {
  try {
    const students = await Student.find({ isActive: true }).sort({ studentId: 1 });
    const studentIds = students.map((s) => s.studentId);
    const registeredUsers = await User.find({
      role: 'student',
      studentId: { $in: studentIds }
    });

    const statusByStudentId = new Map();
    registeredUsers.forEach((u) => {
      statusByStudentId.set(u.studentId, u.getRegistrationStatus());
    });

    return sendSuccess(res, 200, {
      total: students.length,
      students: students.map((s) => ({
        ...s.toObject(),
        studentName: s.name,
        courseName: s.course,
        registrationStatus: statusByStudentId.get(s.studentId) || 'Not Registered'
      }))
    });
  } catch (err) {
    return next(err);
  }
}

async function getStudentById(req, res, next) {
  try {
    const { id } = req.params;
    const student = await Student.findOne({
      $or: [{ studentId: id }, { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }]
    });

    if (!student) {
      throw new ApiError(404, 'Student not found.');
    }

    if (req.user.role === 'student' && req.user.studentId !== student.studentId) {
      throw new ApiError(403, 'Students can only access their own profile.');
    }

    const user = await User.findOne({ role: 'student', studentId: student.studentId });
    return sendSuccess(res, 200, {
      ...student.toObject(),
      studentName: student.name,
      courseName: student.course,
      registrationStatus: user ? user.getRegistrationStatus() : 'Not Registered'
    });
  } catch (err) {
    return next(err);
  }
}

async function getOwnProfile(req, res, next) {
  try {
    const student = await Student.findOne({
      $or: [{ studentId: req.user.studentId }, { email: req.user.email }]
    });
    if (!student) {
      throw new ApiError(404, 'Student profile not found.');
    }
    return sendSuccess(res, 200, {
      ...student.toObject(),
      studentName: student.name,
      courseName: student.course
    });
  } catch (err) {
    return next(err);
  }
}

async function updateStudent(req, res, next) {
  try {
    const { id } = req.params;
    const student = await Student.findOne({
      $or: [{ studentId: id }, { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }]
    });
    if (!student) {
      throw new ApiError(404, 'Student not found.');
    }

    const updatable = ['name', 'department', 'collegeName', 'course', 'academicYear', 'email'];
    updatable.forEach((field) => {
      if (req.body[field] !== undefined) {
        student[field] = String(req.body[field]).trim();
      }
    });
    if (req.body.studentName) student.name = String(req.body.studentName).trim();
    if (req.body.courseName) student.course = String(req.body.courseName).trim();

    await student.save();
    return sendSuccess(res, 200, { message: 'Student updated successfully.', student });
  } catch (err) {
    return next(err);
  }
}

async function deleteStudent(req, res, next) {
  try {
    const { id } = req.params;
    const student = await Student.findOne({
      $or: [{ studentId: id }, { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }]
    });
    if (!student) {
      throw new ApiError(404, 'Student not found.');
    }

    student.isActive = false;
    await student.save();
    return sendSuccess(res, 200, { message: 'Student deactivated successfully.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  addStudent,
  getAllStudents,
  getStudentById,
  getOwnProfile,
  updateStudent,
  deleteStudent
};
