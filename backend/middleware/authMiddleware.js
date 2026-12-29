const jwt = require('jsonwebtoken');
const { ApiError } = require('../utils/responseHandler');

// In-memory token revocation list for logout invalidation
const revokedTokens = new Set();

function revokeToken(token) {
  if (token) {
    revokedTokens.add(token);
  }
}

function isTokenRevoked(token) {
  return revokedTokens.has(token);
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Authentication token is missing or invalid.'));
  }

  const token = authHeader.slice(7).trim();
  if (!token || isTokenRevoked(token)) {
    return next(new ApiError(401, 'Authentication token has been invalidated.'));
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return next(new ApiError(500, 'JWT_SECRET is not configured on the server.'));
  }

  try {
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    req.token = token;
    return next();
  } catch (err) {
    return next(new ApiError(401, 'Invalid or expired authentication token.'));
  }
}

module.exports = {
  authMiddleware,
  revokeToken,
  isTokenRevoked
};
