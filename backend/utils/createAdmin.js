const User = require('../models/User');

const createAdmin = async () => {
  try {
    // Use provided admin credentials - Force use correct credentials
    const adminEmail = 'rootai804@gmail.com';
    const adminPassword = 'RootAi@4545';

    console.log(`🔧 Setting up admin account: ${adminEmail}`);

    // Check if admin already exists (by email, regardless of role)
    let adminExists = await User.findOne({ email: adminEmail.toLowerCase() }).select('+password');

    if (adminExists) {
      // If user exists but is not admin, update role
      if (adminExists.role !== 'admin') {
        adminExists.role = 'admin';
        adminExists.isEmailVerified = true;
        adminExists.isActive = true;
        console.log(`🔄 Updating user role to admin: ${adminEmail}`);
      }

      // Always update password to ensure it's correct
      adminExists.password = adminPassword; // Will be hashed by pre-save hook
      adminExists.isEmailVerified = true;
      adminExists.isActive = true;
      await adminExists.save();
      console.log(`✅ Admin account updated successfully: ${adminEmail}`);
      return;
    }

    // Create new admin user (password will be hashed by pre-save hook)
    const admin = await User.create({
      name: 'Admin',
      email: adminEmail.toLowerCase(),
      password: adminPassword,
      role: 'admin',
      isEmailVerified: true, // Admin doesn't need email verification
      isActive: true,
    });

    console.log(`✅ Admin user created successfully: ${adminEmail}`);
    console.log(`📧 Email: ${adminEmail}`);
    console.log(`🔑 Password: ${adminPassword}`);
  } catch (error) {
    console.error('❌ Error creating admin user:', error.message);
    console.error('Full error:', error);
  }
};

module.exports = createAdmin;

