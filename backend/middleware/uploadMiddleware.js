const multer = require('multer');
const path = require('path');
const { ApiError } = require('../utils/responseHandler');

const storage = multer.memoryStorage();

function pdfFileFilter(req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const isPdfMime = file.mimetype === 'application/pdf';
  if (ext !== '.pdf' || !isPdfMime) {
    return cb(new ApiError(400, 'Only valid PDF (.pdf) files are allowed.'));
  }
  return cb(null, true);
}

const uploadPdf = multer({
  storage,
  fileFilter: pdfFileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10 MB
  }
});

module.exports = { uploadPdf };
