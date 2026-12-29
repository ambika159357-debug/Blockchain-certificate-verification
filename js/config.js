/**
 * Application Configuration
 * Configurable REST API base URL and shared constants.
 */
window.APP_CONFIG = {
  API_BASE_URL: (function () {
    const customUrl = localStorage.getItem('bcvs_api_base_url');
    return customUrl && customUrl.trim() ? customUrl.trim().replace(/\/+$/, '') : 'http://localhost:5000/api';
  })(),

  BLOCKCHAIN_EXPLORER_URL: (function () {
    const explorer = localStorage.getItem('bcvs_explorer_url');
    return explorer && explorer.trim() ? explorer.trim().replace(/\/+$/, '') : '';
  })(),

  STORAGE_KEYS: {
    TOKEN: 'bcvs_auth_token',
    USER: 'bcvs_auth_user'
  },

  ROLES: {
    ADMIN: 'admin',
    STUDENT: 'student',
    VERIFIER: 'verifier'
  },

  VERIFICATION_STATUSES: {
    VALID: 'VALID CERTIFICATE',
    MODIFIED: 'CERTIFICATE MODIFIED',
    REVOKED: 'CERTIFICATE REVOKED',
    NOT_FOUND: 'CERTIFICATE NOT FOUND',
    UNAVAILABLE: 'VERIFICATION_UNAVAILABLE'
  },

  ENDPOINTS: {
    AUTH_REGISTER_STUDENT: '/auth/register/student',
    AUTH_REGISTER_VERIFIER: '/auth/register/verifier',
    AUTH_VERIFY_EMAIL: '/auth/verify-email',
    AUTH_LOGIN: {
      admin: '/auth/admin/login',
      student: '/auth/student/login',
      verifier: '/auth/verifier/login'
    },
    AUTH_LOGOUT: '/auth/logout',
    ADMIN_STATS: '/admin/stats',
    ADMIN_STUDENTS: '/admin/students',
    ADMIN_GENERATE_CERT: '/admin/certificates/generate',
    ADMIN_REGISTER_CERT: '/admin/certificates/register',
    ADMIN_CERTIFICATES: '/admin/certificates',
    ADMIN_REVOKE_CERT: '/admin/certificates/revoke',
    ADMIN_VERIFICATION_HISTORY: '/admin/verification-history',
    STUDENT_DASHBOARD: '/student/dashboard',
    STUDENT_PROFILE: '/student/profile',
    STUDENT_CERTIFICATES: '/student/certificates',
    CERTIFICATE_DETAILS: '/certificates',
    CERTIFICATE_DOWNLOAD: '/certificates/:id/download',
    VERIFIER_DASHBOARD: '/verifier/dashboard',
    VERIFY_UPLOAD: '/verify/upload',
    VERIFY_BY_ID: '/verify',
    VERIFIER_HISTORY: '/verifier/history'
  }
};
