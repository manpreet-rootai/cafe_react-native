# 🔐 Authentication API Documentation

Complete authentication API documentation for the Cafe App multi-role system.

## Base URL
```
http://localhost:4000/api
```

## Authentication
Protected routes require a JWT token in the Authorization header:
```
Authorization: Bearer <token>
```

---

## 📋 Table of Contents

1. [User Registration & Login](#user-registration--login)
2. [Email Verification](#email-verification)
3. [Password Reset (OTP)](#password-reset-otp)
4. [Password Reset (Link)](#password-reset-link)
5. [Admin Authentication](#admin-authentication)
6. [Protected Routes](#protected-routes)
7. [Error Responses](#error-responses)

---

## 👤 User Registration & Login

### Register User
Register a new user (Customer, Vendor, or Delivery Partner).

**Endpoint:** `POST /api/auth/register`

**Rate Limit:** 3 requests per hour per IP

**Request Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123",
  "role": "customer",
  "phone": "+1234567890"
}
```

**Role Options:**
- `customer` (default)
- `vendor`
- `delivery_partner`

**Response (201):**
```json
{
  "success": true,
  "message": "Registration successful. Please check your email for verification OTP.",
  "user": {
    "id": "507f1f77bcf86cd799439011",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "customer",
    "isEmailVerified": false
  }
}
```

**Error Responses:**
- `400` - Validation error or user already exists
- `403` - Admin registration not allowed
- `429` - Too many requests

---

### Login
Login with email and password.

**Endpoint:** `POST /api/auth/login`

**Rate Limit:** 5 requests per 15 minutes per IP

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "password123"
}
```

**Response (200):**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "507f1f77bcf86cd799439011",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "customer",
    "isEmailVerified": true
  }
}
```

**Error Responses:**
- `400` - Validation error
- `401` - Invalid credentials or email not verified
- `429` - Too many requests

---

## 📧 Email Verification

### Send Email Verification OTP
Send a 6-digit OTP to the user's email for verification.

**Endpoint:** `POST /api/auth/send-email-otp`

**Rate Limit:** 5 requests per 15 minutes per IP

**Request Body:**
```json
{
  "email": "john@example.com"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "OTP sent to your email"
}
```

**Error Responses:**
- `400` - Validation error
- `404` - User not found
- `400` - Email already verified
- `429` - Too many requests

---

### Verify Email with OTP
Verify email using the 6-digit OTP.

**Endpoint:** `POST /api/auth/verify-email-otp`

**Rate Limit:** 5 requests per 15 minutes per IP

**Request Body:**
```json
{
  "email": "john@example.com",
  "otp": "123456"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Email verified successfully"
}
```

**Error Responses:**
- `400` - Invalid or expired OTP
- `404` - User not found
- `400` - Email already verified
- `429` - Too many requests

**OTP Details:**
- 6-digit numeric code
- Expires in 5 minutes
- Maximum 5 verification attempts
- Single use only

---

## 🔑 Password Reset (OTP)

### Forgot Password - Request OTP
Send a password reset OTP to the user's email.

**Endpoint:** `POST /api/auth/forgot-password-otp`

**Rate Limit:** 3 requests per 15 minutes per IP

**Request Body:**
```json
{
  "email": "john@example.com"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "If the email exists, a password reset OTP has been sent"
}
```

**Note:** Response is the same whether email exists or not (security best practice).

**Error Responses:**
- `400` - Validation error
- `429` - Too many requests

---

### Verify Reset OTP
Verify the password reset OTP (optional step before resetting password).

**Endpoint:** `POST /api/auth/verify-reset-otp`

**Rate Limit:** 5 requests per 15 minutes per IP

**Request Body:**
```json
{
  "email": "john@example.com",
  "otp": "123456"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "OTP verified successfully. You can now reset your password."
}
```

**Error Responses:**
- `400` - Invalid or expired OTP
- `404` - User not found
- `429` - Too many requests

---

### Reset Password with OTP
Reset password using verified OTP.

**Endpoint:** `POST /api/auth/reset-password-otp`

**Rate Limit:** 3 requests per 15 minutes per IP

**Request Body:**
```json
{
  "email": "john@example.com",
  "otp": "123456",
  "newPassword": "newpassword123"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Password reset successfully"
}
```

**Error Responses:**
- `400` - Invalid OTP, expired token, or validation error
- `404` - User not found
- `429` - Too many requests

---

## 🔗 Password Reset (Link)

### Forgot Password - Request Link
Send a password reset link to the user's email.

**Endpoint:** `POST /api/auth/forgot-password-link`

**Rate Limit:** 3 requests per 15 minutes per IP

**Request Body:**
```json
{
  "email": "john@example.com"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "If the email exists, a password reset link has been sent"
}
```

**Error Responses:**
- `400` - Validation error
- `429` - Too many requests

---

### Get Reset Password Page
Verify the reset token and get user email (for frontend form).

**Endpoint:** `GET /api/auth/reset-password/:token`

**Response (200):**
```json
{
  "success": true,
  "message": "Token is valid",
  "email": "john@example.com"
}
```

**Error Responses:**
- `400` - Invalid or expired token

---

### Reset Password with Link
Reset password using the token from the email link.

**Endpoint:** `POST /api/auth/reset-password-link`

**Rate Limit:** 3 requests per 15 minutes per IP

**Request Body:**
```json
{
  "token": "abc123def456...",
  "newPassword": "newpassword123"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Password reset successfully"
}
```

**Error Responses:**
- `400` - Invalid token, expired token, or validation error
- `404` - User not found
- `429` - Too many requests

**Token Details:**
- Expires in 5 minutes
- Single use only
- Auto-deleted after expiration

---

## 👨‍💼 Admin Authentication

### Admin Forgot Password - Request OTP
Send a password reset OTP to admin email.

**Endpoint:** `POST /api/admin/forgot-password-otp`

**Rate Limit:** 3 requests per 15 minutes per IP

**Request Body:**
```json
{
  "email": "admin@example.com"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "If the email exists and is an admin account, a password reset OTP has been sent"
}
```

**Error Responses:**
- `400` - Validation error
- `429` - Too many requests

---

### Admin Reset Password with OTP
Reset admin password using OTP.

**Endpoint:** `POST /api/admin/reset-password-otp`

**Rate Limit:** 3 requests per 15 minutes per IP

**Request Body:**
```json
{
  "email": "admin@example.com",
  "otp": "123456",
  "newPassword": "newpassword123"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Password reset successfully"
}
```

**Error Responses:**
- `400` - Invalid OTP or validation error
- `403` - Not an admin account
- `404` - User not found
- `429` - Too many requests

---

## 🔒 Protected Routes

### Get Current User
Get the authenticated user's information.

**Endpoint:** `GET /api/auth/me`

**Headers:**
```
Authorization: Bearer <token>
```

**Response (200):**
```json
{
  "success": true,
  "user": {
    "id": "507f1f77bcf86cd799439011",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "customer",
    "phone": "+1234567890",
    "isEmailVerified": true
  }
}
```

**Error Responses:**
- `401` - Unauthorized (no token or invalid token)

---

### Change Password
Change password for authenticated user.

**Endpoint:** `PATCH /api/auth/change-password`

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "currentPassword": "oldpassword123",
  "newPassword": "newpassword123"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Password changed successfully"
}
```

**Error Responses:**
- `400` - Validation error or incorrect current password
- `401` - Unauthorized

---

## ❌ Error Responses

All error responses follow this format:

```json
{
  "success": false,
  "message": "Error message here",
  "errors": [] // Optional: validation errors array
}
```

### Common Status Codes

- `400` - Bad Request (validation errors, invalid input)
- `401` - Unauthorized (invalid credentials, no token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found (resource doesn't exist)
- `429` - Too Many Requests (rate limit exceeded)
- `500` - Internal Server Error

### Validation Error Format

```json
{
  "success": false,
  "errors": [
    {
      "msg": "Email is required",
      "param": "email",
      "location": "body"
    }
  ]
}
```

---

## 🔐 Security Features

1. **Password Hashing:** All passwords are hashed using bcrypt before storage
2. **OTP Hashing:** OTPs are hashed before storage (never stored in plain text)
3. **Token Expiration:** All tokens and OTPs expire after 5 minutes
4. **Rate Limiting:** All endpoints have rate limiting to prevent abuse
5. **Single Use:** OTPs and reset tokens are single-use only
6. **Attempt Limiting:** OTP verification limited to 5 attempts
7. **Email Verification:** Required for non-admin users before login
8. **JWT Authentication:** Secure token-based authentication

---

## 📝 Notes

1. **Development Mode:** In development (`NODE_ENV=development`), OTPs may be included in responses for testing
2. **Email Service:** If email service is not configured, registration will still work but emails won't be sent
3. **Role Normalization:** Common role variations are automatically normalized (e.g., `user` → `customer`)
4. **Admin Registration:** Admin accounts cannot be registered through the public API
5. **OTP Format:** All OTPs are 6-digit numeric codes
6. **Token Format:** Reset tokens are 64-character hexadecimal strings

---

## 🧪 Testing

### Example cURL Commands

**Register:**
```bash
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"John Doe","email":"john@example.com","password":"password123","role":"customer"}'
```

**Login:**
```bash
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com","password":"password123"}'
```

**Send Email OTP:**
```bash
curl -X POST http://localhost:4000/api/auth/send-email-otp \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com"}'
```

**Verify Email OTP:**
```bash
curl -X POST http://localhost:4000/api/auth/verify-email-otp \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com","otp":"123456"}'
```

**Forgot Password (OTP):**
```bash
curl -X POST http://localhost:4000/api/auth/forgot-password-otp \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com"}'
```

**Reset Password (OTP):**
```bash
curl -X POST http://localhost:4000/api/auth/reset-password-otp \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com","otp":"123456","newPassword":"newpassword123"}'
```

**Get Current User:**
```bash
curl -X GET http://localhost:4000/api/auth/me \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

---

**Last Updated:** 2024
**Version:** 1.0.0

