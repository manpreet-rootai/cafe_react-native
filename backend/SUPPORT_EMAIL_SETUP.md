# 📧 Support Email API Setup Guide

## Quick Setup

The support email API supports **two configuration methods**:

### Option 1: Gmail App Password (Recommended for Gmail)

Add these to your `.env` file:

```env
GMAIL_USER=your_email@gmail.com
GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx
SUPPORT_INBOX=rootai804@gmail.com
```

### Option 2: Generic SMTP (Works with any email provider)

Add these to your `.env` file (already in SETUP_GUIDE.md):

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USERNAME=your_email@gmail.com
SMTP_PASSWORD=your_app_password
SUPPORT_INBOX=rootai804@gmail.com
```

## Gmail App Password Setup Steps

1. **Enable 2-Step Verification**
   - Go to [Google Account Security](https://myaccount.google.com/security)
   - Click "2-Step Verification" and enable it

2. **Generate App Password**
   - Go back to Security settings
   - Click "App passwords" (under 2-Step Verification)
   - Select "Mail" as the app
   - Select "Other (Custom name)" as device
   - Enter name: "Cafe Support API"
   - Click "Generate"
   - **Copy the 16-character password** (it will look like: `abcd efgh ijkl mnop`)

3. **Add to .env file**
   ```env
   GMAIL_USER=your_email@gmail.com
   GMAIL_APP_PASSWORD=abcdefghijklmnop
   ```
   ⚠️ **Important**: Remove spaces from the app password when adding to .env

4. **Restart your backend server**
   ```bash
   npm run dev
   ```

## Testing

### Using Postman

1. **URL**: `POST http://192.168.1.6:4000/api/support/send-mail`
2. **Headers**: `Content-Type: application/json`
3. **Body** (JSON):
   ```json
   {
     "firstName": "John",
     "lastName": "Doe",
     "email": "john@example.com",
     "phone": "+1234567890",
     "issue": "Payment and billing related query",
     "details": "I was charged twice for my order."
   }
   ```

### Expected Response

**Success:**
```json
{
  "success": true,
  "message": "Mail sent successfully"
}
```

**Error (if email not configured):**
```json
{
  "success": false,
  "message": "Email service is not configured on the server"
}
```

## Troubleshooting

### "Email service is not configured on the server"

**Solution**: Add email configuration to your `.env` file:
- Either `GMAIL_USER` + `GMAIL_APP_PASSWORD`
- Or `SMTP_HOST` + `SMTP_USERNAME` + `SMTP_PASSWORD`

### "Network request failed" on mobile

1. **Check backend is running**: `http://192.168.1.6:4000/api/health`
2. **Verify IP address**: Make sure `192.168.1.6` is your computer's current IP
3. **Check firewall**: Allow port 4000 in Windows Firewall
4. **Same WiFi**: Phone and computer must be on same network

### Email not sending

1. **Check .env file**: Make sure variables are set correctly
2. **Restart server**: After changing .env, restart the backend
3. **Check app password**: Make sure it's the 16-character app password, not your regular password
4. **Check console**: Look for error messages in backend console

## Environment Variables Summary

| Variable | Required | Description |
|----------|----------|-------------|
| `GMAIL_USER` | Optional* | Gmail email address |
| `GMAIL_APP_PASSWORD` | Optional* | Gmail app password (16 chars) |
| `SMTP_HOST` | Optional* | SMTP server hostname |
| `SMTP_PORT` | Optional | SMTP port (default: 587) |
| `SMTP_USERNAME` | Optional* | SMTP username/email |
| `SMTP_PASSWORD` | Optional* | SMTP password/app password |
| `SUPPORT_INBOX` | Optional | Recipient email (default: rootai804@gmail.com) |

*At least one set (Gmail or SMTP) must be configured.

