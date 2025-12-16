const express = require('express');
const router = express.Router();
const {
  getCurrentLocation,
  saveAddress,
  getAddresses,
  getAddress,
  editAddress,
  deleteAddress,
} = require('../controllers/addressController');
const authMiddleware = require('../middlewares/authMiddleware');

// All routes require authentication
router.use(authMiddleware);

// Reverse geocode coordinates
router.get('/get-current-location', getCurrentLocation);

// Get all addresses for current user
router.get('/get-addresses', getAddresses);

// Get single address
router.get('/:id', getAddress);

// Save new address
router.post('/save-address', saveAddress);

// Update address
router.put('/edit-address/:id', editAddress);

// Delete address
router.delete('/delete-address/:id', deleteAddress);

module.exports = router;

