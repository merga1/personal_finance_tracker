const bcrypt = require('bcrypt');
const crypto = require('crypto');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const tokenUtils = require('../utils/token');
const config = require('../config/appConfig');
const { isValidEmail } = require('../utils/validator');

function hashToken(raw) {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function sanitizeUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    created_at: user.created_at,
  };
}

async function issueSessionTokens(user) {
  const refreshToken = crypto.randomBytes(48).toString('hex');
  const tokenHash = hashToken(refreshToken);
  const expires = new Date(Date.now() + config.auth.refreshTokenDays * 24 * 60 * 60 * 1000);
  await RefreshToken.create({ user_id: user.id, token_hash: tokenHash, expires_at: expires });
  const accessToken = tokenUtils.signToken(user);
  return { accessToken, refreshToken };
}

async function register(req, res, next) {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    const email = req.body.email ? String(req.body.email).trim() : null;

    if (!username || !password) {
      return res.status(400).json({ ok: false, message: 'username and password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ ok: false, message: 'password must be at least 6 characters' });
    }
    if (email && !isValidEmail(email)) {
      return res.status(400).json({ ok: false, message: 'invalid email format' });
    }

    const existing = await User.findByUsername(username);
    if (existing) {
      return res.status(409).json({ ok: false, message: 'username already taken' });
    }

    if (email) {
      const byEmail = await User.findByEmail(email);
      if (byEmail) {
        return res.status(409).json({ ok: false, message: 'email already in use' });
      }
    }

    const password_hash = await bcrypt.hash(password, config.auth.bcryptRounds);
    const user = await User.create({ username, email, password_hash });
    const { accessToken, refreshToken } = await issueSessionTokens(user);

    res.status(201).json({ user: sanitizeUser(user), accessToken, refreshToken });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    if (!username || !password) {
      return res.status(400).json({ ok: false, message: 'username and password are required' });
    }

    const user = await User.findByUsername(username);
    if (!user) {
      return res.status(401).json({ ok: false, message: 'invalid credentials' });
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ ok: false, message: 'invalid credentials' });
    }

    const { accessToken, refreshToken } = await issueSessionTokens(user);
    res.json({ user: sanitizeUser(user), accessToken, refreshToken });
  } catch (err) {
    next(err);
  }
}

async function me(req, res) {
  res.json({ user: sanitizeUser(req.user) });
}

async function refresh(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ ok: false, message: 'refreshToken is required' });
    }
    const tokenHash = hashToken(refreshToken);
    const rt = await RefreshToken.findByHash(tokenHash);
    if (!rt || rt.revoked) {
      return res.status(401).json({ ok: false, message: 'invalid refresh token' });
    }
    if (new Date(rt.expires_at) < new Date()) {
      return res.status(401).json({ ok: false, message: 'refresh token expired' });
    }

    const user = await User.findById(rt.user_id);
    if (!user) {
      return res.status(401).json({ ok: false, message: 'invalid token' });
    }

    const accessToken = tokenUtils.signToken(user);
    res.json({ accessToken });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ ok: false, message: 'refreshToken is required' });
    }
    const rt = await RefreshToken.findByHash(hashToken(refreshToken));
    if (rt) await RefreshToken.revoke(rt.id);
    res.json({ message: 'logged out' });
  } catch (err) {
    next(err);
  }
}

async function logoutAll(req, res, next) {
  try {
    await RefreshToken.revokeAllForUser(req.user.id);
    res.json({ message: 'all sessions revoked' });
  } catch (err) {
    next(err);
  }
}

async function requestPasswordReset(req, res, next) {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ ok: false, message: 'email is required' });
    }

    const user = await User.findByEmail(email);
    if (!user) {
      return res.status(404).json({ ok: false, message: 'no user with that email' });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(resetToken);
    const expires = new Date(Date.now() + 60 * 60 * 1000);

    await User.setResetToken(user.id, tokenHash, expires);

    const response = { message: 'password reset token generated' };
    if (!config.isProd) {
      response.resetToken = resetToken;
    }
    res.json(response);
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) {
      return res.status(400).json({ ok: false, message: 'token and newPassword are required' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ ok: false, message: 'newPassword must be at least 6 characters' });
    }

    const user = await User.findByResetToken(hashToken(token));
    if (!user) {
      return res.status(400).json({ ok: false, message: 'invalid or expired token' });
    }

    const password_hash = await bcrypt.hash(newPassword, config.auth.bcryptRounds);
    await User.updatePassword(user.id, password_hash);
    await RefreshToken.revokeAllForUser(user.id);

    res.json({ message: 'password updated' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  me,
  refresh,
  logout,
  logoutAll,
  requestPasswordReset,
  resetPassword,
};
