const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const auth = require('../middleware/authMiddleware');

router.use(auth);
router.get('/overview', reportController.overview);
router.get('/categories', reportController.categoryBreakdown);
router.get('/timeseries', reportController.timeseries);
router.get('/budgets', reportController.budgetComparison);
router.get('/insights', reportController.insights);

module.exports = router;
