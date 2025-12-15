const express = require('express');
const router = express.Router();
const budgetController = require('../controllers/budgetController');
const auth = require('../middleware/authMiddleware');

router.use(auth);
router.post('/', budgetController.create);
router.get('/', budgetController.list);
router.put('/:id', budgetController.update);
router.delete('/:id', budgetController.remove);
router.get('/alerts', budgetController.listAlerts);

module.exports = router;
