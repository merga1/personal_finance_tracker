const tokenUtils = require('../utils/token');
const User = require('../models/User');

module.exports = async function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authorization required' });
  }

  const token = auth.split(' ')[1];
  try {
    const decoded = tokenUtils.verifyToken(token);
    const user = await User.findById(decoded.id);
    if (!user) return res.status(401).json({ message: 'Invalid token' });
    // hide sensitive fields
    delete user.password_hash;
    delete user.reset_token_hash;
    delete user.reset_token_expires;

    // session inactivity check (optional)
    const inactivityMinutes = parseInt(process.env.SESSION_INACTIVITY_MINUTES || '0', 10);
    if (inactivityMinutes > 0 && user.last_active) {
      const last = new Date(user.last_active);
      const diff = (Date.now() - last.getTime()) / (1000 * 60);
      if (diff > inactivityMinutes) {
        return res.status(401).json({ message: 'Session expired due to inactivity' });
      }
    }

    // update last_active for session timeout tracking (best-effort)
    try { await User.setLastActive(user.id); } catch (e) { /* ignore */ }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};
