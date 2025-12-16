const nodemailer = require('nodemailer');

/**
 * Creates and returns a Nodemailer transporter for Gmail
 * Supports multiple configuration methods:
 * 1. Gmail-specific: GMAIL_USER + GMAIL_APP_PASSWORD
 * 2. Generic SMTP: SMTP_HOST + SMTP_USERNAME + SMTP_PASSWORD
 * 
 * Environment variables (choose one method):
 * Method 1 - Gmail App Password:
 * - GMAIL_USER: fundraising2121@gmail.com
 * - GMAIL_APP_PASSWORD: Your 16-character Gmail App Password
 * 
 * Method 2 - Generic SMTP:
 * - SMTP_HOST: smtp.gmail.com
 * - SMTP_PORT: 465
 * - SMTP_USERNAME: fundraising2121@gmail.com
 * - SMTP_PASSWORD: Your Gmail App Password
 */
const createGmailTransporter = () => {
  // Method 1: Try Gmail-specific configuration first
  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
    return nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true, // true for 465, false for other ports
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
    });
  }

  // Method 2: Fall back to generic SMTP configuration (for compatibility with existing setup)
  if (process.env.SMTP_HOST && process.env.SMTP_USERNAME && process.env.SMTP_PASSWORD) {
    const port = parseInt(process.env.SMTP_PORT) || 587;
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: port,
      secure: port === 465, // true for 465, false for other ports
      auth: {
        user: process.env.SMTP_USERNAME,
        pass: process.env.SMTP_PASSWORD,
      },
    });
  }

  // No email configuration found
  console.warn('⚠️  Email service not configured. Please set either:');
  console.warn('   Option 1: GMAIL_USER and GMAIL_APP_PASSWORD');
  console.warn('   Option 2: SMTP_HOST, SMTP_USERNAME, and SMTP_PASSWORD');
  return null;
};

/**
 * Verifies the email transporter configuration
 * @returns {Promise<boolean>} True if transporter is valid, false otherwise
 */
const verifyTransporter = async (transporter) => {
  if (!transporter) {
    return false;
  }

  try {
    await transporter.verify();
    return true;
  } catch (error) {
    console.error('Email transporter verification failed:', error.message);
    return false;
  }
};

module.exports = {
  createGmailTransporter,
  verifyTransporter,
};

