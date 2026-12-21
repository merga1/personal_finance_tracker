const Saving = require('../models/Saving');
const { validateSaving, isPositiveNumber } = require('../utils/validator');

async function list(req, res, next) {
  try {
    const savings = await Saving.listForUser(req.user.id);
    res.json({ savings });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const errors = validateSaving(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ ok: false, message: errors.join('; '), details: errors });
    }

    const { name, target_amount, current_amount, target_date, notes } = req.body;
    const saving = await Saving.create({
      user_id: req.user.id,
      name: name.trim(),
      target_amount,
      current_amount: current_amount || 0,
      target_date: target_date || null,
      notes: notes || null,
    });
    res.status(201).json({ saving });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const { id } = req.params;
    const existing = await Saving.findById(id);
    if (!existing) return res.status(404).json({ ok: false, message: 'savings goal not found' });
    if (existing.user_id !== req.user.id) return res.status(403).json({ ok: false, message: 'forbidden' });

    const errors = validateSaving(req.body, { partial: true });
    if (errors.length > 0) {
      return res.status(400).json({ ok: false, message: errors.join('; '), details: errors });
    }

    const updated = await Saving.update(id, req.body);
    res.json({ saving: updated });
  } catch (err) {
    next(err);
  }
}

async function contribute(req, res, next) {
  try {
    const { id } = req.params;
    const existing = await Saving.findById(id);
    if (!existing) return res.status(404).json({ ok: false, message: 'savings goal not found' });
    if (existing.user_id !== req.user.id) return res.status(403).json({ ok: false, message: 'forbidden' });

    if (!isPositiveNumber(req.body.amount)) {
      return res.status(400).json({ ok: false, message: 'amount must be a positive number' });
    }

    const updated = await Saving.contribute(id, Number(req.body.amount));
    res.json({ saving: updated });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const { id } = req.params;
    const existing = await Saving.findById(id);
    if (!existing) return res.status(404).json({ ok: false, message: 'savings goal not found' });
    if (existing.user_id !== req.user.id) return res.status(403).json({ ok: false, message: 'forbidden' });

    await Saving.remove(id);
    res.json({ message: 'deleted' });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, create, update, contribute, remove };
