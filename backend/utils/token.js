const jwt = require('jsonwebtoken');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret';
const ACCESS_TOKEN_EXPIRY = process.env.ACCESS_TOKEN_EXPIRY || '15m';

function signToken(user, opts = {}) {
  // user should include `id` and `username`
  const expiresIn = opts.expiresIn || ACCESS_TOKEN_EXPIRY;
  return jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, {
    expiresIn,
  });
}

function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

module.exports = { signToken, verifyToken };
