const pool = require('../config/db');
const { toSqlDate } = require('../utils/helpers');

module.exports = {
  async create({
    user_id,
    category_id,
    amount,
    period,
    start_date,
    end_date = null,
    recurring = true,
    threshold_percent = 90,
  }) {
    const [result] = await pool.execute(
      `INSERT INTO budgets (user_id, category_id, amount, period, start_date, end_date, recurring, threshold_percent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user_id,
        category_id,
        amount,
        period,
        toSqlDate(start_date),
        end_date ? toSqlDate(end_date) : null,
        recurring ? 1 : 0,
        threshold_percent,
      ]
    );
    return this.findById(result.insertId);
  },

  async findById(id) {
    const [rows] = await pool.execute(
      `SELECT b.*, c.name AS category_name
       FROM budgets b
       LEFT JOIN categories c ON b.category_id = c.id
       WHERE b.id = ? LIMIT 1`,
      [id]
    );
    return rows[0];
  },

  async update(id, fields = {}) {
    const existing = await this.findById(id);
    if (!existing) return null;

    const merged = {
      category_id: fields.category_id !== undefined ? fields.category_id : existing.category_id,
      amount: fields.amount !== undefined ? fields.amount : existing.amount,
      period: fields.period !== undefined ? fields.period : existing.period,
      start_date:
        fields.start_date !== undefined ? toSqlDate(fields.start_date) : toSqlDate(existing.start_date),
      end_date:
        fields.end_date !== undefined
          ? fields.end_date
            ? toSqlDate(fields.end_date)
            : null
          : existing.end_date
            ? toSqlDate(existing.end_date)
            : null,
      recurring:
        fields.recurring !== undefined ? (fields.recurring ? 1 : 0) : existing.recurring ? 1 : 0,
      threshold_percent:
        fields.threshold_percent !== undefined
          ? fields.threshold_percent
          : existing.threshold_percent,
    };

    await pool.execute(
      `UPDATE budgets
       SET category_id = ?, amount = ?, period = ?, start_date = ?, end_date = ?, recurring = ?, threshold_percent = ?
       WHERE id = ?`,
      [
        merged.category_id,
        merged.amount,
        merged.period,
        merged.start_date,
        merged.end_date,
        merged.recurring,
        merged.threshold_percent,
        id,
      ]
    );
    return this.findById(id);
  },

  async remove(id) {
    await pool.execute('DELETE FROM budgets WHERE id = ?', [id]);
  },

  async listForUser(user_id) {
    const [rows] = await pool.execute(
      `SELECT b.*, c.name AS category_name
       FROM budgets b
       LEFT JOIN categories c ON b.category_id = c.id
       WHERE b.user_id = ?
       ORDER BY b.created_at DESC`,
      [user_id]
    );
    return rows;
  },

  async getActiveBudgets(user_id, asOfDate = new Date()) {
    const d = toSqlDate(asOfDate);
    const [rows] = await pool.execute(
      `SELECT * FROM budgets
       WHERE user_id = ? AND start_date <= ? AND (end_date IS NULL OR end_date >= ?)`,
      [user_id, d, d]
    );
    return rows;
  },
};
