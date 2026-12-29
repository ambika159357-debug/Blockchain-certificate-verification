/**
 * Verifier Dashboard & Certificate Verification Logic
 */
window.VerifierModule = (function () {
  const { escapeHtml, formatDateTime, validatePdfFile, validateRequiredFields } = window.Validation;
  const { renderApiAlert, clearApiAlert, setButtonLoading, showToast } = window.ApiClient;

  async function initDashboard() {
    const alertBox = document.getElementById('page-alert');
    const totalEl = document.getElementById('stat-verifier-total');
    const validEl = document.getElementById('stat-verifier-valid');
    const flaggedEl = document.getElementById('stat-verifier-flagged');

    try {
      const data = await window.ApiClient.getVerifierDashboard();
      if (totalEl) totalEl.textContent = data.totalVerifications ?? 0;
      if (validEl) validEl.textContent = data.validCount ?? 0;
      if (flaggedEl) flaggedEl.textContent = data.flaggedCount ?? 0;
    } catch (err) {
      renderApiAlert(alertBox, err.message, 'warning');
    }
  }

  function initVerifyPage() {
    const tabUpload = document.getElementById('tab-upload');
    const tabId = document.getElementById('tab-id');
    const panelUpload = document.getElementById('panel-upload');
    const panelId = document.getElementById('panel-id');

    const dropzone = document.getElementById('pdf-dropzone');
    const fileInput = document.getElementById('pdf-file-input');
    const selectedFileEl = document.getElementById('selected-file-name');
    const uploadForm = document.getElementById('verify-upload-form');
    const uploadSubmitBtn = document.getElementById('verify-upload-btn');

    const idForm = document.getElementById('verify-id-form');
    const idSubmitBtn = document.getElementById('verify-id-btn');

    const alertBox = document.getElementById('page-alert');
    const resultContainer = document.getElementById('verification-result-container');

    let selectedFile = null;

    function switchMode(mode) {
      clearApiAlert(alertBox);
      if (mode === 'upload') {
        tabUpload.classList.add('active');
        tabId.classList.remove('active');
        panelUpload.classList.remove('hidden');
        panelId.classList.add('hidden');
      } else {
        tabId.classList.add('active');
        tabUpload.classList.remove('active');
        panelId.classList.remove('hidden');
        panelUpload.classList.add('hidden');
      }
    }

    if (tabUpload && tabId) {
      tabUpload.addEventListener('click', () => switchMode('upload'));
      tabId.addEventListener('click', () => switchMode('id'));
    }

    function handleFileSelection(file) {
      if (!file) return;
      const check = validatePdfFile(file);
      if (!check.valid) {
        selectedFile = null;
        if (selectedFileEl) selectedFileEl.classList.add('hidden');
        renderApiAlert(alertBox, check.message, 'warning');
        return;
      }
      clearApiAlert(alertBox);
      selectedFile = file;
      if (selectedFileEl) {
        selectedFileEl.innerHTML = `<i class="fa-solid fa-file-pdf" style="color:var(--danger-600);"></i> ${escapeHtml(file.name)} (${(file.size / 1024).toFixed(1)} KB)`;
        selectedFileEl.classList.remove('hidden');
      }
    }

    if (dropzone && fileInput) {
      dropzone.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', () => {
        if (fileInput.files && fileInput.files[0]) {
          handleFileSelection(fileInput.files[0]);
        }
      });

      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
      });
      dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
          handleFileSelection(e.dataTransfer.files[0]);
        }
      });
    }

    if (uploadForm) {
      uploadForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearApiAlert(alertBox);

        const check = validatePdfFile(selectedFile);
        if (!check.valid) {
          renderApiAlert(alertBox, check.message, 'warning');
          return;
        }

        setButtonLoading(uploadSubmitBtn, true, 'Verifying SHA-256 & Blockchain...');
        try {
          const optionalCertIdInput = document.getElementById('upload-cert-id');
          const optionalCertId = optionalCertIdInput ? optionalCertIdInput.value.trim() : '';
          const result = await window.ApiClient.verifyCertificateByPdf(selectedFile, optionalCertId);
          resultContainer.innerHTML = window.CertificateUI.renderVerificationResult(result);
          resultContainer.classList.remove('hidden');
          showToast('Verification completed.', 'info');
        } catch (err) {
          renderApiAlert(alertBox, err.message);
        } finally {
          setButtonLoading(uploadSubmitBtn, false);
        }
      });
    }

    if (idForm) {
      idForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearApiAlert(alertBox);

        if (!validateRequiredFields(idForm, [{ name: 'certificateId', required: true, label: 'Certificate ID' }])) {
          return;
        }

        const certId = idForm.certificateId.value.trim();
        setButtonLoading(idSubmitBtn, true, 'Checking Blockchain...');
        try {
          const result = await window.ApiClient.verifyCertificateById(certId);
          resultContainer.innerHTML = window.CertificateUI.renderVerificationResult(result);
          resultContainer.classList.remove('hidden');
          showToast('Verification completed.', 'info');
        } catch (err) {
          renderApiAlert(alertBox, err.message);
        } finally {
          setButtonLoading(idSubmitBtn, false);
        }
      });
    }
  }

  async function initVerificationHistory() {
    const tbody = document.getElementById('verifier-history-body');
    const alertBox = document.getElementById('page-alert');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="4"><div class="loading-state"><span class="spinner"></span> Loading verification history...</div></td></tr>';
    try {
      const res = await window.ApiClient.getVerifierHistory();
      const logs = Array.isArray(res) ? res : res.history || [];
      if (!logs.length) {
        tbody.innerHTML = '<tr><td colspan="4" class="empty-state"><i class="fa-solid fa-clock-rotate-left"></i><p>No verification checks performed yet.</p></td></tr>';
        return;
      }
      tbody.innerHTML = logs
        .map(
          (log) => `
          <tr>
            <td class="mono">${escapeHtml(log.certificateId || 'Uploaded PDF')}</td>
            <td>${escapeHtml(formatDateTime(log.verifiedAt || log.date))}</td>
            <td><strong>${escapeHtml(log.result || log.status)}</strong></td>
            <td>${escapeHtml(log.verifier || log.verifierEmail || 'Self')}</td>
          </tr>
        `
        )
        .join('');
    } catch (err) {
      tbody.innerHTML = '<tr><td colspan="4" class="empty-state">Unable to load verification history.</td></tr>';
      renderApiAlert(alertBox, err.message, 'warning');
    }
  }

  return {
    initDashboard,
    initVerifyPage,
    initVerificationHistory
  };
})();
