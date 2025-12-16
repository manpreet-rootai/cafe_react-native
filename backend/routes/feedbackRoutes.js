const express = require('express');
const router = express.Router();
const { createFeedback, getFeedback } = require('../controllers/feedbackController');
const authMiddleware = require('../middlewares/authMiddleware');
const { createFeedbackValidator } = require('../validators/feedbackValidator');

router.post('/', authMiddleware, createFeedbackValidator, createFeedback);
router.get('/', getFeedback);

module.exports = router;

