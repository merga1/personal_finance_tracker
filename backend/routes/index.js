const express = require('express');
const router = express.Router();

const authRoutes = require('./authRoutes');
const transactionRoutes = require('./transactionRoutes');
const categoryRoutes = require('./categoryRoutes');
const reportRoutes = require('./reportRoutes');
const budgetRoutes = require('./budgetRoutes');
const savingRoutes = require('./savingRoutes');
const notificationRoutes = require('./notificationRoutes');
const reminderRoutes = require('./reminderRoutes');
const exportRoutes = require('./exportRoutes');
const syncRoutes = require('./syncRoutes');

router.use('/auth', authRoutes);
router.use('/transactions', transactionRoutes);
router.use('/categories', categoryRoutes);
router.use('/reports', reportRoutes);
router.use('/budgets', budgetRoutes);
router.use('/savings', savingRoutes);
router.use('/notifications', notificationRoutes);
router.use('/reminders', reminderRoutes);
router.use('/export', exportRoutes);
router.use('/sync', syncRoutes);

module.exports = router;
