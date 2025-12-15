const pool = require('../config/db');

module.exports = {
  async create({ name, type, keywords, user_id = null }) {
    const [result] = await pool.execute(
      'INSERT INTO categories (name, type, keywords, user_id) VALUES (?, ?, ?, ?)',
      [name, type || 'expense', keywords || null, user_id]
    );
    const [rows] = await pool.execute('SELECT * FROM categories WHERE id = ?', [result.insertId]);
    return rows[0];
  },

  async findById(id) {
    const [rows] = await pool.execute('SELECT * FROM categories WHERE id = ?', [id]);
    return rows[0];
  },

  async findAllForUser(user_id) {
    // return global (user_id IS NULL) and user-specific categories
    const [rows] = await pool.execute('SELECT * FROM categories WHERE user_id IS NULL OR user_id = ? ORDER BY name', [user_id]);
    return rows;
  },

  async findMatchingByText(user_id, text) {
    if (!text) return null;
    // Naive implementation: Fetch all and match in memory for better keyword support
    const all = await this.findAllForUser(user_id);
    const desc = text.toLowerCase();
    
    // Sort logic to prefer keyword match over generic name match if possible, 
    // or just check keywords first.
    
    for (const cat of all) {
        if (!cat.keywords) continue;
        const keys = cat.keywords.split(',').map(k => k.trim().toLowerCase());
        if (keys.some(k => k && desc.includes(k))) {
             return cat;
        }
    }
    
    // Fallback: name match
    return all.find(c => desc.includes(c.name.toLowerCase()));
  },

  async update(id, { name, type, keywords }) {
    await pool.execute('UPDATE categories SET name = ?, type = ?, keywords = ? WHERE id = ?', [name, type || 'expense', keywords || null, id]);
    return this.findById(id);
  },

  async remove(id) {
    await pool.execute('DELETE FROM categories WHERE id = ?', [id]);
  },
};
