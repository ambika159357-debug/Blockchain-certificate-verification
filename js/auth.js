/**
 * Authentication & Role-Based Access Control Module
 */
window.Auth = (function () {
  const { STORAGE_KEYS, ROLES } = window.APP_CONFIG;

  function getBasePrefix() {
    const path = window.location.pathname.replace(/\\/g, '/');
    if (path.includes('/admin/') || path.includes('/student/') || path.includes('/verifier/')) {
      return '../';
    }
    return './';
  }

  function getToken() {
    return sessionStorage.getItem(STORAGE_KEYS.TOKEN);
  }

  function getUser() {
    const raw = sessionStorage.getItem(STORAGE_KEYS.USER);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }

  function saveSession(token, user) {
    sessionStorage.setItem(STORAGE_KEYS.TOKEN, token);
    sessionStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user || {}));
  }

  function clearSession() {
    sessionStorage.removeItem(STORAGE_KEYS.TOKEN);
    sessionStorage.removeItem(STORAGE_KEYS.USER);
  }

  function getRoleDashboardUrl(role) {
    const prefix = getBasePrefix();
    switch (role) {
      case ROLES.ADMIN:
        return `${prefix}admin/dashboard.html`;
      case ROLES.STUDENT:
        return `${prefix}student/dashboard.html`;
      case ROLES.VERIFIER:
        return `${prefix}verifier/dashboard.html`;
      default:
        return `${prefix}login.html`;
    }
  }

  function getRoleLoginUrl(role) {
    const prefix = getBasePrefix();
    switch (role) {
      case ROLES.ADMIN:
        return `${prefix}admin-login.html`;
      case ROLES.STUDENT:
        return `${prefix}student-login.html`;
      case ROLES.VERIFIER:
        return `${prefix}verifier-login.html`;
      default:
        return `${prefix}login.html`;
    }
  }

  function redirectToLogin(expectedRole) {
    window.location.href = getRoleLoginUrl(expectedRole);
  }

  function requireAuth(allowedRoles) {
    const token = getToken();
    const user = getUser();

    if (!token || !user || !user.role) {
      redirectToLogin(allowedRoles && allowedRoles.length === 1 ? allowedRoles[0] : null);
      return null;
    }

    if (Array.isArray(allowedRoles) && !allowedRoles.includes(user.role)) {
      window.location.href = getRoleDashboardUrl(user.role);
      return null;
    }

    return user;
  }

  async function logout(redirectRole) {
    await window.ApiClient.logout();
    clearSession();
    window.location.href = getRoleLoginUrl(redirectRole);
  }

  function initDashboardShell(expectedRole) {
    const user = requireAuth([expectedRole]);
    if (!user) return null;

    const userNameEl = document.getElementById('topbar-user-name');
    if (userNameEl) {
      userNameEl.textContent = user.name || user.email || user.username || expectedRole.toUpperCase();
    }

    document.querySelectorAll('[data-action="logout"]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        logout(expectedRole);
      });
    });

    const sidebar = document.getElementById('dashboard-sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const toggleBtn = document.getElementById('sidebar-toggle');
    const closeBtn = document.getElementById('sidebar-close');

    function closeSidebar() {
      if (sidebar) sidebar.classList.remove('open');
      if (backdrop) backdrop.classList.remove('open');
    }

    if (toggleBtn && sidebar) {
      toggleBtn.addEventListener('click', () => {
        sidebar.classList.add('open');
        if (backdrop) backdrop.classList.add('open');
      });
    }
    if (closeBtn) closeBtn.addEventListener('click', closeSidebar);
    if (backdrop) backdrop.addEventListener('click', closeSidebar);

    return user;
  }

  function initLoginForm(role) {
    const form = document.getElementById('login-form');
    if (!form) return;

    const alertBox = document.getElementById('login-alert');
    const submitBtn = document.getElementById('login-submit-btn');

    // Password visibility toggle
    form.querySelectorAll('.password-toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = btn.previousElementSibling;
        if (!input) return;
        const isPassword = input.type === 'password';
        input.type = isPassword ? 'text' : 'password';
        btn.innerHTML = isPassword
          ? '<i class="fa-regular fa-eye-slash"></i>'
          : '<i class="fa-regular fa-eye"></i>';
      });
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      window.ApiClient.clearApiAlert(alertBox);

      const identifierInput = form.querySelector('[name="identifier"]');
      const passwordInput = form.querySelector('[name="password"]');

      const rules = [
        {
          name: 'identifier',
          required: true,
          email: role === ROLES.VERIFIER,
          label: role === ROLES.ADMIN ? 'Email or Username' : role === ROLES.STUDENT ? 'Student ID or Email' : 'Email'
        },
        { name: 'password', required: true, minLength: 4, label: 'Password' }
      ];

      if (!window.Validation.validateRequiredFields(form, rules)) {
        return;
      }

      const identifier = identifierInput.value.trim();
      const password = passwordInput.value;

      const payload =
        role === ROLES.ADMIN
          ? { identifier, email: identifier, username: identifier, password }
          : role === ROLES.STUDENT
          ? { identifier, studentId: identifier, email: identifier, password }
          : { email: identifier, password };

      window.ApiClient.setButtonLoading(submitBtn, true, 'Signing in...');

      try {
        const response = await window.ApiClient.login(role, payload);
        const token = response.token || response.accessToken;
        const user = response.user || { role, email: identifier };

        if (!token) {
          throw new Error('Authentication succeeded without a valid access token from the backend.');
        }

        if (user.role && user.role !== role) {
          throw new Error(`Account role (${user.role}) does not match the ${role} login portal.`);
        }

        saveSession(token, { ...user, role: user.role || role });
        window.location.href = getRoleDashboardUrl(role);
      } catch (err) {
        if (err.data && err.data.code === 'EMAIL_NOT_VERIFIED') {
          alertBox.innerHTML = `
            <div class="alert alert-warning">
              <i class="fa-solid fa-envelope-circle-check"></i>
              <div>
                ${window.Validation.escapeHtml(err.message)}
                <br /><a href="./signup.html?verify=1" style="font-weight:700;text-decoration:underline;">Verify Email Now</a>
              </div>
            </div>
          `;
          alertBox.classList.remove('hidden');
        } else {
          window.ApiClient.renderApiAlert(alertBox, err.message || 'Login failed. Please check your credentials.');
        }
      } finally {
        window.ApiClient.setButtonLoading(submitBtn, false);
      }
    });
  }

  function initSignupPage() {
    const tabStudent = document.getElementById('signup-tab-student');
    const tabVerifier = document.getElementById('signup-tab-verifier');
    const studentForm = document.getElementById('student-signup-form');
    const verifierForm = document.getElementById('verifier-signup-form');
    const verifyPanel = document.getElementById('email-verify-panel');
    const verifyForm = document.getElementById('email-verify-form');
    const verifyStatusBadge = document.getElementById('email-verify-status-badge');
    const alertBox = document.getElementById('signup-alert');
    const showVerifyLink = document.getElementById('show-verify-panel-link');

    if (!studentForm || !verifierForm) return;

    function bindPasswordToggles(root) {
      root.querySelectorAll('.password-toggle').forEach((btn) => {
        btn.addEventListener('click', () => {
          const input = btn.previousElementSibling;
          if (!input) return;
          const isPassword = input.type === 'password';
          input.type = isPassword ? 'text' : 'password';
          btn.innerHTML = isPassword
            ? '<i class="fa-regular fa-eye-slash"></i>'
            : '<i class="fa-regular fa-eye"></i>';
        });
      });
    }

    bindPasswordToggles(studentForm);
    bindPasswordToggles(verifierForm);

    function switchRole(role) {
      window.ApiClient.clearApiAlert(alertBox);
      if (verifyPanel) verifyPanel.classList.add('hidden');
      if (role === 'student') {
        tabStudent.classList.add('active');
        tabVerifier.classList.remove('active');
        studentForm.classList.remove('hidden');
        verifierForm.classList.add('hidden');
      } else {
        tabVerifier.classList.add('active');
        tabStudent.classList.remove('active');
        verifierForm.classList.remove('hidden');
        studentForm.classList.add('hidden');
      }
    }

    tabStudent.addEventListener('click', () => switchRole('student'));
    tabVerifier.addEventListener('click', () => switchRole('verifier'));

    function openVerificationStep(response, email) {
      studentForm.classList.add('hidden');
      verifierForm.classList.add('hidden');
      if (verifyPanel) verifyPanel.classList.remove('hidden');

      const tokenInput = document.getElementById('verify-token-input');
      if (tokenInput && response && response.verificationToken) {
        tokenInput.value = response.verificationToken;
      }

      if (verifyStatusBadge) {
        const regStatus = (response && response.user && response.user.registrationStatus) || 'Email Verification Pending';
        if (regStatus === 'Registered') {
          verifyStatusBadge.className = 'badge badge-success';
          verifyStatusBadge.innerHTML = '<i class="fa-solid fa-circle-check"></i> Registered';
        } else if (regStatus === 'Account Inactive') {
          verifyStatusBadge.className = 'badge badge-danger';
          verifyStatusBadge.innerHTML = '<i class="fa-solid fa-ban"></i> Account Inactive';
        } else {
          verifyStatusBadge.className = 'badge badge-warning';
          verifyStatusBadge.innerHTML = `<i class="fa-solid fa-clock"></i> ${window.Validation.escapeHtml(regStatus)}`;
        }
      }

      window.ApiClient.renderApiAlert(
        alertBox,
        (response && response.message) ||
          `Account created for ${email || 'your email'}. Enter your verification token below to activate your account.`,
        'info'
      );
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get('verify') === '1' && verifyPanel) {
      studentForm.classList.add('hidden');
      verifierForm.classList.add('hidden');
      verifyPanel.classList.remove('hidden');
    }

    if (showVerifyLink) {
      showVerifyLink.addEventListener('click', (e) => {
        e.preventDefault();
        studentForm.classList.add('hidden');
        verifierForm.classList.add('hidden');
        if (verifyPanel) verifyPanel.classList.remove('hidden');
      });
    }

    studentForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      window.ApiClient.clearApiAlert(alertBox);

      const rules = [
        { name: 'fullName', required: true, label: 'Full Name' },
        { name: 'studentId', required: true, label: 'USN / Student ID' },
        { name: 'email', required: true, email: true, label: 'Email Address' },
        { name: 'password', required: true, minLength: 8, label: 'Password' },
        { name: 'confirmPassword', required: true, minLength: 8, label: 'Confirm Password' }
      ];

      if (!window.Validation.validateRequiredFields(studentForm, rules)) return;

      const password = studentForm.password.value;
      const confirmPassword = studentForm.confirmPassword.value;
      if (password !== confirmPassword) {
        window.Validation.setFieldError(studentForm.confirmPassword, 'Passwords do not match.');
        return;
      }

      const submitBtn = document.getElementById('student-signup-btn');
      window.ApiClient.setButtonLoading(submitBtn, true, 'Creating Student Account...');

      try {
        const res = await window.ApiClient.registerStudent({
          fullName: studentForm.fullName.value.trim(),
          studentId: studentForm.studentId.value.trim(),
          email: studentForm.email.value.trim(),
          password,
          confirmPassword
        });
        window.ApiClient.showToast('Student account created. Verify email to activate.', 'success');
        openVerificationStep(res, studentForm.email.value.trim());
      } catch (err) {
        window.ApiClient.renderApiAlert(alertBox, err.message);
      } finally {
        window.ApiClient.setButtonLoading(submitBtn, false);
      }
    });

    verifierForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      window.ApiClient.clearApiAlert(alertBox);

      const rules = [
        { name: 'fullName', required: true, label: 'Full Name' },
        { name: 'organizationName', required: true, label: 'Organization Name' },
        { name: 'email', required: true, email: true, label: 'Official Email' },
        { name: 'password', required: true, minLength: 8, label: 'Password' },
        { name: 'confirmPassword', required: true, minLength: 8, label: 'Confirm Password' }
      ];

      if (!window.Validation.validateRequiredFields(verifierForm, rules)) return;

      const password = verifierForm.password.value;
      const confirmPassword = verifierForm.confirmPassword.value;
      if (password !== confirmPassword) {
        window.Validation.setFieldError(verifierForm.confirmPassword, 'Passwords do not match.');
        return;
      }

      const submitBtn = document.getElementById('verifier-signup-btn');
      window.ApiClient.setButtonLoading(submitBtn, true, 'Creating Verifier Account...');

      try {
        const res = await window.ApiClient.registerVerifier({
          fullName: verifierForm.fullName.value.trim(),
          organizationName: verifierForm.organizationName.value.trim(),
          email: verifierForm.email.value.trim(),
          password,
          confirmPassword
        });
        window.ApiClient.showToast('Verifier account created. Verify email to activate.', 'success');
        openVerificationStep(res, verifierForm.email.value.trim());
      } catch (err) {
        window.ApiClient.renderApiAlert(alertBox, err.message);
      } finally {
        window.ApiClient.setButtonLoading(submitBtn, false);
      }
    });

    if (verifyForm) {
      verifyForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        window.ApiClient.clearApiAlert(alertBox);

        if (!window.Validation.validateRequiredFields(verifyForm, [{ name: 'token', required: true, label: 'Verification Token' }])) {
          return;
        }

        const verifyBtn = document.getElementById('verify-email-btn');
        window.ApiClient.setButtonLoading(verifyBtn, true, 'Verifying Email...');

        try {
          const res = await window.ApiClient.verifyEmail(verifyForm.token.value.trim());
          if (verifyStatusBadge) {
            verifyStatusBadge.className = 'badge badge-success';
            verifyStatusBadge.innerHTML = '<i class="fa-solid fa-circle-check"></i> Registered';
          }
          window.ApiClient.showToast('Email verified! Redirecting to dashboard...', 'success');

          if (res.token && res.user) {
            saveSession(res.token, res.user);
            setTimeout(() => {
              window.location.href = getRoleDashboardUrl(res.user.role);
            }, 900);
          } else {
            window.ApiClient.renderApiAlert(alertBox, res.message || 'Email verified. You can now sign in.', 'success');
          }
        } catch (err) {
          window.ApiClient.renderApiAlert(alertBox, err.message);
        } finally {
          window.ApiClient.setButtonLoading(verifyBtn, false);
        }
      });
    }
  }

  return {
    getToken,
    getUser,
    saveSession,
    clearSession,
    requireAuth,
    redirectToLogin,
    logout,
    initDashboardShell,
    initLoginForm,
    initSignupPage
  };
})();
