const tokenUtils = require('../utils/token');
const User = require('../models/User');
const config = require('../config/appConfig');

module.exports = async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ ok: false, message: 'Authorization token required' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ ok: false, message: 'Authorization token required' });
  }

  let decoded;
  try {
    decoded = tokenUtils.verifyToken(token);
  } catch (err) {
    const msg =
      err.name === 'TokenExpiredError' ? 'Access token expired' : 'Invalid access token';
    return res.status(401).json({ ok: false, message: msg });
  }

  try {
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ ok: false, message: 'Invalid token user' });
    }

    // Strip sensitive columns
    delete user.password_hash;
    delete user.reset_token_hash;
    delete user.reset_token_expires;

    // Optional session inactivity timeout
    const inactivityMinutes = config.auth.sessionInactivityMinutes;
    if (inactivityMinutes > 0 && user.last_active) {
      const diffMinutes = (Date.now() - new Date(user.last_active).getTime()) / (1000 * 60);
      if (diffMinutes > inactivityMinutes) {
        return res.status(401).json({ ok: false, message: 'Session expired due to inactivity' });
      }
    }

    // Best-effort activity update (non-blocking for response latency)
    User.setLastActive(user.id).catch(() => {});

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};
