const express = require('express');
const router = express.Router();
const exportController = require('../controllers/exportController');
const auth = require('../middleware/authMiddleware');

router.use(auth);
router.get('/transactions.csv', exportController.transactionsCsv);
router.get('/transactions.pdf', exportController.transactionsPdf);

module.exports = router;
