const Category = require('../models/Category');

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
    const { name, keywords } = req.body;
    if (!name) return res.status(400).json({ message: 'name required' });
    const category = await Category.create({ name, keywords, user_id: req.user.id });
    res.json({ category });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const { id } = req.params;
    const { name, keywords } = req.body;
    const updated = await Category.update(id, { name, keywords });
    res.json({ category: updated });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const { id } = req.params;
    await Category.remove(id);
    res.json({ message: 'deleted' });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, create, update, remove };
