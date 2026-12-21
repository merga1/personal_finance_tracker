const pool = require('../config/db');

module.exports = {
  async create({ user_id, type, title, body }) {
    const [result] = await pool.execute(
      'INSERT INTO notifications (user_id, type, title, body) VALUES (?, ?, ?, ?)',
      [user_id, type, title, body]
    );
    const [rows] = await pool.execute('SELECT * FROM notifications WHERE id = ? LIMIT 1', [result.insertId]);
    return rows[0];
  },

  async markSent(id) {
    await pool.execute('UPDATE notifications SET sent = 1, delivered_at = NOW() WHERE id = ?', [id]);
  },

  async listForUser(user_id, limit = 50) {
    const safeLimit = Math.max(1, Math.min(parseInt(limit, 10) || 50, 200));
    const [rows] = await pool.execute(
      `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ${safeLimit}`,
      [user_id]
    );
    return rows;
  },
};
