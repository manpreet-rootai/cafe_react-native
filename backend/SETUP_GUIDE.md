# 🚀 Authentication API Setup Guide

Complete setup guide for the secure authentication system.

## Prerequisites

- Node.js (v14 or higher)
- MongoDB (local or MongoDB Atlas)
- SMTP email service (Gmail, SendGrid, etc.) - Optional for development

## Installation

1. **Install Dependencies**
   ```bash
   cd backend
   npm install
   ```

2. **Create `.env` File**
   Create a `.env` file in the `backend` directory with the following variables:

   ```env
   # Server Configuration
   PORT=4000
   NODE_ENV=development

   # Database Configuration
   MONGO_URI=mongodb://localhost:27017/cafe
   # Or for MongoDB Atlas:
   # MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/cafe

   # JWT Configuration
   JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
   JWT_EXPIRE=7d

   # Email Configuration (Optional - for development, emails won't be sent if not configured)
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USERNAME=your_email@gmail.com
   SMTP_PASSWORD=your_app_password
   EMAIL_FROM=noreply@cafeapp.com

   # Frontend URL (for email links)
   FRONTEND_URL=http://localhost:8081
   ```

3. **Start MongoDB**
   - Local: Make sure MongoDB is running
   - Atlas: Your connection string is ready

4. **Run the Server**
   ```bash
   npm run dev
   ```

## Email Configuration (Optional)

### Gmail Setup

1. Enable 2-Factor Authentication on your Gmail account
2. Generate an App Password:
   - Go to Google Account Settings
   - Security → 2-Step Verification → App passwords
   - Generate a new app password
   - Use this password in `SMTP_PASSWORD`

### Other SMTP Services

Update the SMTP configuration in `.env`:
- **SendGrid**: Use `smtp.sendgrid.net` with port 587
- **Mailgun**: Use `smtp.mailgun.org` with port 587
- **AWS SES**: Use your AWS SES SMTP endpoint

## Development Mode

In development mode (`NODE_ENV=development`):
- OTPs may be included in API responses for testing
- Email verification is optional (users can login without verification)
- Email service errors are non-blocking

## Testing the APIs

Use the provided API documentation (`API_DOCUMENTATION.md`) or test with:

### Postman Collection

Import the following endpoints:

1. **Register**: `POST /api/auth/register`
2. **Login**: `POST /api/auth/login`
3. **Send Email OTP**: `POST /api/auth/send-email-otp`
4. **Verify Email OTP**: `POST /api/auth/verify-email-otp`
5. **Forgot Password (OTP)**: `POST /api/auth/forgot-password-otp`
6. **Reset Password (OTP)**: `POST /api/auth/reset-password-otp`
7. **Forgot Password (Link)**: `POST /api/auth/forgot-password-link`
8. **Reset Password (Link)**: `POST /api/auth/reset-password-link`
9. **Admin Forgot Password**: `POST /api/admin/forgot-password-otp`
10. **Admin Reset Password**: `POST /api/admin/reset-password-otp`

## Database Models

### User Model
- Stores user information
- Roles: `customer`, `vendor`, `delivery_partner`, `admin`
- Password is hashed with bcrypt

### OTP Model
- Stores OTPs for email verification and password reset
- OTPs are hashed before storage
- Auto-expires after 5 minutes
- Maximum 5 verification attempts

### Token Model
- Stores password reset tokens
- Auto-expires after 5 minutes
- Single use only

## Security Features

✅ Password hashing with bcrypt
✅ OTP hashing (never stored in plain text)
✅ JWT token authentication
✅ Rate limiting on all endpoints
✅ Token/OTP expiration (5 minutes)
✅ Single-use tokens and OTPs
✅ Attempt limiting (5 attempts per OTP)
✅ Email verification required
✅ Input validation with express-validator

## Rate Limits

- **Registration**: 3 requests per hour
- **Login**: 5 requests per 15 minutes
- **OTP Endpoints**: 5 requests per 15 minutes
- **Password Reset**: 3 requests per 15 minutes

## Troubleshooting

### Email Not Sending
- Check SMTP credentials in `.env`
- Verify email service is configured
- In development mode, check console for OTP values

### OTP Not Working
- Check if OTP has expired (5 minutes)
- Verify OTP hasn't been used already
- Check attempt limit (5 attempts max)

### Database Connection Issues
- Verify MongoDB is running
- Check `MONGO_URI` in `.env`
- Ensure network access for MongoDB Atlas

### JWT Token Issues
- Verify `JWT_SECRET` is set in `.env`
- Check token expiration time
- Ensure token is sent in Authorization header

## Production Checklist

- [ ] Change `JWT_SECRET` to a strong random string
- [ ] Set `NODE_ENV=production`
- [ ] Configure production SMTP service
- [ ] Update `FRONTEND_URL` to production URL
- [ ] Enable HTTPS
- [ ] Set up MongoDB Atlas or production database
- [ ] Configure proper CORS origins
- [ ] Set up monitoring and logging
- [ ] Review rate limit settings
- [ ] Test all authentication flows

## Support

For issues or questions, refer to:
- API Documentation: `API_DOCUMENTATION.md`
- Error logs in console
- MongoDB connection status

