const pool = require('../config/db');

module.exports = {
  async create({ user_id, title, body, remind_at, repeat = 'none' }) {
    const [result] = await pool.execute(
      'INSERT INTO reminders (user_id, title, body, remind_at, repeat_interval) VALUES (?, ?, ?, ?, ?)',
      [user_id, title, body, remind_at, repeat]
    );
    const [rows] = await pool.execute('SELECT * FROM reminders WHERE id = ?', [result.insertId]);
    return rows[0];
  },

  async findDue(now = new Date()) {
    const ts = now.toISOString().slice(0,19).replace('T',' ');
    const [rows] = await pool.execute('SELECT * FROM reminders WHERE active = 1 AND remind_at <= ?', [ts]);
    return rows;
  },

  async listForUser(user_id) {
    const [rows] = await pool.execute('SELECT * FROM reminders WHERE user_id = ? ORDER BY remind_at DESC', [user_id]);
    return rows;
  },

  async update(id, fields) {
    const sets = [];
    const params = [];
    for (const k of Object.keys(fields)) {
      sets.push(`${k} = ?`);
      params.push(fields[k]);
    }
    params.push(id);
    await pool.execute(`UPDATE reminders SET ${sets.join(', ')} WHERE id = ?`, params);
    const [rows] = await pool.execute('SELECT * FROM reminders WHERE id = ?', [id]);
    return rows[0];
  },
};
