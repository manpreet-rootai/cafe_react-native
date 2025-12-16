const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    // Support both MONGO_URI and MONGODB_URI for compatibility
    let mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
    
    if (!mongoUri) {
      throw new Error('MongoDB URI is not defined. Please set MONGO_URI or MONGODB_URI in your .env file');
    }

    // Prefer IPv4 localhost to avoid ::1 resolution issues on some Windows setups
    if (mongoUri.startsWith('mongodb://localhost')) {
      mongoUri = mongoUri.replace('mongodb://localhost', 'mongodb://127.0.0.1');
    }

    const conn = await mongoose.connect(mongoUri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
