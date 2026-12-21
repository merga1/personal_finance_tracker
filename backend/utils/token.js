const jwt = require('jsonwebtoken');
const config = require('../config/appConfig');

function signToken(user, opts = {}) {
  const expiresIn = opts.expiresIn || config.auth.accessTokenExpiry;
  return jwt.sign({ id: user.id, username: user.username }, config.auth.jwtSecret, {
    expiresIn,
  });
}

function verifyToken(token) {
  return jwt.verify(token, config.auth.jwtSecret);
}

module.exports = { signToken, verifyToken };
