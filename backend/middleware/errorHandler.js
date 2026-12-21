const config = require('../config/appConfig');

function notFoundHandler(req, res) {
  res.status(404).json({
    ok: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let status = err.status || 500;
  let message = err.message || 'Internal server error';

  // Normalize JWT errors
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401;
    message = err.name === 'TokenExpiredError' ? 'Access token expired' : 'Invalid access token';
  }
  // Normalize common MySQL errors
  else if (err.code === 'ER_DUP_ENTRY') {
    status = 409;
    message = 'A record with that unique value already exists';
  } else if (err.code === 'ER_BAD_FIELD_ERROR' || err.code === 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD') {
    status = 400;
    message = config.isProd ? 'Invalid database input' : err.message;
  } else if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    status = 400;
    message = 'Referenced record does not exist';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Invalid JSON request body';
  }

  if (status >= 500) {
    console.error(`[${req.requestId || '-'}]`, err);
  }

  const payload = {
    ok: false,
    message: status >= 500 && config.isProd ? 'Internal server error' : message,
    ...(err.details ? { details: err.details } : {}),
    ...(req.requestId ? { requestId: req.requestId } : {}),
  };

  return res.status(status).json(payload);
}

module.exports = errorHandler;
module.exports.notFoundHandler = notFoundHandler;
