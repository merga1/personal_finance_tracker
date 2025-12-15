const pool = require('../config/db');

module.exports = {
  async create({ user_id, token_hash, expires_at }) {
    const [result] = await pool.execute(
      'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
      [user_id, token_hash, expires_at]
    );
    const [rows] = await pool.execute('SELECT * FROM refresh_tokens WHERE id = ?', [result.insertId]);
    return rows[0];
  },

  async findByHash(token_hash) {
    const [rows] = await pool.execute('SELECT * FROM refresh_tokens WHERE token_hash = ? LIMIT 1', [token_hash]);
    return rows[0];
  },

  async revoke(id) {
    await pool.execute('UPDATE refresh_tokens SET revoked = 1 WHERE id = ?', [id]);
  },

  async revokeAllForUser(user_id) {
    await pool.execute('UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?', [user_id]);
  },
};
