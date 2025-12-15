const express = require('express');
const router = express.Router();
const transactionController = require('../controllers/transactionController');
const auth = require('../middleware/authMiddleware');

router.use(auth);
router.post('/', transactionController.create);
router.get('/', transactionController.list);
router.get('/:id', transactionController.get);
router.put('/:id', transactionController.update);
router.delete('/:id', transactionController.remove);

module.exports = router;
