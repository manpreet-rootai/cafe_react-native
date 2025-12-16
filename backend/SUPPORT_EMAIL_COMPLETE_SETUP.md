# 📧 Complete Support Email API Setup Guide

## Overview

This API handles Help & Support form submissions from your React Native app and sends emails to `rootai804@gmail.com` with a **reply-to** header set to the user's email address, so when you click "Reply", it goes directly to the user.

## 📁 Files Created/Updated

1. **Backend Controller**: `backend/controllers/supportController.js`
2. **Nodemailer Config**: `backend/config/nodemailerConfig.js`
3. **Routes**: `backend/routes/supportRoutes.js` (already exists)
4. **Frontend Screen**: `frontend/screens/user/HelpSupportScreen.js`

## 🔧 Backend Setup

### 1. Environment Variables

Add these to your `backend/.env` file:

```env
# Gmail Configuration for Support Emails
GMAIL_USER=fundraising2121@gmail.com
GMAIL_APP_PASSWORD=your_16_character_app_password_here

# Support Email Recipient (optional, defaults to rootai804@gmail.com)
SUPPORT_INBOX=rootai804@gmail.com

# Server Configuration
PORT=4000
NODE_ENV=development
```

### 2. Gmail App Password Setup

**Step-by-step instructions:**

1. **Enable 2-Step Verification**
   - Go to [Google Account Security](https://myaccount.google.com/security)
   - Click "2-Step Verification" → Enable it

2. **Generate App Password**
   - Go back to Security settings
   - Click "App passwords" (appears after enabling 2-Step Verification)
   - Select:
     - **App**: Mail
     - **Device**: Other (Custom name)
     - **Name**: "Cafe Support API"
   - Click "Generate"
   - **Copy the 16-character password** (format: `abcd efgh ijkl mnop`)

3. **Add to .env**
   ```env
   GMAIL_APP_PASSWORD=abcdefghijklmnop
   ```
   ⚠️ **Important**: Remove all spaces from the app password!

### 3. Install Dependencies

Dependencies are already installed (`nodemailer` is in `package.json`), but if needed:

```bash
cd backend
npm install nodemailer
```

### 4. Start Backend Server

```bash
cd backend
npm run dev
```

The server should start on `http://192.168.1.6:4000`

## 📱 Frontend Integration

The frontend code is already updated in `HelpSupportScreen.js`. Here's what it does:

### Form Fields

- `firstName` - User's first name
- `lastName` - User's last name
- `email` - User's email (used for reply-to)
- `phone` - Contact number
- `issueType` - Selected issue from dropdown
- `message` - User's message/details

### API Request Code (Already Implemented)

```javascript
const handleSubmit = async () => {
  if (submitting) return;

  // Validation
  if (!form.firstName.trim() || !form.lastName.trim() || 
      !form.email.trim() || !form.phone.trim() || 
      !form.issueType.trim() || !form.message.trim()) {
    Alert.alert('Missing info', 'Please fill in all fields and describe your issue.');
    return;
  }

  try {
    setSubmitting(true);
    Keyboard.dismiss();

    const baseURL = await getApiBaseURL();
    const response = await fetch(`${baseURL}/support/send-mail`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        phone: form.phone,
        issueType: form.issueType,
        message: form.message,
      }),
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Unable to send your request right now.');
    }

    Alert.alert('Success', data.message || 'Support request sent successfully.');
    
    // Reset form
    setForm({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      issueType: '',
      message: '',
    });
  } catch (error) {
    Alert.alert('Error', error.message || 'Network request failed. Please try again.');
  } finally {
    setSubmitting(false);
  }
};
```

### Alternative: Using Axios (if you prefer)

```javascript
import api from '../../config/api';

const handleSubmit = async () => {
  try {
    setSubmitting(true);
    
    const response = await api.post('/support/send-mail', {
      firstName: form.firstName,
      lastName: form.lastName,
      email: form.email,
      phone: form.phone,
      issueType: form.issueType,
      message: form.message,
    });

    if (response.data.success) {
      Alert.alert('Success', response.data.message);
      // Reset form...
    }
  } catch (error) {
    Alert.alert('Error', error.response?.data?.message || 'Failed to send request');
  } finally {
    setSubmitting(false);
  }
};
```

## 🧪 Testing

### 1. Test with Postman

**Endpoint**: `POST http://192.168.1.6:4000/api/support/send-mail`

**Headers**:
```
Content-Type: application/json
```

**Body** (JSON):
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john.doe@example.com",
  "phone": "+1234567890",
  "issueType": "Payment and billing related query",
  "message": "I was charged twice for my order. Order ID: #12345"
}
```

**Expected Success Response**:
```json
{
  "success": true,
  "message": "Support request sent successfully"
}
```

**Expected Error Response** (if email not configured):
```json
{
  "success": false,
  "message": "Email service is not configured on the server"
}
```

### 2. Test from React Native App

1. Fill out the Help & Support form
2. Click "Submit Issue"
3. Check `rootai804@gmail.com` inbox
4. Click "Reply" on the email - it should go to the user's email address

## 📧 Email Features

### Reply-To Functionality

The email includes a `replyTo` header set to the user's email address. When you click "Reply" in Gmail, it will automatically address the reply to the user's email instead of the sender email.

**Email Structure:**
- **From**: `fundraising2121@gmail.com` (Cafe Support)
- **To**: `rootai804@gmail.com` (Your support inbox)
- **Reply-To**: `user@example.com` (User's email from form)

### Email Template

The email includes:
- Professional HTML formatting
- User's full name, email, phone, issue type
- User's message in a formatted box
- A note reminding you to use "Reply" to respond to the user

## 🐛 Troubleshooting

### Error: "Email service is not configured on the server"

**Solution**: 
1. Check your `.env` file has `GMAIL_USER` and `GMAIL_APP_PASSWORD`
2. Make sure there are no spaces in the app password
3. Restart the backend server after updating `.env`

### Error: "Email authentication failed"

**Solution**:
1. Verify the app password is correct (16 characters, no spaces)
2. Make sure 2-Step Verification is enabled
3. Generate a new app password if needed

### Error: "Network request failed" (Mobile)

**Solution**:
1. Verify backend is running: `http://192.168.1.6:4000/api/health`
2. Check IP address matches your computer's current IP
3. Ensure phone and computer are on same WiFi network
4. Check Windows Firewall allows port 4000

### Email not sending

**Check**:
1. Backend console for error messages
2. Gmail account security settings
3. App password is valid and not expired
4. Internet connection is stable

## 📋 API Endpoint Summary

**URL**: `POST /api/support/send-mail`

**Request Body**:
```json
{
  "firstName": "string (required)",
  "lastName": "string (required)",
  "email": "string (required, valid email format)",
  "phone": "string (required)",
  "issueType": "string (required)",
  "message": "string (required)"
}
```

**Success Response** (200):
```json
{
  "success": true,
  "message": "Support request sent successfully"
}
```

**Error Responses**:
- `400`: Missing or invalid fields
- `500`: Email service not configured or sending failed

## ✅ Checklist

- [ ] Gmail App Password generated and added to `.env`
- [ ] `GMAIL_USER=fundraising2121@gmail.com` in `.env`
- [ ] `GMAIL_APP_PASSWORD` added to `.env` (no spaces)
- [ ] Backend server restarted after `.env` changes
- [ ] Tested with Postman
- [ ] Tested from React Native app
- [ ] Verified email arrives at `rootai804@gmail.com`
- [ ] Verified "Reply" goes to user's email address

## 🎉 You're All Set!

Once configured, users can submit support requests from your app, and you'll receive them at `rootai804@gmail.com` with the ability to reply directly to the user's email address.

