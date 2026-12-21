const Category = require('../models/Category');
const { validateCategory } = require('../utils/validator');

async function list(req, res, next) {
  try {
    const categories = await Category.findAllForUser(req.user.id);
    res.json({ categories });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const errors = validateCategory(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ ok: false, message: errors.join('; '), details: errors });
    }

    const { name, type, keywords } = req.body;
    const category = await Category.create({
      name: name.trim(),
      type: type || 'expense',
      keywords: keywords || null,
      user_id: req.user.id,
    });
    res.status(201).json({ category });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const { id } = req.params;
    const existing = await Category.findById(id);
    if (!existing) return res.status(404).json({ ok: false, message: 'category not found' });
    if (existing.user_id === null) {
      return res.status(403).json({ ok: false, message: 'cannot modify built-in global category' });
    }
    if (existing.user_id !== req.user.id) {
      return res.status(403).json({ ok: false, message: 'forbidden' });
    }

    const errors = validateCategory({
      name: req.body.name !== undefined ? req.body.name : existing.name,
      type: req.body.type !== undefined ? req.body.type : existing.type,
    });
    if (errors.length > 0) {
      return res.status(400).json({ ok: false, message: errors.join('; '), details: errors });
    }

    const updated = await Category.update(id, {
      name: req.body.name !== undefined ? req.body.name.trim() : existing.name,
      type: req.body.type !== undefined ? req.body.type : existing.type,
      keywords: req.body.keywords !== undefined ? req.body.keywords || null : existing.keywords,
    });
    res.json({ category: updated });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const { id } = req.params;
    const existing = await Category.findById(id);
    if (!existing) return res.status(404).json({ ok: false, message: 'category not found' });
    if (existing.user_id === null) {
      return res.status(403).json({ ok: false, message: 'cannot delete built-in global category' });
    }
    if (existing.user_id !== req.user.id) {
      return res.status(403).json({ ok: false, message: 'forbidden' });
    }

    await Category.remove(id);
    res.json({ message: 'deleted' });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, create, update, remove };
