/**
 * Student Dashboard Logic
 */
window.StudentModule = (function () {
  const { escapeHtml, formatDate } = window.Validation;
  const { renderApiAlert, showToast } = window.ApiClient;

  async function initDashboard(user) {
    const welcomeEl = document.getElementById('student-welcome-name');
    const totalEl = document.getElementById('stat-total-certs');
    const registeredEl = document.getElementById('stat-registered-certs');
    const historyBody = document.getElementById('student-history-body');
    const profileGrid = document.getElementById('student-summary-profile');
    const alertBox = document.getElementById('page-alert');

    if (welcomeEl && user) {
      welcomeEl.textContent = user.name || user.studentName || user.email || 'Student';
    }

    try {
      const data = await window.ApiClient.getStudentDashboard();
      const profile = data.profile || data.student || user || {};
      const certs = data.certificates || [];

      if (welcomeEl && (profile.studentName || profile.name)) {
        welcomeEl.textContent = profile.studentName || profile.name;
      }

      if (totalEl) totalEl.textContent = data.totalCertificates ?? certs.length;
      if (registeredEl) {
        registeredEl.textContent =
          data.registeredCertificates ??
          certs.filter((c) => ['REGISTERED', 'CONFIRMED', 'ACTIVE'].includes(String(c.status || c.registrationStatus || '').toUpperCase())).length;
      }

      if (profileGrid) {
        profileGrid.innerHTML = `
          <div class="detail-item"><label>Student Name</label><div class="detail-value">${escapeHtml(profile.studentName || profile.name || 'N/A')}</div></div>
          <div class="detail-item"><label>USN / Student ID</label><div class="detail-value mono">${escapeHtml(profile.studentId || profile.usn || 'N/A')}</div></div>
          <div class="detail-item"><label>Department</label><div class="detail-value">${escapeHtml(profile.department || 'N/A')}</div></div>
          <div class="detail-item"><label>Course</label><div class="detail-value">${escapeHtml(profile.courseName || profile.course || 'N/A')}</div></div>
        `;
      }

      if (historyBody) {
        if (!certs.length) {
          historyBody.innerHTML = '<tr><td colspan="5" class="empty-state"><i class="fa-solid fa-award"></i><p>No certificates issued to your account yet.</p></td></tr>';
        } else {
          historyBody.innerHTML = certs
            .map(
              (c) => `
              <tr>
                <td class="mono">${escapeHtml(c.certificateId)}</td>
                <td>${escapeHtml(c.course || c.courseName)}</td>
                <td>${escapeHtml(formatDate(c.issueDate))}</td>
                <td>${window.CertificateUI.renderRegistrationBadge(c.status || c.registrationStatus)}</td>
                <td>
                  <a href="./certificate-details.html?id=${encodeURIComponent(c.certificateId)}" class="btn btn-secondary btn-sm">Details</a>
                </td>
              </tr>
            `
            )
            .join('');
        }
      }
    } catch (err) {
      if (historyBody) {
        historyBody.innerHTML = '<tr><td colspan="5" class="empty-state">Unable to load certificate history.</td></tr>';
      }
      renderApiAlert(alertBox, err.message, 'warning');
    }
  }

  async function initProfile() {
    const container = document.getElementById('student-profile-details');
    const alertBox = document.getElementById('page-alert');
    if (!container) return;

    container.innerHTML = '<div class="loading-state"><span class="spinner"></span> Loading student profile...</div>';
    try {
      const profile = await window.ApiClient.getStudentProfile();
      container.innerHTML = `
        <div class="verification-details-grid" style="padding:0;">
          <div class="detail-item"><label>Student Name</label><div class="detail-value">${escapeHtml(profile.studentName || profile.name || 'N/A')}</div></div>
          <div class="detail-item"><label>USN / Student ID</label><div class="detail-value mono">${escapeHtml(profile.studentId || profile.usn || 'N/A')}</div></div>
          <div class="detail-item"><label>Email Address</label><div class="detail-value">${escapeHtml(profile.email || 'N/A')}</div></div>
          <div class="detail-item"><label>College Name</label><div class="detail-value">${escapeHtml(profile.collegeName || 'N/A')}</div></div>
          <div class="detail-item"><label>Department</label><div class="detail-value">${escapeHtml(profile.department || 'N/A')}</div></div>
          <div class="detail-item"><label>Course Name</label><div class="detail-value">${escapeHtml(profile.courseName || 'N/A')}</div></div>
          <div class="detail-item"><label>Academic Year</label><div class="detail-value">${escapeHtml(profile.academicYear || 'N/A')}</div></div>
        </div>
      `;
    } catch (err) {
      container.innerHTML = '<div class="empty-state">Unable to load student profile.</div>';
      renderApiAlert(alertBox, err.message, 'warning');
    }
  }

  async function initMyCertificates() {
    const tbody = document.getElementById('my-certificates-body');
    const alertBox = document.getElementById('page-alert');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="6"><div class="loading-state"><span class="spinner"></span> Loading your certificates...</div></td></tr>';
    try {
      const res = await window.ApiClient.getStudentCertificates();
      const certs = Array.isArray(res) ? res : res.certificates || [];

      if (!certs.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-state"><i class="fa-solid fa-award"></i><p>No certificates found for your account.</p></td></tr>';
        return;
      }

      tbody.innerHTML = certs
        .map(
          (c) => `
          <tr>
            <td class="mono"><strong>${escapeHtml(c.certificateId)}</strong></td>
            <td>${escapeHtml(c.course || c.courseName)}</td>
            <td>${escapeHtml(formatDate(c.issueDate))}</td>
            <td>${window.CertificateUI.renderRegistrationBadge(c.status || c.registrationStatus)}</td>
            <td class="mono">${escapeHtml(c.blockchainTxRef || c.txHash || 'Pending')}</td>
            <td>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <a href="./certificate-details.html?id=${encodeURIComponent(c.certificateId)}" class="btn btn-secondary btn-sm">
                  <i class="fa-regular fa-eye"></i> View
                </a>
                <button class="btn btn-primary btn-sm" data-download-id="${escapeHtml(c.certificateId)}">
                  <i class="fa-solid fa-download"></i> PDF
                </button>
                <button class="btn btn-secondary btn-sm" data-copy-id="${escapeHtml(c.certificateId)}" title="Copy Certificate ID">
                  <i class="fa-regular fa-copy"></i> Copy ID
                </button>
              </div>
            </td>
          </tr>
        `
        )
        .join('');
    } catch (err) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">Unable to load your certificates.</td></tr>';
      renderApiAlert(alertBox, err.message, 'warning');
    }

    tbody.addEventListener('click', (e) => {
      const dlBtn = e.target.closest('[data-download-id]');
      if (dlBtn) {
        window.CertificateUI.downloadCertificate(dlBtn.dataset.downloadId, dlBtn);
        return;
      }
      const copyBtn = e.target.closest('[data-copy-id]');
      if (copyBtn) {
        window.CertificateUI.copyCertificateId(copyBtn.dataset.copyId);
      }
    });
  }

  async function initCertificateDetails() {
    const params = new URLSearchParams(window.location.search);
    const certId = params.get('id');
    const container = document.getElementById('certificate-details-container');
    const alertBox = document.getElementById('page-alert');
    const actionsBar = document.getElementById('details-actions');
    const downloadBtn = document.getElementById('details-download-btn');
    const copyBtn = document.getElementById('details-copy-btn');
    const shareBtn = document.getElementById('details-share-btn');

    if (!container) return;

    if (!certId) {
      container.innerHTML = '<div class="empty-state"><i class="fa-solid fa-circle-info"></i><p>Select a certificate from <a href="./my-certificates.html" style="color:var(--blue-700);font-weight:600;">My Certificates</a> to view its details.</p></div>';
      return;
    }

    container.innerHTML = '<div class="loading-state"><span class="spinner"></span> Loading certificate details...</div>';
    try {
      const res = await window.ApiClient.getCertificateDetails(certId);
      const cert = res.certificate || res;
      container.innerHTML = window.CertificateUI.renderCertificatePreview(cert);
      if (actionsBar) actionsBar.classList.remove('hidden');

      if (downloadBtn) {
        downloadBtn.addEventListener('click', () => window.CertificateUI.downloadCertificate(cert.certificateId, downloadBtn));
      }
      if (copyBtn) {
        copyBtn.addEventListener('click', () => window.CertificateUI.copyCertificateId(cert.certificateId));
      }
      if (shareBtn) {
        shareBtn.addEventListener('click', async () => {
          const shareText = `Verify my academic certificate using Certificate ID: ${cert.certificateId}`;
          if (navigator.share) {
            try {
              await navigator.share({ title: 'Academic Certificate ID', text: shareText });
              return;
            } catch (_) {}
          }
          await window.CertificateUI.copyCertificateId(cert.certificateId);
          showToast('Certificate ID copied to clipboard for sharing with employers.', 'info');
        });
      }
    } catch (err) {
      container.innerHTML = '<div class="empty-state">Unable to load certificate details.</div>';
      renderApiAlert(alertBox, err.message, 'warning');
    }
  }

  return {
    initDashboard,
    initProfile,
    initMyCertificates,
    initCertificateDetails
  };
})();
