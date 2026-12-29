const { sendError } = require('../utils/responseHandler');

function errorMiddleware(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err.name === 'MulterError') {
    return sendError(res, 400, err.message || 'File upload error.');
  }

  if (err.name === 'ValidationError') {
    return sendError(res, 400, err.message);
  }

  if (err.code === 11000) {
    const fields = Object.keys(err.keyValue || {}).join(', ');
    return sendError(res, 409, `Duplicate value for unique field(s): ${fields || 'record'}.`);
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error.';
  return sendError(res, statusCode, message, err.code || null);
}

module.exports = errorMiddleware;
