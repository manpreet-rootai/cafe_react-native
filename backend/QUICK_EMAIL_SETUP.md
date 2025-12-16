# ⚡ Quick Email Setup - Fix "Email service is not configured" Error

## The Problem
You're seeing: **"Email service is not configured on the server"**

This means the backend doesn't have Gmail credentials configured.

## ✅ Solution - Add to `backend/.env` file

Open `backend/.env` and add **ONE** of these configurations:

### Option 1: Gmail App Password (Recommended)

```env
GMAIL_USER=fundraising2121@gmail.com
GMAIL_APP_PASSWORD=your_16_character_app_password
SUPPORT_INBOX=rootai804@gmail.com
```

### Option 2: Use Existing SMTP Config (If you already have SMTP setup)

If you already have SMTP variables in your `.env`, make sure these are set:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USERNAME=fundraising2121@gmail.com
SMTP_PASSWORD=your_gmail_app_password
SUPPORT_INBOX=rootai804@gmail.com
```

## 🔑 How to Get Gmail App Password

1. Go to: https://myaccount.google.com/security
2. Enable **2-Step Verification** (if not already enabled)
3. Click **"App passwords"** (under 2-Step Verification)
4. Select:
   - **App**: Mail
   - **Device**: Other (Custom name)
   - **Name**: "Cafe Support API"
5. Click **"Generate"**
6. **Copy the 16-character password** (looks like: `abcd efgh ijkl mnop`)
7. **Remove all spaces** when adding to `.env`

## 📝 Example `.env` file

```env
# Server
PORT=4000
NODE_ENV=development

# Database
MONGO_URI=mongodb://localhost:27017/cafe

# JWT
JWT_SECRET=your_secret_key
JWT_EXPIRE=7d

# Email Configuration (Choose ONE method)
# Method 1:
GMAIL_USER=fundraising2121@gmail.com
GMAIL_APP_PASSWORD=abcdefghijklmnop
SUPPORT_INBOX=rootai804@gmail.com

# OR Method 2:
# SMTP_HOST=smtp.gmail.com
# SMTP_PORT=465
# SMTP_USERNAME=fundraising2121@gmail.com
# SMTP_PASSWORD=abcdefghijklmnop
# SUPPORT_INBOX=rootai804@gmail.com

# Frontend
FRONTEND_URL=http://localhost:8081
```

## 🚀 After Adding to `.env`

1. **Restart your backend server**:
   ```bash
   cd backend
   npm run dev
   ```

2. **Check the console** - you should see the server start without email warnings

3. **Test the form** - the error should be gone!

## ✅ Verification

After restarting, try submitting the form again. If configured correctly:
- ✅ No "Email service is not configured" error
- ✅ Email will be sent to `rootai804@gmail.com`
- ✅ Backend console shows successful email send

## 🐛 Still Getting Error?

1. **Check `.env` file location**: Must be in `backend/` folder
2. **Check variable names**: Must be exact (GMAIL_USER, GMAIL_APP_PASSWORD)
3. **Check for typos**: No extra spaces, correct email format
4. **Restart server**: Changes to `.env` require server restart
5. **Check console**: Look for warning messages about missing variables

## 📧 Need Help?

Check the detailed guide: `backend/SUPPORT_EMAIL_COMPLETE_SETUP.md`

