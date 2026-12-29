/**
 * Shared Certificate Rendering, PDF Download & Verification Result Helpers
 */
window.CertificateUI = (function () {
  const { escapeHtml, formatDate, formatDateTime } = window.Validation;
  const { VERIFICATION_STATUSES } = window.APP_CONFIG;

  function renderRegistrationBadge(status) {
    const normalized = String(status || '').toUpperCase();
    if (normalized === 'REGISTERED ON BLOCKCHAIN' || normalized === 'REGISTERED' || normalized === 'CONFIRMED') {
      return '<span class="badge badge-success"><i class="fa-solid fa-link"></i> REGISTERED ON BLOCKCHAIN</span>';
    }
    if (normalized === 'REVOKED') {
      return '<span class="badge badge-danger"><i class="fa-solid fa-ban"></i> REVOKED</span>';
    }
    if (normalized === 'REGISTRATION FAILED') {
      return '<span class="badge badge-danger"><i class="fa-solid fa-triangle-exclamation"></i> REGISTRATION FAILED</span>';
    }
    if (normalized === 'DEMO CERTIFICATE') {
      return '<span class="badge badge-warning"><i class="fa-solid fa-flask"></i> DEMO CERTIFICATE</span>';
    }
    if (normalized === 'PENDING APPROVAL') {
      return '<span class="badge badge-warning"><i class="fa-solid fa-clock"></i> PENDING APPROVAL</span>';
    }
    if (normalized === 'GENERATED') {
      return '<span class="badge badge-info"><i class="fa-solid fa-file-circle-check"></i> GENERATED</span>';
    }
    return '<span class="badge badge-neutral">PENDING</span>';
  }

  function renderCertificatePreview(cert) {
    const demoBanner =
      cert.isDemo && !cert.confirmedByAdmin
        ? `<div class="badge badge-warning" style="margin-bottom:12px;"><i class="fa-solid fa-flask"></i> SAMPLE / DEMO — Pending Admin Confirmation</div>`
        : '';

    const title = cert.certificateTitle || 'Academic Certificate of Achievement';
    const isHackathon = cert.category === 'hackathon' || Boolean(cert.eventName);
    const issueDateText = formatDate(cert.issueDate || '2026-12-17');

    const bodyLine = isHackathon
      ? `bearing USN <strong class="mono">${escapeHtml(cert.studentId || 'N/A')}</strong> participated in <strong>${escapeHtml(cert.eventName || 'HACKATHON')}</strong> under the Department of <strong>${escapeHtml(cert.department || 'Computer Science and Engineering')}</strong> (${escapeHtml(cert.academicYear || '2024-26')}).`
      : `bearing USN <strong class="mono">${escapeHtml(cert.studentId || 'N/A')}</strong> has ${cert.isDemo && !cert.confirmedByAdmin ? 'a sample record for' : 'successfully completed'} <strong>${escapeHtml(cert.course || cert.courseName || 'OBJECT ORIENTED PROGRAMMING IN JAVA')}</strong>${cert.learningPlatform ? ` via <strong>${escapeHtml(cert.learningPlatform)}</strong>` : ''} in the Department of <strong>${escapeHtml(cert.department || 'Computer Science and Engineering')}</strong> (${escapeHtml(cert.academicYear || '2024-26')}).`;

    return `
      <div class="certificate-preview-shell">
        <div class="certificate-inner-border">
          ${demoBanner}
          <img src="../assets/icons/certificate-badge.svg" alt="Certificate Seal" class="certificate-seal">
          <div class="certificate-institution">${escapeHtml(cert.institutionName || cert.collegeName || 'AKSHAYA INSTITUTE OF TECHNOLOGY, TUMAKURU')}</div>
          <h3 class="certificate-heading">${escapeHtml(title)}</h3>
          <p style="margin:0;color:var(--slate-600);">This is proudly presented to</p>
          <div class="certificate-recipient">${escapeHtml(cert.studentName || 'Student Name')}</div>
          <p style="margin:10px auto 0;max-width:560px;color:var(--slate-700);">${bodyLine}</p>

          <div class="certificate-meta-grid">
            <div class="certificate-meta-item">
              <span>Certificate ID</span>
              <strong class="mono">${escapeHtml(cert.certificateId || 'Pending Assignment')}</strong>
            </div>
            <div class="certificate-meta-item">
              <span>Issue Date</span>
              <strong>${escapeHtml(issueDateText)}</strong>
            </div>
            <div class="certificate-meta-item">
              <span>SHA-256 Hash</span>
              <strong class="mono" style="font-size:0.78rem;word-break:break-all;">${escapeHtml(cert.sha256Hash || 'Pending')}</strong>
            </div>
            <div class="certificate-meta-item">
              <span>Blockchain Transaction Hash</span>
              <div class="mono" style="font-size:0.78rem;word-break:break-all;">${renderTxLink(cert.blockchainTxRef || cert.txHash)}</div>
            </div>
            <div class="certificate-meta-item">
              <span>Issuing Authority</span>
              <strong>${escapeHtml(cert.issuingAuthority || 'Head of Department (CSE), AIT Tumakuru')}</strong>
            </div>
            <div class="certificate-meta-item">
              <span>Registration Status</span>
              <div>${renderRegistrationBadge(cert.registrationStatus || cert.status)}</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  async function downloadCertificate(certificateId, triggerBtn) {
    if (!certificateId) {
      window.ApiClient.showToast('Certificate ID is required for download.', 'warning');
      return;
    }
    window.ApiClient.setButtonLoading(triggerBtn, true, 'Downloading...');
    try {
      const blob = await window.ApiClient.downloadCertificatePdf(certificateId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `certificate-${certificateId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      window.ApiClient.showToast('Certificate PDF downloaded.', 'success');
    } catch (err) {
      window.ApiClient.showToast(err.message || 'Unable to download certificate PDF.', 'error');
    } finally {
      window.ApiClient.setButtonLoading(triggerBtn, false);
    }
  }

  async function copyCertificateId(certificateId) {
    if (!certificateId) return;
    try {
      await navigator.clipboard.writeText(certificateId);
      window.ApiClient.showToast(`Copied Certificate ID: ${certificateId}`, 'success');
    } catch (_) {
      window.ApiClient.showToast('Could not copy automatically. Please copy manually.', 'warning');
    }
  }

  function renderVerificationResult(result) {
    const rawStatus = String(result.status || '').toUpperCase();
    let statusClass = 'status-not-found';
    let icon = 'fa-circle-question';
    let statusLabel = result.status || VERIFICATION_STATUSES.NOT_FOUND;

    if (rawStatus === VERIFICATION_STATUSES.VALID || rawStatus === 'VALID') {
      statusClass = 'status-valid';
      icon = 'fa-shield-check';
      statusLabel = VERIFICATION_STATUSES.VALID;
    } else if (rawStatus === VERIFICATION_STATUSES.MODIFIED || rawStatus === 'MODIFIED') {
      statusClass = 'status-modified';
      icon = 'fa-triangle-exclamation';
      statusLabel = VERIFICATION_STATUSES.MODIFIED;
    } else if (rawStatus === VERIFICATION_STATUSES.REVOKED || rawStatus === 'REVOKED') {
      statusClass = 'status-revoked';
      icon = 'fa-ban';
      statusLabel = VERIFICATION_STATUSES.REVOKED;
    } else if (rawStatus === VERIFICATION_STATUSES.UNAVAILABLE) {
      statusClass = 'status-revoked';
      icon = 'fa-plug-circle-xmark';
      statusLabel = 'VERIFICATION UNAVAILABLE';
    } else {
      statusLabel = VERIFICATION_STATUSES.NOT_FOUND;
    }

    const noteHtml = result.verificationNote
      ? `<div class="alert alert-info" style="margin:0 24px 20px;"><i class="fa-solid fa-circle-info"></i><div>${escapeHtml(result.verificationNote)}</div></div>`
      : '';

    const unavailableHtml =
      rawStatus === VERIFICATION_STATUSES.UNAVAILABLE && result.message
        ? `<div class="alert alert-danger" style="margin:18px 24px 0;"><i class="fa-solid fa-triangle-exclamation"></i><div>${escapeHtml(result.message)}</div></div>`
        : '';

    const studentNameHtml = result.studentName
      ? `<div class="detail-item"><label>Student Name</label><div class="detail-value">${escapeHtml(result.studentName)}</div></div>`
      : `<div class="detail-item"><label>Student Name</label><div class="detail-value">Restricted / Not Disclosed</div></div>`;

    return `
      <div class="verification-result-card">
        <div class="verification-status-banner ${statusClass}">
          <div class="verification-status-title">
            <i class="fa-solid ${icon}"></i>
            <span>${escapeHtml(statusLabel)}</span>
          </div>
          <span class="mono" style="font-size:0.85rem;">Checked: ${escapeHtml(formatDateTime(result.verifiedAt || new Date().toISOString()))}</span>
        </div>
        ${unavailableHtml}
        <div class="verification-details-grid">
          <div class="detail-item">
            <label>Certificate ID</label>
            <div class="detail-value mono">${escapeHtml(result.certificateId || 'N/A')}</div>
          </div>
          ${studentNameHtml}
          <div class="detail-item">
            <label>Institution</label>
            <div class="detail-value">${escapeHtml(result.institution || result.institutionName || 'N/A')}</div>
          </div>
          <div class="detail-item">
            <label>Certificate Issue Date</label>
            <div class="detail-value">${escapeHtml(formatDate(result.issueDate))}</div>
          </div>
          <div class="detail-item">
            <label>Verification Status</label>
            <div class="detail-value">${escapeHtml(statusLabel)}</div>
          </div>
          <div class="detail-item">
            <label>Blockchain Transaction Reference</label>
            <div class="detail-value mono">${escapeHtml(result.blockchainTxRef || result.txHash || 'N/A')}</div>
          </div>
        </div>
        ${noteHtml}
      </div>
    `;
  }

  function renderTxLink(txHash) {
    if (!txHash) return '<span style="color:var(--slate-500);">Not Registered</span>';
    const explorer = window.APP_CONFIG && window.APP_CONFIG.BLOCKCHAIN_EXPLORER_URL;
    const shortHash = txHash.length > 22 ? `${txHash.slice(0, 12)}...${txHash.slice(-8)}` : txHash;
    if (explorer) {
      return `<a href="${escapeHtml(explorer)}/${escapeHtml(txHash)}" target="_blank" rel="noopener noreferrer" class="mono" style="color:var(--blue-700);text-decoration:underline;" title="${escapeHtml(txHash)}"><i class="fa-solid fa-arrow-up-right-from-square"></i> ${escapeHtml(shortHash)}</a>`;
    }
    return `<button type="button" class="mono" onclick="navigator.clipboard&&navigator.clipboard.writeText('${escapeHtml(txHash)}');window.ApiClient.showToast('Copied Tx Hash: ${escapeHtml(txHash)}','info');" style="background:none;border:none;padding:0;color:var(--blue-700);text-decoration:underline;cursor:pointer;font-size:inherit;" title="Click to copy full Tx Hash: ${escapeHtml(txHash)}">${escapeHtml(shortHash)}</button>`;
  }

  return {
    renderRegistrationBadge,
    renderCertificatePreview,
    renderTxLink,
    downloadCertificate,
    copyCertificateId,
    renderVerificationResult
  };
})();
