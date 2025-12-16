const express = require('express');
const router = express.Router();
const {
  createReservation,
  getReservations,
  updateReservationStatus,
} = require('../controllers/reservationController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const { createReservationValidator } = require('../validators/reservationValidator');

router.post('/', authMiddleware, createReservationValidator, createReservation);
router.get('/', authMiddleware, getReservations);
router.patch('/:id/status', authMiddleware, updateReservationStatus);

module.exports = router;

