const User = require('../models/User');
const { getPublicUrl } = require('../middlewares/uploadMiddleware');

// @desc    Upload user profile photo
// @route   POST /api/user/upload-profile-photo
// @access  Private
exports.uploadProfilePhoto = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No image file provided. Please select an image.',
      });
    }

    const profileImageUrl = getPublicUrl(req, req.file);
    
    // Update user's profile picture
    // For delivery partners, also update deliveryInfo.profileImage for consistency
    const updateData = { profilePicture: profileImageUrl };
    
    // Check if user is a delivery partner and update deliveryInfo.profileImage too
    const currentUser = await User.findById(req.user.id).select('role');
    if (currentUser && currentUser.role === 'delivery_partner') {
      updateData['deliveryInfo.profileImage'] = profileImageUrl;
    }
    
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: updateData },
      {
        new: true,
        runValidators: true,
      }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    console.log(`✅ Profile photo uploaded successfully for user ${user._id}: ${profileImageUrl}`);

    // Emit socket event for profile update
    const io = req.app.get('io');
    if (io) {
      io.emit('profileUpdated', {
        userId: user._id,
        role: user.role,
        profileImage: profileImageUrl,
      });
    }

    res.json({
      success: true,
      message: 'Profile photo uploaded successfully',
      data: {
        profilePicture: user.profilePicture,
      },
    });
  } catch (error) {
    console.error('Error uploading profile photo:', error);
    next(error);
  }
};

