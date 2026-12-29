/**
 * Reusable REST API Client & UI Notification Helpers
 */
window.ApiClient = (function () {
  const { API_BASE_URL, ENDPOINTS, STORAGE_KEYS } = window.APP_CONFIG;

  function getAuthToken() {
    return sessionStorage.getItem(STORAGE_KEYS.TOKEN) || '';
  }

  function showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const icons = {
      success: 'fa-circle-check',
      error: 'fa-circle-exclamation',
      warning: 'fa-triangle-exclamation',
      info: 'fa-circle-info'
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <i class="fa-solid ${icons[type] || icons.info}"></i>
      <span>${window.Validation.escapeHtml(message)}</span>
    `;
    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 4500);
  }

  function renderApiAlert(container, message, type = 'danger') {
    if (!container) return;
    container.innerHTML = `
      <div class="alert alert-${type}">
        <i class="fa-solid fa-circle-exclamation"></i>
        <div>${window.Validation.escapeHtml(message)}</div>
      </div>
    `;
    container.classList.remove('hidden');
  }

  function clearApiAlert(container) {
    if (!container) return;
    container.innerHTML = '';
    container.classList.add('hidden');
  }

  function setButtonLoading(button, isLoading, loadingText = 'Processing...') {
    if (!button) return;
    if (isLoading) {
      button.dataset.originalHtml = button.innerHTML;
      button.disabled = true;
      button.innerHTML = `<span class="spinner"></span> ${window.Validation.escapeHtml(loadingText)}`;
    } else {
      button.disabled = false;
      if (button.dataset.originalHtml) {
        button.innerHTML = button.dataset.originalHtml;
      }
    }
  }

  async function request(endpoint, options = {}) {
    const url = `${API_BASE_URL}${endpoint}`;
    const headers = new Headers(options.headers || {});
    const token = getAuthToken();

    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    if (!(options.body instanceof FormData) && !headers.has('Content-Type') && options.body) {
      headers.set('Content-Type', 'application/json');
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs || 15000);

    let response;
    try {
      response = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal
      });
    } catch (networkError) {
      if (networkError.name === 'AbortError') {
        throw new Error('Request timed out while waiting for the backend server.');
      }
      throw new Error(
        `Unable to reach the backend server at ${API_BASE_URL}. Please ensure the backend service is running and try again.`
      );
    } finally {
      clearTimeout(timeoutId);
    }

    if (response.status === 401 && !options.skipAuthRedirect) {
      sessionStorage.removeItem(STORAGE_KEYS.TOKEN);
      sessionStorage.removeItem(STORAGE_KEYS.USER);
      if (window.Auth && typeof window.Auth.redirectToLogin === 'function') {
        window.Auth.redirectToLogin();
      }
      throw new Error('Your session has expired. Please sign in again.');
    }

    if (options.responseType === 'blob') {
      if (!response.ok) {
        let errorMsg = `Request failed with status ${response.status}`;
        try {
          const errJson = await response.json();
          errorMsg = errJson.message || errJson.error || errorMsg;
        } catch (_) {}
        throw new Error(errorMsg);
      }
      return response.blob();
    }

    let data = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await response.json();
    } else {
      const text = await response.text();
      data = text ? { message: text } : {};
    }

    if (!response.ok) {
      const err = new Error(data.message || data.error || `Request failed (${response.status})`);
      err.status = response.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  return {
    showToast,
    renderApiAlert,
    clearApiAlert,
    setButtonLoading,
    request,

    // Authentication & Registration
    registerStudent(payload) {
      return request(ENDPOINTS.AUTH_REGISTER_STUDENT, {
        method: 'POST',
        body: JSON.stringify(payload),
        skipAuthRedirect: true
      });
    },

    registerVerifier(payload) {
      return request(ENDPOINTS.AUTH_REGISTER_VERIFIER, {
        method: 'POST',
        body: JSON.stringify(payload),
        skipAuthRedirect: true
      });
    },

    verifyEmail(token) {
      return request(ENDPOINTS.AUTH_VERIFY_EMAIL, {
        method: 'POST',
        body: JSON.stringify({ token }),
        skipAuthRedirect: true
      });
    },

    login(role, credentials) {
      const endpoint = ENDPOINTS.AUTH_LOGIN[role];
      return request(endpoint, {
        method: 'POST',
        body: JSON.stringify(credentials),
        skipAuthRedirect: true
      });
    },

    logout() {
      return request(ENDPOINTS.AUTH_LOGOUT, { method: 'POST' }).catch(() => null);
    },

    // Admin APIs
    getAdminStats() {
      return request(ENDPOINTS.ADMIN_STATS);
    },

    addStudent(payload) {
      return request(ENDPOINTS.ADMIN_STUDENTS, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    },

    getStudents() {
      return request(ENDPOINTS.ADMIN_STUDENTS);
    },

    updateStudent(studentId, payload) {
      return request(`${ENDPOINTS.ADMIN_STUDENTS}/${encodeURIComponent(studentId)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
    },

    deleteStudent(studentId) {
      return request(`${ENDPOINTS.ADMIN_STUDENTS}/${encodeURIComponent(studentId)}`, {
        method: 'DELETE'
      });
    },

    generateCertificate(payload) {
      return request(ENDPOINTS.ADMIN_GENERATE_CERT, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    },

    getHackathonSelection() {
      return request(`${ENDPOINTS.ADMIN_CERTIFICATES}/hackathon-selection`);
    },

    bulkGenerateCertificates(category) {
      return request(`${ENDPOINTS.ADMIN_CERTIFICATES}/bulk-generate`, {
        method: 'POST',
        body: JSON.stringify({ category })
      });
    },

    confirmCertificate(certificateId, payload = {}) {
      return request(`${ENDPOINTS.ADMIN_CERTIFICATES}/${encodeURIComponent(certificateId)}/confirm`, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    },

    registerCertificate(certificateId) {
      return request(ENDPOINTS.ADMIN_REGISTER_CERT, {
        method: 'POST',
        body: JSON.stringify({ certificateId })
      });
    },

    getCertificates() {
      return request(ENDPOINTS.ADMIN_CERTIFICATES);
    },

    getBlockchainHistory() {
      return request(`${ENDPOINTS.ADMIN_CERTIFICATES}/blockchain-history`);
    },

    getBlockchainStatus() {
      return request('/blockchain/status');
    },

    getRegistrationSummary() {
      return request(`${ENDPOINTS.ADMIN_CERTIFICATES}/registration-summary`);
    },

    bulkRegisterCertificates(category = 'all') {
      return request(`${ENDPOINTS.ADMIN_CERTIFICATES}/bulk-register`, {
        method: 'POST',
        body: JSON.stringify({ category })
      });
    },

    testBlockchainRegistration() {
      return request(`${ENDPOINTS.ADMIN_CERTIFICATES}/test-blockchain-registration`, {
        method: 'POST'
      });
    },

    revokeCertificate(payload) {
      return request(ENDPOINTS.ADMIN_REVOKE_CERT, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    },

    getAdminVerificationHistory() {
      return request(ENDPOINTS.ADMIN_VERIFICATION_HISTORY);
    },

    // Student APIs
    getStudentDashboard() {
      return request(ENDPOINTS.STUDENT_DASHBOARD);
    },

    getStudentProfile() {
      return request(ENDPOINTS.STUDENT_PROFILE);
    },

    getStudentCertificates() {
      return request(ENDPOINTS.STUDENT_CERTIFICATES);
    },

    getCertificateDetails(certificateId) {
      return request(`${ENDPOINTS.CERTIFICATE_DETAILS}/${encodeURIComponent(certificateId)}`);
    },

    downloadCertificatePdf(certificateId) {
      const endpoint = ENDPOINTS.CERTIFICATE_DOWNLOAD.replace(':id', encodeURIComponent(certificateId));
      return request(endpoint, { responseType: 'blob' });
    },

    // Verifier APIs
    getVerifierDashboard() {
      return request(ENDPOINTS.VERIFIER_DASHBOARD);
    },

    verifyCertificateByPdf(file, certificateId) {
      const formData = new FormData();
      formData.append('certificate', file);
      if (certificateId) {
        formData.append('certificateId', certificateId);
      }
      return request(ENDPOINTS.VERIFY_UPLOAD, {
        method: 'POST',
        body: formData
      });
    },

    verifyCertificateById(certificateId) {
      return request(`${ENDPOINTS.VERIFY_BY_ID}/${encodeURIComponent(certificateId)}`);
    },

    getVerifierHistory() {
      return request(ENDPOINTS.VERIFIER_HISTORY);
    }
  };
})();
