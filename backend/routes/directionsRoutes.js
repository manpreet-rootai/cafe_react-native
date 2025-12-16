const express = require('express');
const router = express.Router();
const { getDirections, debugDirectionsKey } = require('../controllers/directionsController');

router.get('/', getDirections);
// Debug endpoint — run a quick sample request using server's configured API key
// Returns Google's raw response plus our route-decoding result and any warning
router.get('/_debug/test', debugDirectionsKey);

module.exports = router;

