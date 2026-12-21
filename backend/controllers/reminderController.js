const Reminder = require('../models/Reminder');
const { validateReminder } = require('../utils/validator');

async function list(req, res, next) {
  try {
    const reminders = await Reminder.listForUser(req.user.id);
    res.json({ reminders });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const errors = validateReminder(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ ok: false, message: errors.join('; '), details: errors });
    }

    const { title, body, remind_at, repeat, repeat_interval } = req.body;
    const reminder = await Reminder.create({
      user_id: req.user.id,
      title: title.trim(),
      body: body || null,
      remind_at,
      repeat: repeat || repeat_interval || 'none',
    });
    res.status(201).json({ reminder });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const { id } = req.params;
    const existing = await Reminder.findById(id);
    if (!existing) return res.status(404).json({ ok: false, message: 'reminder not found' });
    if (existing.user_id !== req.user.id) {
      return res.status(403).json({ ok: false, message: 'forbidden' });
    }

    const errors = validateReminder(req.body, { partial: true });
    if (errors.length > 0) {
      return res.status(400).json({ ok: false, message: errors.join('; '), details: errors });
    }

    const updated = await Reminder.update(id, req.body);
    res.json({ reminder: updated });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const { id } = req.params;
    const existing = await Reminder.findById(id);
    if (!existing) return res.status(404).json({ ok: false, message: 'reminder not found' });
    if (existing.user_id !== req.user.id) {
      return res.status(403).json({ ok: false, message: 'forbidden' });
    }

    await Reminder.update(id, { active: 0 });
    res.json({ message: 'disabled' });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, create, update, remove };
