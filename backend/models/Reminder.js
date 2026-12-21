const pool = require('../config/db');
const { pickAllowed, toSqlDateTime } = require('../utils/helpers');

const ALLOWED_UPDATE_FIELDS = ['title', 'body', 'remind_at', 'repeat_interval', 'active', 'last_sent'];

module.exports = {
  async create({ user_id, title, body = null, remind_at, repeat = 'none' }) {
    const [result] = await pool.execute(
      `INSERT INTO reminders (user_id, title, body, remind_at, repeat_interval)
       VALUES (?, ?, ?, ?, ?)`,
      [user_id, title, body, toSqlDateTime(remind_at) || remind_at, repeat]
    );
    return this.findById(result.insertId);
  },

  async findById(id) {
    const [rows] = await pool.execute('SELECT * FROM reminders WHERE id = ? LIMIT 1', [id]);
    return rows[0];
  },

  async findDue(now = new Date()) {
    const ts = toSqlDateTime(now);
    const [rows] = await pool.execute(
      'SELECT * FROM reminders WHERE active = 1 AND remind_at <= ?',
      [ts]
    );
    return rows;
  },

  async listForUser(user_id) {
    const [rows] = await pool.execute(
      'SELECT * FROM reminders WHERE user_id = ? ORDER BY remind_at DESC',
      [user_id]
    );
    return rows;
  },

  async update(id, fields = {}) {
    // Support legacy `repeat` alias safely mapped to `repeat_interval`
    const normalized = { ...fields };
    if (normalized.repeat !== undefined && normalized.repeat_interval === undefined) {
      normalized.repeat_interval = normalized.repeat;
    }

    const safe = pickAllowed(normalized, ALLOWED_UPDATE_FIELDS);
    if (safe.remind_at !== undefined) {
      safe.remind_at = toSqlDateTime(safe.remind_at) || safe.remind_at;
    }
    if (safe.last_sent !== undefined && safe.last_sent !== null) {
      safe.last_sent = toSqlDateTime(safe.last_sent) || safe.last_sent;
    }
    if (safe.active !== undefined) {
      safe.active = safe.active ? 1 : 0;
    }

    const keys = Object.keys(safe);
    if (keys.length === 0) {
      return this.findById(id);
    }

    const sets = keys.map((k) => `${k} = ?`);
    const params = keys.map((k) => safe[k]);
    params.push(id);

    await pool.execute(`UPDATE reminders SET ${sets.join(', ')} WHERE id = ?`, params);
    return this.findById(id);
  },

  async remove(id) {
    await pool.execute('DELETE FROM reminders WHERE id = ?', [id]);
  },
};
