const nodemailer = require('nodemailer');

// Create transporter only if SMTP is configured
let transporter = null;
if (process.env.SMTP_HOST && process.env.SMTP_USERNAME && process.env.SMTP_PASSWORD) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT || 587,
    secure: false, // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USERNAME,
      pass: process.env.SMTP_PASSWORD,
    },
  });
}

// Generate OTP
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Send verification email with link and OTP
exports.sendVerificationEmail = async (email, name, verificationToken, otp) => {
  // Return false if email service is not configured
  if (!transporter) {
    console.log('Email service not configured. Skipping email send.');
    return false;
  }

  const verificationLink = `${process.env.FRONTEND_URL || 'http://localhost:8081'}/verify-email?token=${verificationToken}`;

  const mailOptions = {
    from: process.env.EMAIL_FROM || process.env.SMTP_USERNAME,
    to: email,
    subject: 'Verify Your Email - Cafe App',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #14A800;">Welcome to Cafe App!</h2>
        <p>Hi ${name},</p>
        <p>Thank you for registering. Please verify your email address to complete your registration.</p>
        
        <div style="background-color: #f5f5f5; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h3>Your Verification Code (OTP):</h3>
          <p style="font-size: 32px; font-weight: bold; color: #14A800; text-align: center; letter-spacing: 5px;">${otp}</p>
          <p style="font-size: 12px; color: #666;">This code will expire in 10 minutes.</p>
        </div>
        
        <p>Or click the link below to verify:</p>
        <a href="${verificationLink}" style="display: inline-block; background-color: #14A800; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin: 10px 0;">
          Verify Email Address
        </a>
        
        <p style="margin-top: 30px; font-size: 12px; color: #666;">
          If you didn't create an account, please ignore this email.
        </p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.error('Error sending verification email:', error);
    return false;
  }
};

// Send password reset OTP
exports.sendPasswordResetOTP = async (email, name, otp) => {
  // Return false if email service is not configured
  if (!transporter) {
    console.log('Email service not configured. Skipping email send.');
    return false;
  }

  const mailOptions = {
    from: process.env.EMAIL_FROM || process.env.SMTP_USERNAME,
    to: email,
    subject: 'Password Reset - Cafe App',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #14A800;">Password Reset Request</h2>
        <p>Hi ${name},</p>
        <p>You requested to reset your password. Use the OTP below to reset your password:</p>
        
        <div style="background-color: #f5f5f5; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h3>Your Reset Code (OTP):</h3>
          <p style="font-size: 32px; font-weight: bold; color: #14A800; text-align: center; letter-spacing: 5px;">${otp}</p>
          <p style="font-size: 12px; color: #666;">This code will expire in 10 minutes.</p>
        </div>
        
        <p style="margin-top: 30px; font-size: 12px; color: #666;">
          If you didn't request a password reset, please ignore this email.
        </p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.error('Error sending password reset email:', error);
    return false;
  }
};

// Send email verification OTP only
exports.sendEmailVerificationOTP = async (email, name, otp) => {
  if (!transporter) {
    console.log('Email service not configured. Skipping email send.');
    return false;
  }

  const mailOptions = {
    from: process.env.EMAIL_FROM || process.env.SMTP_USERNAME,
    to: email,
    subject: 'Verify Your Email - Cafe App',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #14A800;">Welcome to Cafe App!</h2>
        <p>Hi ${name},</p>
        <p>Thank you for registering. Please verify your email address using the OTP below:</p>
        
        <div style="background-color: #f5f5f5; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h3>Your Verification Code (OTP):</h3>
          <p style="font-size: 32px; font-weight: bold; color: #14A800; text-align: center; letter-spacing: 5px;">${otp}</p>
          <p style="font-size: 12px; color: #666;">This code will expire in 5 minutes.</p>
        </div>
        
        <p style="margin-top: 30px; font-size: 12px; color: #666;">
          If you didn't create an account, please ignore this email.
        </p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.error('Error sending email verification OTP:', error);
    return false;
  }
};

// Send password reset link
exports.sendPasswordResetLink = async (email, name, resetToken) => {
  if (!transporter) {
    console.log('Email service not configured. Skipping email send.');
    return false;
  }

  const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:8081'}/reset-password/${resetToken}`;

  const mailOptions = {
    from: process.env.EMAIL_FROM || process.env.SMTP_USERNAME,
    to: email,
    subject: 'Password Reset Link - Cafe App',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #14A800;">Password Reset Request</h2>
        <p>Hi ${name},</p>
        <p>You requested to reset your password. Click the link below to reset your password:</p>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${resetLink}" style="display: inline-block; background-color: #14A800; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px;">
            Reset Password
          </a>
        </div>
        
        <p style="font-size: 12px; color: #666;">
          This link will expire in 5 minutes.
        </p>
        
        <p style="font-size: 12px; color: #666;">
          If you didn't request a password reset, please ignore this email.
        </p>
        
        <p style="font-size: 11px; color: #999; margin-top: 20px;">
          Or copy and paste this link in your browser:<br/>
          ${resetLink}
        </p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.error('Error sending password reset link:', error);
    return false;
  }
};

// Send order picked up notification
exports.sendOrderPickedUpEmail = async (email, name, orderId, orderDetails) => {
  if (!transporter) {
    console.log('Email service not configured. Skipping email send.');
    return false;
  }

  const mailOptions = {
    from: process.env.EMAIL_FROM || process.env.SMTP_USERNAME,
    to: email,
    subject: 'Your Order Has Been Picked Up - Cafe App',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #14A800;">Order Picked Up! 🚴</h2>
        <p>Hi ${name},</p>
        <p>Great news! Your order has been picked up by our delivery partner and is now on its way to you.</p>
        
        <div style="background-color: #f5f5f5; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h3 style="margin-top: 0;">Order Details</h3>
          <p><strong>Order ID:</strong> #${orderId.slice(-6)}</p>
          <p><strong>Status:</strong> Out for Delivery</p>
          <p><strong>Delivery Address:</strong> ${orderDetails.deliveryAddress || 'N/A'}</p>
          <p><strong>Total Amount:</strong> ₹${orderDetails.totalPrice || 0}</p>
        </div>
        
        <p>You can track your order in real-time through the app. Our delivery partner is on the way!</p>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${process.env.FRONTEND_URL || 'http://localhost:8081'}/orders/${orderId}" 
             style="display: inline-block; background-color: #14A800; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px;">
            Track Your Order
          </a>
        </div>
        
        <p style="margin-top: 30px; font-size: 12px; color: #666;">
          Thank you for choosing Cafe App!
        </p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.error('Error sending order picked up email:', error);
    return false;
  }
};

module.exports.generateOTP = generateOTP;

