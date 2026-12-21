const pool = require('../config/db');
const { toSqlDate } = require('../utils/helpers');

module.exports = {
  async create({ user_id, name, target_amount, current_amount = 0, target_date = null, notes = null }) {
    const [result] = await pool.execute(
      `INSERT INTO savings_goals (user_id, name, target_amount, current_amount, target_date, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        user_id,
        name,
        target_amount,
        current_amount,
        target_date ? toSqlDate(target_date) : null,
        notes,
      ]
    );
    return this.findById(result.insertId);
  },

  async findById(id) {
    const [rows] = await pool.execute('SELECT * FROM savings_goals WHERE id = ? LIMIT 1', [id]);
    return rows[0];
  },

  async listForUser(user_id) {
    const [rows] = await pool.execute(
      'SELECT * FROM savings_goals WHERE user_id = ? ORDER BY created_at DESC',
      [user_id]
    );
    return rows;
  },

  async update(id, fields = {}) {
    const existing = await this.findById(id);
    if (!existing) return null;

    const merged = {
      name: fields.name !== undefined ? fields.name : existing.name,
      target_amount:
        fields.target_amount !== undefined ? fields.target_amount : existing.target_amount,
      current_amount:
        fields.current_amount !== undefined ? fields.current_amount : existing.current_amount,
      target_date:
        fields.target_date !== undefined
          ? fields.target_date
            ? toSqlDate(fields.target_date)
            : null
          : existing.target_date
            ? toSqlDate(existing.target_date)
            : null,
      notes: fields.notes !== undefined ? fields.notes : existing.notes,
    };

    await pool.execute(
      `UPDATE savings_goals
       SET name = ?, target_amount = ?, current_amount = ?, target_date = ?, notes = ?
       WHERE id = ?`,
      [
        merged.name,
        merged.target_amount,
        merged.current_amount,
        merged.target_date,
        merged.notes,
        id,
      ]
    );
    return this.findById(id);
  },

  async contribute(id, amount) {
    await pool.execute(
      'UPDATE savings_goals SET current_amount = current_amount + ? WHERE id = ?',
      [amount, id]
    );
    return this.findById(id);
  },

  async remove(id) {
    await pool.execute('DELETE FROM savings_goals WHERE id = ?', [id]);
  },
};
