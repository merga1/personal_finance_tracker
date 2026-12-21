// Shared backend helper functions

function toSqlDateTime(input) {
  if (!input) return null;
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

function toSqlDate(input) {
  if (!input) return null;
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}/.test(input)) {
    return input.slice(0, 10);
  }
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

/**
 * Compute start/end bounds for a weekly, monthly, or yearly budget period.
 */
function getPeriodBounds(period, referenceDate = new Date()) {
  const now = new Date(referenceDate);
  let start;
  let end;

  if (period === 'weekly') {
    const day = now.getDay(); // 0=Sun..6=Sat
    const diffToMonday = day === 0 ? -6 : 1 - day;
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday, 0, 0, 0);
    end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6, 23, 59, 59);
  } else if (period === 'yearly') {
    start = new Date(now.getFullYear(), 0, 1, 0, 0, 0);
    end = new Date(now.getFullYear(), 11, 31, 23, 59, 59);
  } else {
    // monthly (default)
    start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
    end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  }

  return {
    start,
    end,
    startSql: toSqlDateTime(start),
    endSql: toSqlDateTime(end),
    startDate: toSqlDate(start),
    endDate: toSqlDate(end),
  };
}

/**
 * Copy only whitelisted keys whose values are not undefined.
 */
function pickAllowed(obj, allowedKeys) {
  const result = {};
  if (!obj || typeof obj !== 'object') return result;
  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(obj, key) && obj[key] !== undefined) {
      result[key] = obj[key];
    }
  }
  return result;
}

function createHttpError(status, message, details = null) {
  const err = new Error(message);
  err.status = status;
  if (details) err.details = details;
  return err;
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

module.exports = {
  toSqlDateTime,
  toSqlDate,
  getPeriodBounds,
  pickAllowed,
  createHttpError,
  asyncHandler,
};
