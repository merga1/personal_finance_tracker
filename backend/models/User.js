const pool = require('../config/db');

module.exports = {
  async create({ username, email, password_hash }) {
    const [result] = await pool.execute(
      'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
      [username, email || null, password_hash]
    );
    return this.findById(result.insertId);
  },

  async setLastActive(userId) {
    await pool.execute('UPDATE users SET last_active = NOW() WHERE id = ?', [userId]);
  },

  async findByUsername(username) {
    const [rows] = await pool.execute('SELECT * FROM users WHERE username = ?', [username]);
    return rows[0];
  },

  async findByEmail(email) {
    const [rows] = await pool.execute('SELECT * FROM users WHERE email = ?', [email]);
    return rows[0];
  },

  async findById(id) {
    const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [id]);
    return rows[0];
  },

  async setResetToken(userId, tokenHash, expires) {
    await pool.execute('UPDATE users SET reset_token_hash = ?, reset_token_expires = ? WHERE id = ?', [
      tokenHash,
      expires,
      userId,
    ]);
  },

  async findByResetToken(tokenHash) {
    const [rows] = await pool.execute(
      'SELECT * FROM users WHERE reset_token_hash = ? AND reset_token_expires > NOW()',
      [tokenHash]
    );
    return rows[0];
  },

  async updatePassword(userId, passwordHash) {
    await pool.execute(
      'UPDATE users SET password_hash = ?, reset_token_hash = NULL, reset_token_expires = NULL WHERE id = ?',
      [passwordHash, userId]
    );
    return this.findById(userId);
  },
};
