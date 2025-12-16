// Standalone script to create/update admin account
// Run with: node scripts/createAdmin.js

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

const createAdmin = async () => {
  try {
    // Connect to database
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!mongoUri) {
      throw new Error('MongoDB URI is not defined. Please set MONGO_URI or MONGODB_URI in your .env file');
    }

    await mongoose.connect(mongoUri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('✅ Connected to MongoDB');

    // Admin credentials - Force use correct credentials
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
      console.log(`📧 Email: ${adminEmail}`);
      console.log(`🔑 Password: ${adminPassword}`);
    } else {
      // Create new admin user (password will be hashed by pre-save hook)
      const admin = await User.create({
        name: 'Admin',
        email: adminEmail.toLowerCase(),
        password: adminPassword,
        role: 'admin',
        isEmailVerified: true,
        isActive: true,
      });

      console.log(`✅ Admin user created successfully: ${adminEmail}`);
      console.log(`📧 Email: ${adminEmail}`);
      console.log(`🔑 Password: ${adminPassword}`);
    }

    // Verify the admin can login
    const verifyAdmin = await User.findOne({ email: adminEmail.toLowerCase(), role: 'admin' }).select('+password');
    if (verifyAdmin) {
      const isMatch = await verifyAdmin.matchPassword(adminPassword);
      if (isMatch) {
        console.log('✅ Password verification successful!');
      } else {
        console.log('❌ Password verification failed!');
      }
    }

    process.exit(0);
  } catch (error) {
    console.error('❌ Error creating admin user:', error.message);
    console.error('Full error:', error);
    process.exit(1);
  }
};

createAdmin();

