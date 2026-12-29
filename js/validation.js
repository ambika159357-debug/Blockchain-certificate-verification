/**
 * Validation & Safe DOM Rendering Utilities
 */
window.Validation = (function () {
  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
  }

  function isNonEmpty(value) {
    return String(value || '').trim().length > 0;
  }

  function setFieldError(inputEl, message) {
    if (!inputEl) return;
    inputEl.classList.add('is-invalid');
    const group = inputEl.closest('.form-group');
    const errorEl = group ? group.querySelector('.field-error') : null;
    if (errorEl) {
      errorEl.textContent = message;
    }
  }

  function clearFieldError(inputEl) {
    if (!inputEl) return;
    inputEl.classList.remove('is-invalid');
    const group = inputEl.closest('.form-group');
    const errorEl = group ? group.querySelector('.field-error') : null;
    if (errorEl) {
      errorEl.textContent = '';
    }
  }

  function clearFormErrors(formEl) {
    if (!formEl) return;
    formEl.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
    formEl.querySelectorAll('.field-error').forEach((el) => {
      el.textContent = '';
    });
  }

  function validateRequiredFields(formEl, fieldRules) {
    clearFormErrors(formEl);
    let isValid = true;

    fieldRules.forEach((rule) => {
      const input = formEl.querySelector(`[name="${rule.name}"]`);
      if (!input) return;
      const val = input.value.trim();

      if (rule.required && !isNonEmpty(val)) {
        setFieldError(input, rule.message || `${rule.label || rule.name} is required.`);
        isValid = false;
        return;
      }

      if (rule.email && isNonEmpty(val) && !isValidEmail(val)) {
        setFieldError(input, 'Please enter a valid email address.');
        isValid = false;
        return;
      }

      if (rule.minLength && isNonEmpty(val) && val.length < rule.minLength) {
        setFieldError(input, `${rule.label || rule.name} must be at least ${rule.minLength} characters.`);
        isValid = false;
      }
    });

    return isValid;
  }

  function validatePdfFile(file) {
    if (!file) {
      return { valid: false, message: 'Please select a PDF certificate file to verify.' };
    }
    const isPdfMime = file.type === 'application/pdf';
    const isPdfExt = /\.pdf$/i.test(file.name);
    if (!isPdfMime && !isPdfExt) {
      return { valid: false, message: 'Only PDF files (.pdf) are supported for certificate verification.' };
    }
    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      return { valid: false, message: 'File size exceeds the 10 MB limit.' };
    }
    return { valid: true };
  }

  function formatDate(value) {
    if (!value) return 'Pending Confirmation';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    const dd = String(date.getUTCDate()).padStart(2, '0');
    const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
    const yyyy = date.getUTCFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }

  function formatDateTime(value) {
    if (!value) return 'N/A';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  return {
    escapeHtml,
    isValidEmail,
    isNonEmpty,
    setFieldError,
    clearFieldError,
    clearFormErrors,
    validateRequiredFields,
    validatePdfFile,
    formatDate,
    formatDateTime
  };
})();
