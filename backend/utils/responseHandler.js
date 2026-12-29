class ApiError extends Error {
  constructor(statusCode, message, code = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function sendSuccess(res, statusCode, payload) {
  return res.status(statusCode).json(payload);
}

function sendError(res, statusCode, message, code = null) {
  const body = { message };
  if (code) body.code = code;
  return res.status(statusCode).json(body);
}

module.exports = {
  ApiError,
  sendSuccess,
  sendError
};
