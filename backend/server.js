const express = require('express');
require('dotenv').config();
const app = express();
const cors = require('cors');
app.use(cors());
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const authRoutes = require('./routes/authRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const reportRoutes = require('./routes/reportRoutes');
const budgetRoutes = require('./routes/budgetRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const reminderRoutes = require('./routes/reminderRoutes');
const exportRoutes = require('./routes/exportRoutes');
const syncRoutes = require('./routes/syncRoutes');
const errorHandler = require('./middleware/errorHandler');
const db = require('./config/db');
const budgetChecker = require('./scripts/check_budgets');
const remindersRunner = require('./scripts/send_reminders');

// security headers
app.use(helmet());

// basic rate limiter
const limiter = rateLimit({
	windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || String(15 * 60 * 1000), 10), // 15 minutes
	max: parseInt(process.env.RATE_LIMIT_MAX || '100', 10), // limit each IP to 100 requests per windowMs
	standardHeaders: true,
	legacyHeaders: false,
});
app.use(limiter);

app.use(express.json());

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/export', exportRoutes);
app.use('/api/sync', syncRoutes);

// health
app.get('/health', (req, res) => res.json({ ok: true }));

// error handler
app.use(errorHandler);

const port = process.env.PORT || 3000;

async function start() {
	try {
		if (db && typeof db.testConnection === 'function') {
			await db.testConnection();
			console.log('Database connection ok');
		}
	} catch (err) {
		console.error('Unable to connect to database:', err.message || err);
		process.exit(1);
	}

	app.listen(port, () => {
		console.log(`Server running on port ${port}`);
	});
}

start();

// Schedule budget checks every hour (can be adjusted). Use a simple interval for now.
const inactivityChecker = require('./scripts/check_inactivity');
const monthlyChecker = require('./scripts/check_monthly_summary');

// Schedule budget checks every hour (can be adjusted). Use a simple interval for now.
setInterval(() => {
	budgetChecker.checkAllUsers().catch(err => console.error('Scheduled budget check error:', err));
}, 1000 * 60 * 60);

// Schedule reminders every minute (adjust in production)
setInterval(() => {
	remindersRunner.runOnce().catch(err => console.error('Scheduled reminders error:', err));
}, 1000 * 60);

// Schedule Daily Checks (Inactivity, Monthly Summary) - check every 24 hours (approx)
// Better to run at specific time, but simple interval works for dev
setInterval(() => {
    inactivityChecker.checkInactivity().catch(e => console.error(e));
    monthlyChecker.checkMonthlySummary().catch(e => console.error(e));
}, 1000 * 60 * 60 * 24); 
// Also run them once on startup for demo purposes? Maybe not inactivity to avoid spam on restart.
// monthlyChecker.checkMonthlySummary(); // safe to run on startup

module.exports = app;
