const express = require('express');
const { sendSupportMail } = require('../controllers/supportController');

const router = express.Router();

router.post('/send-mail', sendSupportMail);

module.exports = router;


