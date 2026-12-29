function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function validateStudentPayload(body) {
  const errors = [];
  const name = body.name || body.studentName;
  const studentId = body.studentId;
  const department = body.department;
  const collegeName = body.collegeName;
  const course = body.course || body.courseName;
  const academicYear = body.academicYear;
  const email = body.email;

  if (!isNonEmptyString(name)) errors.push('Student name is required.');
  if (!isNonEmptyString(studentId)) errors.push('Student ID / USN is required.');
  if (!isNonEmptyString(department)) errors.push('Department is required.');
  if (!isNonEmptyString(collegeName)) errors.push('College name is required.');
  if (!isNonEmptyString(course)) errors.push('Course name is required.');
  if (!isNonEmptyString(academicYear)) errors.push('Academic year is required.');
  if (!isValidEmail(email)) errors.push('Valid email address is required.');

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      name: String(name || '').trim(),
      studentId: String(studentId || '').trim(),
      department: String(department || '').trim(),
      collegeName: String(collegeName || '').trim(),
      course: String(course || '').trim(),
      academicYear: String(academicYear || '').trim(),
      email: String(email || '').trim().toLowerCase()
    }
  };
}

function validateCertificatePayload(body) {
  const errors = [];
  const studentId = body.studentId;
  const course = body.course || body.courseName;
  const department = body.department;
  const institutionName = body.institutionName || body.collegeName;
  const academicYear = body.academicYear;
  const issueDate = body.issueDate;

  if (!isNonEmptyString(studentId)) errors.push('Student ID is required.');
  if (!isNonEmptyString(course)) errors.push('Course / Degree is required.');
  if (!isNonEmptyString(department)) errors.push('Department is required.');
  if (!isNonEmptyString(institutionName)) errors.push('Institution name is required.');
  if (!isNonEmptyString(academicYear)) errors.push('Academic year is required.');
  if (!issueDate || Number.isNaN(new Date(issueDate).getTime())) {
    errors.push('Valid issue date is required.');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

function validateStudentSignup(body) {
  const errors = [];
  const fullName = body.fullName || body.name;
  const studentId = body.studentId || body.usn;
  const email = body.email;
  const password = body.password;
  const confirmPassword = body.confirmPassword;

  if (!isNonEmptyString(fullName)) errors.push('Full Name is required.');
  if (!isNonEmptyString(studentId)) errors.push('USN / Student ID is required.');
  if (!isValidEmail(email)) errors.push('Valid Email Address is required.');
  if (!isNonEmptyString(password) || String(password).length < 8) {
    errors.push('Password must be at least 8 characters long.');
  }
  if (password !== confirmPassword) {
    errors.push('Password and Confirm Password do not match.');
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      name: String(fullName || '').trim(),
      studentId: String(studentId || '').trim(),
      email: String(email || '').trim().toLowerCase(),
      password: String(password || '')
    }
  };
}

function validateVerifierSignup(body) {
  const errors = [];
  const fullName = body.fullName || body.name;
  const organizationName = body.organizationName || body.organization;
  const email = body.email || body.officialEmail;
  const password = body.password;
  const confirmPassword = body.confirmPassword;

  if (!isNonEmptyString(fullName)) errors.push('Full Name is required.');
  if (!isNonEmptyString(organizationName)) errors.push('Organization Name is required.');
  if (!isValidEmail(email)) errors.push('Valid Official Email is required.');
  if (!isNonEmptyString(password) || String(password).length < 8) {
    errors.push('Password must be at least 8 characters long.');
  }
  if (password !== confirmPassword) {
    errors.push('Password and Confirm Password do not match.');
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      name: String(fullName || '').trim(),
      organizationName: String(organizationName || '').trim(),
      email: String(email || '').trim().toLowerCase(),
      password: String(password || '')
    }
  };
}

module.exports = {
  isNonEmptyString,
  isValidEmail,
  validateStudentPayload,
  validateCertificatePayload,
  validateStudentSignup,
  validateVerifierSignup
};
