/**
 * Admin Dashboard Logic
 */
window.AdminModule = (function () {
  const { escapeHtml, formatDate, formatDateTime, validateRequiredFields } = window.Validation;
  const { showToast, renderApiAlert, clearApiAlert, setButtonLoading } = window.ApiClient;

  function initOverview() {
    const alertBox = document.getElementById('page-alert');
    loadStats(alertBox);
    initViewStudents();
  }

  async function loadStats(alertBox) {
    try {
      const stats = await window.ApiClient.getAdminStats();
      const map = {
        'stat-students': stats.totalStudents ?? 0,
        'stat-issued': stats.totalCertificatesIssued ?? stats.totalIssued ?? 0,
        'stat-registered': stats.totalCertificatesRegistered ?? stats.totalRegistered ?? 0,
        'stat-revoked': stats.totalCertificatesRevoked ?? stats.totalRevoked ?? 0,
        'stat-verifications': stats.totalVerificationRequests ?? stats.totalVerifications ?? 0
      };
      Object.entries(map).forEach(([id, val]) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      });
    } catch (err) {
      renderApiAlert(alertBox, err.message, 'warning');
    }
  }

  function initAddStudent() {
    const form = document.getElementById('add-student-form');
    const alertBox = document.getElementById('page-alert');
    const submitBtn = document.getElementById('add-student-submit');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearApiAlert(alertBox);

      const rules = [
        { name: 'studentName', required: true, label: 'Student Name' },
        { name: 'studentId', required: true, label: 'USN / Student ID' },
        { name: 'department', required: true, label: 'Department' },
        { name: 'collegeName', required: true, label: 'College Name' },
        { name: 'courseName', required: true, label: 'Course Name' },
        { name: 'academicYear', required: true, label: 'Academic Year' },
        { name: 'email', required: true, email: true, label: 'Email Address' }
      ];

      if (!validateRequiredFields(form, rules)) return;

      const payload = {
        studentName: form.studentName.value.trim(),
        studentId: form.studentId.value.trim(),
        department: form.department.value.trim(),
        collegeName: form.collegeName.value.trim(),
        courseName: form.courseName.value.trim(),
        academicYear: form.academicYear.value.trim(),
        email: form.email.value.trim()
      };

      setButtonLoading(submitBtn, true, 'Adding Student...');
      try {
        const res = await window.ApiClient.addStudent(payload);
        showToast(res.message || 'Student added successfully.', 'success');
        renderApiAlert(alertBox, res.message || `Student ${payload.studentName} (${payload.studentId}) registered.`, 'success');
        form.reset();
      } catch (err) {
        renderApiAlert(alertBox, err.message);
      } finally {
        setButtonLoading(submitBtn, false);
      }
    });
  }

  function renderStudentStatusBadge(status) {
    const s = String(status || 'Not Registered');
    if (s === 'Registered') {
      return '<span class="badge badge-success"><i class="fa-solid fa-circle-check"></i> Registered</span>';
    }
    if (s === 'Email Verification Pending') {
      return '<span class="badge badge-warning"><i class="fa-solid fa-clock"></i> Email Verification Pending</span>';
    }
    if (s === 'Account Inactive') {
      return '<span class="badge badge-danger"><i class="fa-solid fa-ban"></i> Account Inactive</span>';
    }
    return '<span class="badge badge-neutral"><i class="fa-regular fa-circle"></i> Not Registered</span>';
  }

  function extractUsnYear(usn) {
    const match = String(usn || '').match(/^\d[A-Z]{2}(\d{2})/i);
    return match ? `20${match[1]}` : '';
  }

  async function initViewStudents() {
    const tbody = document.getElementById('students-table-body');
    const alertBox = document.getElementById('page-alert');
    const searchInput = document.getElementById('student-search');
    const yearFilter = document.getElementById('student-year-filter');
    const countBadge = document.getElementById('student-total-badge');
    const detailPanel = document.getElementById('student-detail-panel');
    const detailBody = document.getElementById('student-detail-body');
    const editPanel = document.getElementById('student-edit-panel');
    const editForm = document.getElementById('student-edit-form');
    if (!tbody) return;

    let allStudents = [];

    function populateYearFilter(list) {
      if (!yearFilter) return;
      const years = Array.from(new Set(list.map((s) => extractUsnYear(s.studentId)).filter(Boolean))).sort();
      const current = yearFilter.value;
      yearFilter.innerHTML =
        '<option value="">All USN Years</option>' +
        years.map((y) => `<option value="${escapeHtml(y)}">USN Batch ${escapeHtml(y)}</option>`).join('');
      if (current) yearFilter.value = current;
    }

    function renderRows(list) {
      if (countBadge) {
        countBadge.textContent = `Showing ${list.length} of ${allStudents.length} Students`;
      }
      if (!list.length) {
        tbody.innerHTML =
          '<tr><td colspan="10" class="empty-state"><i class="fa-solid fa-users-slash"></i><p>No student records found.</p></td></tr>';
        return;
      }
      tbody.innerHTML = list
        .map(
          (s, index) => `
          <tr>
            <td>${index + 1}</td>
            <td><strong>${escapeHtml(s.studentName || s.name)}</strong></td>
            <td class="mono">${escapeHtml(s.studentId)}</td>
            <td>${escapeHtml(s.email)}</td>
            <td>${escapeHtml(s.department)}</td>
            <td>${escapeHtml(s.courseName || s.course)}</td>
            <td>${escapeHtml(s.collegeName)}</td>
            <td>${escapeHtml(s.academicYear)}</td>
            <td>${renderStudentStatusBadge(s.registrationStatus)}</td>
            <td>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-secondary btn-sm" data-student-view="${escapeHtml(s.studentId)}" title="View Details">
                  <i class="fa-regular fa-eye"></i> View
                </button>
                <button type="button" class="btn btn-primary btn-sm" data-student-edit="${escapeHtml(s.studentId)}" title="Edit Student">
                  <i class="fa-regular fa-pen-to-square"></i> Edit
                </button>
                <button type="button" class="btn btn-danger btn-sm" data-student-delete="${escapeHtml(s.studentId)}" title="Delete Student">
                  <i class="fa-regular fa-trash-can"></i> Delete
                </button>
              </div>
            </td>
          </tr>
        `
        )
        .join('');
    }

    function applyFilters() {
      const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
      const yr = yearFilter ? yearFilter.value : '';
      const filtered = allStudents.filter((s) => {
        const matchesQuery =
          !q ||
          String(s.studentName || s.name || '').toLowerCase().includes(q) ||
          String(s.studentId || '').toLowerCase().includes(q) ||
          String(s.email || '').toLowerCase().includes(q);
        const matchesYear = !yr || extractUsnYear(s.studentId) === yr;
        return matchesQuery && matchesYear;
      });
      renderRows(filtered);
    }

    async function loadStudents() {
      tbody.innerHTML =
        '<tr><td colspan="10"><div class="loading-state"><span class="spinner"></span> Loading students...</div></td></tr>';
      try {
        const res = await window.ApiClient.getStudents();
        allStudents = Array.isArray(res) ? res : res.students || [];
        populateYearFilter(allStudents);
        applyFilters();
      } catch (err) {
        tbody.innerHTML = '<tr><td colspan="10" class="empty-state">Unable to load student records.</td></tr>';
        renderApiAlert(alertBox, err.message, 'warning');
      }
    }

    await loadStudents();

    if (searchInput) searchInput.addEventListener('input', applyFilters);
    if (yearFilter) yearFilter.addEventListener('change', applyFilters);

    tbody.addEventListener('click', async (e) => {
      const viewBtn = e.target.closest('[data-student-view]');
      if (viewBtn && detailPanel && detailBody) {
        const student = allStudents.find((s) => s.studentId === viewBtn.dataset.studentView);
        if (student) {
          detailBody.innerHTML = `
            <div class="verification-details-grid" style="padding:0;">
              <div class="detail-item"><label>Student Name</label><div class="detail-value">${escapeHtml(student.studentName || student.name)}</div></div>
              <div class="detail-item"><label>USN</label><div class="detail-value mono">${escapeHtml(student.studentId)}</div></div>
              <div class="detail-item"><label>Email ID</label><div class="detail-value">${escapeHtml(student.email)}</div></div>
              <div class="detail-item"><label>Department</label><div class="detail-value">${escapeHtml(student.department)}</div></div>
              <div class="detail-item"><label>Course Name</label><div class="detail-value">${escapeHtml(student.courseName || student.course)}</div></div>
              <div class="detail-item"><label>College Name</label><div class="detail-value">${escapeHtml(student.collegeName)}</div></div>
              <div class="detail-item"><label>Academic Year</label><div class="detail-value">${escapeHtml(student.academicYear)}</div></div>
              <div class="detail-item"><label>Registration Status</label><div class="detail-value">${renderStudentStatusBadge(student.registrationStatus)}</div></div>
            </div>
          `;
          detailPanel.classList.remove('hidden');
          if (editPanel) editPanel.classList.add('hidden');
          detailPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        return;
      }

      const editBtn = e.target.closest('[data-student-edit]');
      if (editBtn && editPanel && editForm) {
        const student = allStudents.find((s) => s.studentId === editBtn.dataset.studentEdit);
        if (student) {
          editForm.studentId.value = student.studentId;
          editForm.studentName.value = student.studentName || student.name || '';
          editForm.email.value = student.email || '';
          editForm.department.value = student.department || '';
          editForm.courseName.value = student.courseName || student.course || '';
          editForm.collegeName.value = student.collegeName || '';
          editForm.academicYear.value = student.academicYear || '';
          editPanel.classList.remove('hidden');
          if (detailPanel) detailPanel.classList.add('hidden');
          editPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        return;
      }

      const delBtn = e.target.closest('[data-student-delete]');
      if (delBtn) {
        const targetId = delBtn.dataset.studentDelete;
        if (!window.confirm(`Are you sure you want to delete/deactivate student ${targetId}?`)) {
          return;
        }
        setButtonLoading(delBtn, true, 'Deleting...');
        try {
          await window.ApiClient.deleteStudent(targetId);
          showToast(`Student ${targetId} removed.`, 'success');
          await loadStudents();
          loadStats(alertBox);
        } catch (err) {
          renderApiAlert(alertBox, err.message);
        } finally {
          setButtonLoading(delBtn, false);
        }
      }
    });

    if (editForm) {
      const saveBtn = document.getElementById('student-edit-save');
      editForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearApiAlert(alertBox);
        const targetId = editForm.studentId.value.trim();
        setButtonLoading(saveBtn, true, 'Saving...');
        try {
          await window.ApiClient.updateStudent(targetId, {
            studentName: editForm.studentName.value.trim(),
            email: editForm.email.value.trim(),
            department: editForm.department.value.trim(),
            courseName: editForm.courseName.value.trim(),
            collegeName: editForm.collegeName.value.trim(),
            academicYear: editForm.academicYear.value.trim()
          });
          showToast(`Student ${targetId} updated successfully.`, 'success');
          if (editPanel) editPanel.classList.add('hidden');
          await loadStudents();
        } catch (err) {
          renderApiAlert(alertBox, err.message);
        } finally {
          setButtonLoading(saveBtn, false);
        }
      });
    }
  }

  function initGenerateCertificate() {
    const form = document.getElementById('generate-cert-form');
    const registerForm = document.getElementById('register-cert-form');
    const alertBox = document.getElementById('page-alert');
    const previewContainer = document.getElementById('certificate-preview-container');
    const previewActions = document.getElementById('certificate-preview-actions');
    const generateBtn = document.getElementById('generate-cert-submit');
    const downloadBtn = document.getElementById('download-generated-pdf');
    const registerBtn = document.getElementById('register-generated-cert');

    if (!form) return;

    let currentCertificate = null;

    const studentSelect = document.getElementById('student-select');
    const certTypeSelect = document.getElementById('cert-type-select');
    const issueDateInput = document.getElementById('issueDate');
    if (issueDateInput && !issueDateInput.value) {
      issueDateInput.value = '2026-12-17';
    }

    if (studentSelect) {
      window.ApiClient.getStudents()
        .then((res) => {
          const list = Array.isArray(res) ? res : res.students || [];
          studentSelect.innerHTML =
            '<option value="">-- Select Student (optional quick fill) --</option>' +
            list
              .map(
                (s) =>
                  `<option value="${escapeHtml(s.studentId)}" data-name="${escapeHtml(s.studentName || s.name)}" data-dept="${escapeHtml(s.department)}" data-college="${escapeHtml(s.collegeName)}" data-course="${escapeHtml(s.courseName || s.course)}" data-year="${escapeHtml(s.academicYear)}">${escapeHtml(s.studentId)} - ${escapeHtml(s.studentName || s.name)}</option>`
              )
              .join('');
        })
        .catch(() => {});

      studentSelect.addEventListener('change', () => {
        const opt = studentSelect.options[studentSelect.selectedIndex];
        if (!opt || !opt.value) return;
        form.studentId.value = opt.value;
        form.studentName.value = opt.dataset.name || '';
        form.department.value = opt.dataset.dept || '';
        form.institutionName.value = opt.dataset.college || '';
        if (!form.course.value) form.course.value = opt.dataset.course || '';
        form.academicYear.value = opt.dataset.year || '2024-26';
      });
    }

    if (certTypeSelect) {
      certTypeSelect.addEventListener('change', () => {
        const type = certTypeSelect.value;
        if (type === 'java_course') {
          form.course.value = 'OBJECT ORIENTED PROGRAMMING IN JAVA';
        } else if (type === 'hackathon') {
          form.course.value = 'HACKATHON PARTICIPATION';
        }
      });
    }

    function updatePreview(certData) {
      previewContainer.innerHTML = window.CertificateUI.renderCertificatePreview(certData);
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearApiAlert(alertBox);

      const rules = [
        { name: 'studentName', required: true, label: 'Student Name' },
        { name: 'studentId', required: true, label: 'Student ID' },
        { name: 'course', required: true, label: 'Course / Degree' },
        { name: 'department', required: true, label: 'Department' },
        { name: 'institutionName', required: true, label: 'Institution Name' },
        { name: 'academicYear', required: true, label: 'Academic Year' },
        { name: 'issueDate', required: true, label: 'Issue Date' }
      ];

      if (!validateRequiredFields(form, rules)) return;

      const payload = {
        studentName: form.studentName.value.trim(),
        studentId: form.studentId.value.trim(),
        category: certTypeSelect ? certTypeSelect.value : 'academic',
        certificateId: form.certificateId.value.trim() || undefined,
        course: form.course.value.trim(),
        department: form.department.value.trim(),
        institutionName: form.institutionName.value.trim(),
        academicYear: form.academicYear.value.trim(),
        issueDate: form.issueDate.value || '2026-12-17',
        grade: form.grade.value.trim() || undefined,
        isDemo: false,
        confirmedByAdmin: true,
        forceNew: true
      };

      setButtonLoading(generateBtn, true, 'Generating...');
      try {
        const res = await window.ApiClient.generateCertificate(payload);
        currentCertificate = res.certificate || res;
        if (currentCertificate.certificateId) {
          form.certificateId.value = currentCertificate.certificateId;
          const regInput = document.getElementById('register-cert-id');
          if (regInput) regInput.value = currentCertificate.certificateId;
        }
        updatePreview(currentCertificate);
        previewActions.classList.remove('hidden');
        showToast('Certificate generated successfully.', 'success');
      } catch (err) {
        renderApiAlert(alertBox, err.message);
      } finally {
        setButtonLoading(generateBtn, false);
      }
    });

    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        const certId = (currentCertificate && currentCertificate.certificateId) || form.certificateId.value.trim();
        window.CertificateUI.downloadCertificate(certId, downloadBtn);
      });
    }

    if (registerBtn) {
      registerBtn.addEventListener('click', async () => {
        const certId = (currentCertificate && currentCertificate.certificateId) || form.certificateId.value.trim();
        if (!certId) {
          showToast('Generate a certificate first to obtain a Certificate ID.', 'warning');
          return;
        }
        setButtonLoading(registerBtn, true, 'Registering...');
        try {
          const res = await window.ApiClient.registerCertificate(certId);
          currentCertificate = { ...(currentCertificate || {}), ...(res.certificate || res) };
          updatePreview(currentCertificate);
          showToast('Certificate registered on blockchain.', 'success');
        } catch (err) {
          renderApiAlert(alertBox, err.message);
        } finally {
          setButtonLoading(registerBtn, false);
        }
      });
    }

    if (registerForm) {
      const directRegBtn = document.getElementById('direct-register-submit');
      registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearApiAlert(alertBox);
        if (!validateRequiredFields(registerForm, [{ name: 'certificateId', required: true, label: 'Certificate ID' }])) {
          return;
        }
        const certId = registerForm.certificateId.value.trim();
        setButtonLoading(directRegBtn, true, 'Registering...');
        try {
          const res = await window.ApiClient.registerCertificate(certId);
          showToast(res.message || `Certificate ${certId} registered on blockchain.`, 'success');
          renderApiAlert(alertBox, res.message || `Certificate ${certId} registered. Tx: ${res.blockchainTxRef || res.txHash || 'Confirmed'}`, 'success');
        } catch (err) {
          renderApiAlert(alertBox, err.message);
        } finally {
          setButtonLoading(directRegBtn, false);
        }
      });
    }
  }

  async function initCertificateRecords() {
    const tbody = document.getElementById('certificates-table-body');
    const javaTbody = document.getElementById('java-course-table-body');
    const hackathonTbody = document.getElementById('hackathon-table-body');
    const alertBox = document.getElementById('page-alert');
    const searchInput = document.getElementById('certificate-search');
    const modalContainer = document.getElementById('preview-modal-body');
    const modal = document.getElementById('preview-modal');

    const tabJava = document.getElementById('cert-tab-java');
    const tabHackathon = document.getElementById('cert-tab-hackathon');
    const tabAll = document.getElementById('cert-tab-all');
    const panelJava = document.getElementById('cert-panel-java');
    const panelHackathon = document.getElementById('cert-panel-hackathon');
    const panelAll = document.getElementById('cert-panel-all');
    const bulkJavaBtn = document.getElementById('bulk-generate-java-btn');
    const bulkHackathonBtn = document.getElementById('bulk-generate-hackathon-btn');
    const bulkRegisterBtn = document.getElementById('bulk-register-all-btn');
    const testBlockchainBtn = document.getElementById('test-blockchain-reg-btn');
    const bulkProgressEl = document.getElementById('bulk-reg-progress');
    const testResultEl = document.getElementById('test-blockchain-result');

    if (!tbody) return;

    let records = [];
    let students = [];
    let hackathonStudents = [];

    function switchTab(active) {
      const tabs = [
        [tabJava, panelJava, 'java'],
        [tabHackathon, panelHackathon, 'hackathon'],
        [tabAll, panelAll, 'all']
      ];
      tabs.forEach(([t, p, key]) => {
        if (!t || !p) return;
        t.classList.toggle('active', key === active);
        p.classList.toggle('hidden', key !== active);
      });
    }

    if (tabJava) tabJava.addEventListener('click', () => switchTab('java'));
    if (tabHackathon) tabHackathon.addEventListener('click', () => switchTab('hackathon'));
    if (tabAll) tabAll.addEventListener('click', () => switchTab('all'));

    function renderCertStatusBadge(cert) {
      if (!cert) {
        return '<span class="badge badge-neutral">Not Generated</span>';
      }
      if (cert.isDemo && !cert.confirmedByAdmin) {
        return '<span class="badge badge-warning"><i class="fa-solid fa-flask"></i> Sample / Demo</span>';
      }
      return '<span class="badge badge-success"><i class="fa-solid fa-circle-check"></i> Confirmed</span>';
    }

    function renderCategoryTable(targetBody, studentList, category) {
      if (!targetBody) return;
      if (!studentList.length) {
        targetBody.innerHTML = '<tr><td colspan="6" class="empty-state">No students found.</td></tr>';
        return;
      }

      targetBody.innerHTML = studentList
        .map((s, idx) => {
          const cert = records.find((c) => c.studentId === s.studentId && c.category === category);
          const fixedTag =
            category === 'hackathon'
              ? s.isFixed
                ? ' <span class="badge badge-info">Required</span>'
                : ' <span class="badge badge-neutral">Random</span>'
              : '';

          return `
            <tr>
              <td>${idx + 1}</td>
              <td><strong>${escapeHtml(s.studentName || s.name)}</strong>${fixedTag}</td>
              <td class="mono">${escapeHtml(s.studentId)}</td>
              <td class="mono">${cert ? escapeHtml(cert.certificateId) : '--'}</td>
              <td>${renderCertStatusBadge(cert)}</td>
              <td>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  ${
                    !cert
                      ? `<button type="button" class="btn btn-primary btn-sm" data-gen-student="${escapeHtml(s.studentId)}" data-gen-cat="${escapeHtml(category)}"><i class="fa-solid fa-plus"></i> Generate Sample</button>`
                      : `
                        <button type="button" class="btn btn-secondary btn-sm" data-view-id="${escapeHtml(cert.certificateId)}"><i class="fa-regular fa-eye"></i> Preview</button>
                        <button type="button" class="btn btn-primary btn-sm" data-download-id="${escapeHtml(cert.certificateId)}"><i class="fa-solid fa-download"></i> PDF</button>
                        ${
                          cert.isDemo && !cert.confirmedByAdmin
                            ? `<button type="button" class="btn btn-success btn-sm" data-confirm-id="${escapeHtml(cert.certificateId)}"><i class="fa-solid fa-check"></i> Approve</button>`
                            : !cert.blockchainRegistered && !cert.revoked
                              ? `<button type="button" class="btn btn-success btn-sm" data-register-id="${escapeHtml(cert.certificateId)}"><i class="fa-solid fa-link"></i> Register</button>`
                              : ''
                        }
                      `
                  }
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    }

    function renderAllRecords(list) {
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="8" class="empty-state"><i class="fa-solid fa-folder-open"></i><p>No certificate records found.</p></td></tr>';
        return;
      }
      tbody.innerHTML = list
        .map(
          (c) => `
          <tr>
            <td class="mono"><strong>${escapeHtml(c.certificateId)}</strong></td>
            <td>${escapeHtml(c.studentName)}<br><span class="mono" style="font-size:0.78rem;color:var(--slate-500);">${escapeHtml(c.studentId)}</span></td>
            <td>${escapeHtml(c.certificateType || 'Academic')}</td>
            <td>${escapeHtml(formatDate(c.issueDate || '2026-12-17'))}</td>
            <td class="mono" style="font-size:0.75rem;max-width:160px;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(c.sha256Hash)}">${escapeHtml(c.sha256Hash ? c.sha256Hash.slice(0, 16) + '...' : 'N/A')}</td>
            <td>${window.CertificateUI.renderRegistrationBadge(c.registrationStatus || c.status)}</td>
            <td style="font-size:0.78rem;">${c.blockchainTxRef || c.txHash ? window.CertificateUI.renderTxLink(c.blockchainTxRef || c.txHash) : c.registrationError ? `<span style="color:var(--danger-700);">${escapeHtml(c.registrationError)}</span>` : '<span style="color:var(--slate-500);">Not Registered</span>'}</td>
            <td>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button class="btn btn-secondary btn-sm" data-view-id="${escapeHtml(c.certificateId)}">
                  <i class="fa-regular fa-eye"></i> View
                </button>
                <button class="btn btn-primary btn-sm" data-download-id="${escapeHtml(c.certificateId)}">
                  <i class="fa-solid fa-download"></i> PDF
                </button>
                ${
                  c.isDemo && !c.confirmedByAdmin
                    ? `<button class="btn btn-success btn-sm" data-confirm-id="${escapeHtml(c.certificateId)}"><i class="fa-solid fa-check"></i> Approve</button>`
                    : !c.blockchainRegistered && !c.revoked
                      ? `<button class="btn btn-success btn-sm" data-register-id="${escapeHtml(c.certificateId)}"><i class="fa-solid fa-link"></i> Register</button>`
                      : ''
                }
              </div>
            </td>
          </tr>
        `
        )
        .join('');
    }

    async function refreshData() {
      try {
        const [certRes, studRes, hackRes, summaryRes] = await Promise.all([
          window.ApiClient.getCertificates(),
          window.ApiClient.getStudents(),
          window.ApiClient.getHackathonSelection(),
          window.ApiClient.getRegistrationSummary().catch(() => null)
        ]);
        records = Array.isArray(certRes) ? certRes : certRes.certificates || [];
        students = Array.isArray(studRes) ? studRes : studRes.students || [];
        hackathonStudents = hackRes.students || [];

        if (summaryRes) {
          const statMap = {
            'reg-stat-total': summaryRes.totalCertificates ?? records.length,
            'reg-stat-java': summaryRes.javaCourseCount ?? 0,
            'reg-stat-hackathon': summaryRes.hackathonCount ?? 0,
            'reg-stat-registered': summaryRes.registeredCount ?? 0,
            'reg-stat-pending': summaryRes.pendingCount ?? 0,
            'reg-stat-failed': summaryRes.failedCount ?? 0
          };
          Object.entries(statMap).forEach(([id, val]) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
          });
        }

        renderCategoryTable(javaTbody, students, 'java_course');
        renderCategoryTable(hackathonTbody, hackathonStudents, 'hackathon');
        renderAllRecords(records);
      } catch (err) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-state">Unable to load certificate records.</td></tr>';
        renderApiAlert(alertBox, err.message, 'warning');
      }
    }

    tbody.innerHTML = '<tr><td colspan="6"><div class="loading-state"><span class="spinner"></span> Loading certificates...</div></td></tr>';
    await refreshData();

    async function handleTableAction(e) {
      const genBtn = e.target.closest('[data-gen-student]');
      if (genBtn) {
        setButtonLoading(genBtn, true, 'Generating...');
        try {
          await window.ApiClient.generateCertificate({
            studentId: genBtn.dataset.genStudent,
            category: genBtn.dataset.genCat,
            isDemo: true
          });
          showToast('Sample certificate generated.', 'success');
          await refreshData();
        } catch (err) {
          renderApiAlert(alertBox, err.message);
        } finally {
          setButtonLoading(genBtn, false);
        }
        return;
      }

      const confirmBtn = e.target.closest('[data-confirm-id]');
      if (confirmBtn) {
        setButtonLoading(confirmBtn, true, 'Approving...');
        try {
          await window.ApiClient.confirmCertificate(confirmBtn.dataset.confirmId);
          showToast('Certificate approved and ready for blockchain registration.', 'success');
          await refreshData();
        } catch (err) {
          renderApiAlert(alertBox, err.message);
        } finally {
          setButtonLoading(confirmBtn, false);
        }
        return;
      }

      const registerBtn = e.target.closest('[data-register-id]');
      if (registerBtn) {
        setButtonLoading(registerBtn, true, 'Registering...');
        try {
          const res = await window.ApiClient.registerCertificate(registerBtn.dataset.registerId);
          const cert = res.certificate || res;
          showToast(`Registered on Blockchain! Tx: ${cert.blockchainTxRef || 'Confirmed'}`, 'success');
          await refreshData();
        } catch (err) {
          renderApiAlert(alertBox, err.message);
          await refreshData();
        } finally {
          setButtonLoading(registerBtn, false);
        }
        return;
      }

      const viewBtn = e.target.closest('[data-view-id]');
      if (viewBtn && modal && modalContainer) {
        const cert = records.find((r) => String(r.certificateId) === viewBtn.dataset.viewId);
        if (cert) {
          modalContainer.innerHTML = window.CertificateUI.renderCertificatePreview(cert);
          modal.classList.remove('hidden');
          modal.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        return;
      }

      const dlBtn = e.target.closest('[data-download-id]');
      if (dlBtn) {
        window.CertificateUI.downloadCertificate(dlBtn.dataset.downloadId, dlBtn);
      }
    }

    tbody.addEventListener('click', handleTableAction);
    if (javaTbody) javaTbody.addEventListener('click', handleTableAction);
    if (hackathonTbody) hackathonTbody.addEventListener('click', handleTableAction);

    if (bulkJavaBtn) {
      bulkJavaBtn.addEventListener('click', async () => {
        setButtonLoading(bulkJavaBtn, true, 'Generating 55 PDFs...');
        try {
          const res = await window.ApiClient.bulkGenerateCertificates('java_course');
          showToast(res.message || 'Java Course Completion sample certificates generated.', 'success');
          await refreshData();
        } catch (err) {
          renderApiAlert(alertBox, err.message);
        } finally {
          setButtonLoading(bulkJavaBtn, false);
        }
      });
    }

    if (bulkHackathonBtn) {
      bulkHackathonBtn.addEventListener('click', async () => {
        setButtonLoading(bulkHackathonBtn, true, 'Generating 10 PDFs...');
        try {
          const res = await window.ApiClient.bulkGenerateCertificates('hackathon');
          showToast(res.message || 'Hackathon Participation sample certificates generated.', 'success');
          await refreshData();
        } catch (err) {
          renderApiAlert(alertBox, err.message);
        } finally {
          setButtonLoading(bulkHackathonBtn, false);
        }
      });
    }

    if (bulkRegisterBtn) {
      bulkRegisterBtn.addEventListener('click', async () => {
        clearApiAlert(alertBox);
        if (bulkProgressEl) bulkProgressEl.classList.remove('hidden');
        setButtonLoading(bulkRegisterBtn, true, 'Registering...');
        try {
          const res = await window.ApiClient.bulkRegisterCertificates('all');
          showToast(res.message || 'Bulk registration completed.', 'info');
          renderApiAlert(alertBox, res.message, res.failed > 0 ? 'warning' : 'success');
          await refreshData();
        } catch (err) {
          renderApiAlert(alertBox, err.message);
        } finally {
          if (bulkProgressEl) bulkProgressEl.classList.add('hidden');
          setButtonLoading(bulkRegisterBtn, false);
        }
      });
    }

    if (testBlockchainBtn) {
      testBlockchainBtn.addEventListener('click', async () => {
        clearApiAlert(alertBox);
        if (testResultEl) testResultEl.classList.add('hidden');
        setButtonLoading(testBlockchainBtn, true, 'Testing Blockchain...');
        try {
          const res = await window.ApiClient.testBlockchainRegistration();
          const r = res.result || {};
          if (testResultEl) {
            testResultEl.innerHTML = `
              <div class="alert alert-success" style="margin-bottom:0;">
                <i class="fa-solid fa-circle-check"></i>
                <div>
                  <strong>Test Certificate Registered &amp; Verified On-Chain</strong><br />
                  Certificate ID: <span class="mono">${escapeHtml(r.certificateId)}</span> &middot;
                  Tx Hash: <span class="mono">${escapeHtml(r.transactionHash)}</span> &middot;
                  Verified: <strong>${r.verifiedOnChain ? 'YES' : 'NO'}</strong>
                </div>
              </div>
            `;
            testResultEl.classList.remove('hidden');
          }
        } catch (err) {
          renderApiAlert(alertBox, err.message, 'warning');
        } finally {
          setButtonLoading(testBlockchainBtn, false);
        }
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        const q = searchInput.value.trim().toLowerCase();
        renderAllRecords(
          records.filter(
            (c) =>
              String(c.certificateId || '').toLowerCase().includes(q) ||
              String(c.studentName || '').toLowerCase().includes(q) ||
              String(c.blockchainTxRef || c.txHash || '').toLowerCase().includes(q)
          )
        );
      });
    }
  }

  function initRevokeCertificate() {
    const form = document.getElementById('revoke-cert-form');
    const alertBox = document.getElementById('page-alert');
    const statusBox = document.getElementById('revocation-status-box');
    const submitBtn = document.getElementById('revoke-cert-submit');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearApiAlert(alertBox);

      const rules = [
        { name: 'certificateId', required: true, label: 'Certificate ID' },
        { name: 'reason', required: true, minLength: 5, label: 'Revocation Reason' }
      ];

      if (!validateRequiredFields(form, rules)) return;

      const payload = {
        certificateId: form.certificateId.value.trim(),
        reason: form.reason.value.trim()
      };

      setButtonLoading(submitBtn, true, 'Revoking...');
      try {
        const res = await window.ApiClient.revokeCertificate(payload);
        showToast('Certificate revoked successfully.', 'success');
        if (statusBox) {
          statusBox.innerHTML = `
            <div class="alert alert-danger" style="margin-bottom:0;">
              <i class="fa-solid fa-ban"></i>
              <div>
                <strong>Revocation Confirmed</strong><br />
                Certificate ID <span class="mono">${escapeHtml(payload.certificateId)}</span> is now marked as <strong>REVOKED</strong>.
                ${res.blockchainTxRef ? `<br />Tx Reference: <span class="mono">${escapeHtml(res.blockchainTxRef)}</span>` : ''}
              </div>
            </div>
          `;
          statusBox.classList.remove('hidden');
        }
        form.reset();
      } catch (err) {
        renderApiAlert(alertBox, err.message);
      } finally {
        setButtonLoading(submitBtn, false);
      }
    });
  }

  async function initVerificationHistory() {
    const tbody = document.getElementById('history-table-body');
    const alertBox = document.getElementById('page-alert');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="4"><div class="loading-state"><span class="spinner"></span> Loading verification history...</div></td></tr>';
    try {
      const res = await window.ApiClient.getAdminVerificationHistory();
      const logs = Array.isArray(res) ? res : res.history || [];
      if (!logs.length) {
        tbody.innerHTML = '<tr><td colspan="4" class="empty-state"><i class="fa-solid fa-clock-rotate-left"></i><p>No verification requests recorded yet.</p></td></tr>';
        return;
      }
      tbody.innerHTML = logs
        .map(
          (log) => `
          <tr>
            <td class="mono">${escapeHtml(log.certificateId || 'Uploaded PDF')}</td>
            <td>${escapeHtml(formatDateTime(log.verifiedAt || log.date))}</td>
            <td><strong>${escapeHtml(log.result || log.status)}</strong></td>
            <td>${escapeHtml(log.verifier || log.verifierEmail || 'Restricted')}</td>
          </tr>
        `
        )
        .join('');
    } catch (err) {
      tbody.innerHTML = '<tr><td colspan="4" class="empty-state">Unable to load verification history.</td></tr>';
      renderApiAlert(alertBox, err.message, 'warning');
    }
  }

  async function initBlockchainHistory() {
    const tbody = document.getElementById('blockchain-history-body');
    const alertBox = document.getElementById('page-alert');
    const diagBox = document.getElementById('blockchain-diagnostics-box');
    if (!tbody) return;

    if (diagBox) {
      try {
        const d = await window.ApiClient.getBlockchainStatus();
        diagBox.innerHTML = `
          <div class="alert ${d.connected && d.contractDeployed && d.isAuthorizedIssuer ? 'alert-success' : 'alert-warning'}" style="margin-bottom:0;">
            <i class="fa-solid ${d.connected ? 'fa-link' : 'fa-plug-circle-xmark'}"></i>
            <div>
              <strong>RPC:</strong> ${escapeHtml(d.rpcUrl)} (${d.connected ? `Connected, Chain ID ${d.chainId}, Block #${d.blockNumber}` : 'Disconnected'})<br />
              <strong>Contract:</strong> ${d.contractAddress ? `<span class="mono">${escapeHtml(d.contractAddress)}</span> (${d.contractDeployed ? 'Deployed' : 'Not Deployed'})` : 'CONTRACT_ADDRESS not set in backend/.env'}<br />
              <strong>Issuer Wallet:</strong> ${d.issuerWallet ? `<span class="mono">${escapeHtml(d.issuerWallet)}</span> (${escapeHtml(d.walletBalanceEth)} ETH, Authorized: ${d.isAuthorizedIssuer ? 'Yes' : 'No'})` : 'ISSUER_PRIVATE_KEY not set in backend/.env'}
            </div>
          </div>
        `;
      } catch (err) {
        diagBox.innerHTML = `
          <div class="alert alert-danger" style="margin-bottom:0;">
            <i class="fa-solid fa-plug-circle-xmark"></i>
            <div><strong>Blockchain Node Unreachable:</strong> ${escapeHtml(err.message)}</div>
          </div>
        `;
      }
    }

    tbody.innerHTML = '<tr><td colspan="8"><div class="loading-state"><span class="spinner"></span> Loading blockchain registration history...</div></td></tr>';
    try {
      const res = await window.ApiClient.getBlockchainHistory();
      const logs = res.history || [];
      if (!logs.length) {
        tbody.innerHTML = '<tr><td colspan="8" class="empty-state"><i class="fa-solid fa-cubes"></i><p>No blockchain registration attempts recorded yet.</p></td></tr>';
        return;
      }
      tbody.innerHTML = logs
        .map(
          (c) => `
          <tr>
            <td class="mono"><strong>${escapeHtml(c.certificateId)}</strong></td>
            <td>${escapeHtml(c.studentName)}</td>
            <td class="mono">${escapeHtml(c.studentId)}</td>
            <td>${escapeHtml(c.certificateType || 'Academic')}</td>
            <td>${escapeHtml(formatDate(c.issueDate || '2026-12-17'))}</td>
            <td class="mono" style="font-size:0.75rem;">${escapeHtml(c.sha256Hash ? c.sha256Hash.slice(0, 16) + '...' : 'N/A')}</td>
            <td style="font-size:0.78rem;">${c.blockchainTxRef ? window.CertificateUI.renderTxLink(c.blockchainTxRef) : `<span style="color:var(--danger-700);">${escapeHtml(c.registrationError || 'N/A')}</span>`}</td>
            <td>${window.CertificateUI.renderRegistrationBadge(c.registrationStatus || c.status)}</td>
          </tr>
        `
        )
        .join('');
    } catch (err) {
      tbody.innerHTML = '<tr><td colspan="8" class="empty-state">Unable to load blockchain registration history.</td></tr>';
      renderApiAlert(alertBox, err.message, 'warning');
    }
  }

  return {
    initOverview,
    initAddStudent,
    initViewStudents,
    initGenerateCertificate,
    initCertificateRecords,
    initBlockchainHistory,
    initRevokeCertificate,
    initVerificationHistory
  };
})();
