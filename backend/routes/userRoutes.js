const express = require('express');
const router = express.Router();
const { uploadProfilePhoto } = require('../controllers/userController');
const authMiddleware = require('../middlewares/authMiddleware');
const { upload } = require('../middlewares/uploadMiddleware');

// @route   POST /api/user/upload-profile-photo
// @access  Private
router.post('/upload-profile-photo', authMiddleware, upload.single('profile_image'), uploadProfilePhoto);

module.exports = router;

