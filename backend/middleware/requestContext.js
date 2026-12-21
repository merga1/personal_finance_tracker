const crypto = require('crypto');
const config = require('../config/appConfig');

// Attaches correlation ID and instance identifier for tracing across load-balanced workers
module.exports = function requestContext(req, res, next) {
  const incomingId = req.headers['x-request-id'];
  const requestId =
    typeof incomingId === 'string' && incomingId.trim()
      ? incomingId.trim()
      : crypto.randomUUID
        ? crypto.randomUUID()
        : crypto.randomBytes(12).toString('hex');

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  res.setHeader('X-Instance-Id', config.instanceId);

  next();
};
