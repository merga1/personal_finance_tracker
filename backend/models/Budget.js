const pool = require('../config/db');

module.exports = {
  async create({ user_id, category_id, amount, period, start_date, end_date = null, recurring = true, threshold_percent = 90 }) {
    const [result] = await pool.execute(
      'INSERT INTO budgets (user_id, category_id, amount, period, start_date, end_date, recurring, threshold_percent) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [user_id, category_id, amount, period, start_date, end_date, recurring ? 1 : 0, threshold_percent]
    );
    const [rows] = await pool.execute('SELECT * FROM budgets WHERE id = ?', [result.insertId]);
    return rows[0];
  },

  async findById(id) {
    const [rows] = await pool.execute('SELECT * FROM budgets WHERE id = ?', [id]);
    return rows[0];
  },

  async update(id, { category_id, amount, period, start_date, end_date = null, recurring = true, threshold_percent = 90 }) {
    await pool.execute(
      'UPDATE budgets SET category_id = ?, amount = ?, period = ?, start_date = ?, end_date = ?, recurring = ?, threshold_percent = ? WHERE id = ?',
      [category_id, amount, period, start_date, end_date, recurring ? 1 : 0, threshold_percent, id]
    );
    return this.findById(id);
  },

  async remove(id) {
    await pool.execute('DELETE FROM budgets WHERE id = ?', [id]);
  },

  async listForUser(user_id) {
    const [rows] = await pool.execute(`
      SELECT b.*, c.name as category_name 
      FROM budgets b
      LEFT JOIN categories c ON b.category_id = c.id
      WHERE b.user_id = ? 
      ORDER BY b.created_at DESC
    `, [user_id]);
    return rows;
  },

  async getActiveBudgets(user_id, asOfDate = new Date()) {
    // Return budgets that cover the provided date (start <= asOfDate <= end or end IS NULL)
    const d = asOfDate.toISOString().slice(0, 10);
    const [rows] = await pool.execute(
      'SELECT * FROM budgets WHERE user_id = ? AND start_date <= ? AND (end_date IS NULL OR end_date >= ?)',
      [user_id, d, d]
    );
    return rows;
  },
};
