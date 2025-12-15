const bcrypt = require('bcrypt');
const crypto = require('crypto');
const User = require('../models/User');
const tokenUtils = require('../utils/token');
const RefreshToken = require('../models/RefreshToken');
const { signToken } = tokenUtils;

const SALT_ROUNDS = 10;

async function register(req, res, next) {
  try {
    const { username, password, email } = req.body;
    if (!username || !password) return res.status(400).json({ message: 'username and password required' });

    const existing = await User.findByUsername(username);
    if (existing) return res.status(409).json({ message: 'username already taken' });

    if (email) {
      const byEmail = await User.findByEmail(email);
      if (byEmail) return res.status(409).json({ message: 'email already in use' });
    }

    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await User.create({ username, email, password_hash });

    // create refresh token
    const refreshToken = crypto.randomBytes(48).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const expires = new Date(Date.now() + (parseInt(process.env.REFRESH_TOKEN_DAYS || '7', 10) * 24 * 60 * 60 * 1000));
    await RefreshToken.create({ user_id: user.id, token_hash: tokenHash, expires_at: expires });

    const accessToken = signToken(user);
    res.json({ user: { id: user.id, username: user.username, email: user.email }, accessToken, refreshToken });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ message: 'username and password required' });

    const user = await User.findByUsername(username);
    if (!user) return res.status(401).json({ message: 'invalid credentials' });

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ message: 'invalid credentials' });

    // create refresh token and return both tokens
    const refreshToken = crypto.randomBytes(48).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const expires = new Date(Date.now() + (parseInt(process.env.REFRESH_TOKEN_DAYS || '7', 10) * 24 * 60 * 60 * 1000));
    await RefreshToken.create({ user_id: user.id, token_hash: tokenHash, expires_at: expires });

    const accessToken = signToken(user);
    res.json({ user: { id: user.id, username: user.username, email: user.email }, accessToken, refreshToken });
  } catch (err) {
    next(err);
  }
}

// exchange refresh token for new access token
async function refresh(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ message: 'refreshToken required' });
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const rt = await RefreshToken.findByHash(tokenHash);
    if (!rt || rt.revoked) return res.status(401).json({ message: 'invalid refresh token' });
    if (new Date(rt.expires_at) < new Date()) return res.status(401).json({ message: 'refresh token expired' });

    // load user
    const user = await User.findById(rt.user_id);
    if (!user) return res.status(401).json({ message: 'invalid token' });

    const accessToken = signToken(user);
    res.json({ accessToken });
  } catch (err) { next(err); }
}

// revoke a refresh token (logout single session)
async function logout(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ message: 'refreshToken required' });
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const rt = await RefreshToken.findByHash(tokenHash);
    if (rt) await RefreshToken.revoke(rt.id);
    res.json({ message: 'logged out' });
  } catch (err) { next(err); }
}

// revoke all refresh tokens for the user (logout all devices)
async function logoutAll(req, res, next) {
  try {
    // req must be authenticated (we rely on authMiddleware)
    await RefreshToken.revokeAllForUser(req.user.id);
    res.json({ message: 'all sessions revoked' });
  } catch (err) { next(err); }
}

async function requestPasswordReset(req, res, next) {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'email required' });

    const user = await User.findByEmail(email);
    if (!user) return res.status(404).json({ message: 'no user with that email' });

    const resetToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await User.setResetToken(user.id, tokenHash, expires);

    // NOTE: In production you should email `resetToken` to the user.
    // For local/dev purposes we return it in the response so it can be used in API calls.
    res.json({ message: 'password reset token generated', resetToken });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) return res.status(400).json({ message: 'token and newPassword required' });

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findByResetToken(tokenHash);
    if (!user) return res.status(400).json({ message: 'invalid or expired token' });

    const password_hash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await User.updatePassword(user.id, password_hash);

    res.json({ message: 'password updated' });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, refresh, logout, logoutAll, requestPasswordReset, resetPassword };
