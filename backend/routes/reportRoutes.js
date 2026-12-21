const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const auth = require('../middleware/authMiddleware');
const { cacheResponse } = require('../middleware/cacheMiddleware');

router.use(auth);
router.use(cacheResponse({ ttlMs: 30000 }));
router.get('/overview', reportController.overview);
router.get('/categories', reportController.categoryBreakdown);
router.get('/timeseries', reportController.timeseries);
router.get('/budgets', reportController.budgetComparison);
router.get('/insights', reportController.insights);

module.exports = router;
