const http = require('http');
const app = require('./app');
const config = require('./config/appConfig');
const db = require('./config/db');
const budgetChecker = require('./scripts/check_budgets');
const remindersRunner = require('./scripts/send_reminders');
const inactivityChecker = require('./scripts/check_inactivity');
const monthlyChecker = require('./scripts/check_monthly_summary');

let server = null;
const intervals = [];

function startSchedulers() {
  if (!config.jobs.enabled) return;

  intervals.push(
    setInterval(() => {
      budgetChecker.checkAllUsers().catch((err) => console.error('Scheduled budget check error:', err));
    }, config.jobs.budgetIntervalMs)
  );

  intervals.push(
    setInterval(() => {
      remindersRunner.runOnce().catch((err) => console.error('Scheduled reminders error:', err));
    }, config.jobs.reminderIntervalMs)
  );

  intervals.push(
    setInterval(() => {
      inactivityChecker.checkInactivity().catch((err) => console.error('Inactivity check error:', err));
      monthlyChecker.checkMonthlySummary().catch((err) => console.error('Monthly summary check error:', err));
    }, config.jobs.dailyIntervalMs)
  );
}

function stopSchedulers() {
  while (intervals.length > 0) {
    clearInterval(intervals.pop());
  }
}

async function shutdown(signal) {
  console.log(`[${config.instanceId}] Received ${signal}, shutting down gracefully...`);
  stopSchedulers();

  const closeServer = () =>
    new Promise((resolve) => {
      if (!server) return resolve();
      server.close(() => resolve());
    });

  await closeServer();
  try {
    await db.closePool();
    console.log(`[${config.instanceId}] Database pool closed.`);
  } catch (err) {
    console.error('Error closing DB pool:', err.message);
  }
  process.exit(0);
}

async function start() {
  try {
    await db.testConnection();
    console.log(`[${config.instanceId}] Database connection ok`);
  } catch (err) {
    console.error(`[${config.instanceId}] Unable to connect to database:`, err.message || err);
    process.exit(1);
  }

  server = http.createServer(app);
  server.listen(config.port, () => {
    console.log(`[${config.instanceId}] Server running on port ${config.port} (${config.env})`);
  });

  startSchedulers();

  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

if (require.main === module) {
  start();
}

module.exports = { app, start, shutdown, startSchedulers, stopSchedulers };
