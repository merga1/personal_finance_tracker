// Lightweight request payload validation helpers

function isPositiveNumber(val) {
  const n = Number(val);
  return Number.isFinite(n) && n > 0;
}

function isNonNegativeNumber(val) {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0;
}

function isValidDateString(val) {
  if (!val) return false;
  const d = new Date(val);
  return !Number.isNaN(d.getTime());
}

function isValidEmail(val) {
  if (!val) return true; // optional
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val).trim());
}

function validateTransaction(body = {}, { partial = false } = {}) {
  const errors = [];
  if (!partial || body.type !== undefined) {
    if (!['income', 'expense'].includes(body.type)) {
      errors.push('type must be "income" or "expense"');
    }
  }
  if (!partial || body.amount !== undefined) {
    if (!isPositiveNumber(body.amount)) {
      errors.push('amount must be a positive number');
    }
  }
  if (!partial || body.date !== undefined) {
    if (!isValidDateString(body.date)) {
      errors.push('date must be a valid date');
    }
  }
  return errors;
}

function validateBudget(body = {}, { partial = false } = {}) {
  const errors = [];
  if (!partial || body.category_id !== undefined) {
    if (!body.category_id) errors.push('category_id is required');
  }
  if (!partial || body.amount !== undefined) {
    if (!isPositiveNumber(body.amount)) errors.push('amount must be a positive number');
  }
  if (!partial || body.period !== undefined) {
    if (!['weekly', 'monthly', 'yearly'].includes(body.period)) {
      errors.push('period must be "weekly", "monthly", or "yearly"');
    }
  }
  if (!partial || body.start_date !== undefined) {
    if (!isValidDateString(body.start_date)) errors.push('start_date must be a valid date');
  }
  if (body.threshold_percent !== undefined) {
    const t = Number(body.threshold_percent);
    if (!Number.isFinite(t) || t < 1 || t > 100) {
      errors.push('threshold_percent must be between 1 and 100');
    }
  }
  return errors;
}

function validateCategory(body = {}) {
  const errors = [];
  if (!body.name || !String(body.name).trim()) {
    errors.push('name is required');
  }
  if (body.type !== undefined && !['income', 'expense'].includes(body.type)) {
    errors.push('type must be "income" or "expense"');
  }
  return errors;
}

function validateReminder(body = {}, { partial = false } = {}) {
  const errors = [];
  if (!partial || body.title !== undefined) {
    if (!body.title || !String(body.title).trim()) errors.push('title is required');
  }
  if (!partial || body.remind_at !== undefined) {
    if (!isValidDateString(body.remind_at)) errors.push('remind_at must be a valid datetime');
  }
  const repeat = body.repeat !== undefined ? body.repeat : body.repeat_interval;
  if (repeat !== undefined && !['none', 'daily', 'weekly', 'monthly'].includes(repeat)) {
    errors.push('repeat must be one of "none", "daily", "weekly", "monthly"');
  }
  return errors;
}

function validateSaving(body = {}, { partial = false } = {}) {
  const errors = [];
  if (!partial || body.name !== undefined) {
    if (!body.name || !String(body.name).trim()) errors.push('name is required');
  }
  if (!partial || body.target_amount !== undefined) {
    if (!isPositiveNumber(body.target_amount)) {
      errors.push('target_amount must be a positive number');
    }
  }
  if (body.current_amount !== undefined && !isNonNegativeNumber(body.current_amount)) {
    errors.push('current_amount must be a non-negative number');
  }
  return errors;
}

module.exports = {
  isPositiveNumber,
  isNonNegativeNumber,
  isValidDateString,
  isValidEmail,
  validateTransaction,
  validateBudget,
  validateCategory,
  validateReminder,
  validateSaving,
};
