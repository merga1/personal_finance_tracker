const pool = require('../config/db');
const Category = require('./Category');

module.exports = {
  async create({ user_id, type, amount, date, category_id = null, description = null }) {
    // Auto-categorize if category_id not provided
    let cid = category_id;
    if (!cid && description) {
      const match = await Category.findMatchingByText(user_id, description);
      if (match) cid = match.id;
    }

    const [result] = await pool.execute(
      'INSERT INTO transactions (user_id, type, amount, date, category_id, description) VALUES (?, ?, ?, ?, ?, ?)',
      [user_id, type, amount, date, cid, description]
    );
    return this.findById(result.insertId);
  },

  async findById(id) {
    const [rows] = await pool.execute('SELECT * FROM transactions WHERE id = ?', [id]);
    return rows[0];
  },

  async update(id, { type, amount, date, category_id = null, description = null }) {
    await pool.execute(
      'UPDATE transactions SET type = ?, amount = ?, date = ?, category_id = ?, description = ? WHERE id = ?',
      [type, amount, date, category_id, description, id]
    );
    return this.findById(id);
  },

  async remove(id) {
    await pool.execute('DELETE FROM transactions WHERE id = ?', [id]);
  },

  async listByUser(user_id, { startDate, endDate, categoryId, type } = {}) {
    const params = [user_id];
    let sql = `
      SELECT t.*, c.name as category_name 
      FROM transactions t
      LEFT JOIN categories c ON t.category_id = c.id
      WHERE t.user_id = ?`;
    
    if (startDate) {
      sql += ' AND t.date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      sql += ' AND t.date <= ?';
      params.push(endDate);
    }
    if (categoryId) {
      sql += ' AND t.category_id = ?';
      params.push(categoryId);
    }
    if (type) {
      sql += ' AND t.type = ?';
      params.push(type);
    }
    sql += ' ORDER BY t.date DESC';
    const [rows] = await pool.execute(sql, params);
    return rows;
  },
};
