# API Configuration for Mobile Devices

## ⚠️ IMPORTANT: Network Setup Required

For physical mobile devices to connect to your backend server, you **MUST** use your computer's IP address instead of `localhost`.

## Step 1: Find Your Computer's IP Address

### Windows:
1. Open Command Prompt (CMD)
2. Run: `ipconfig`
3. Look for **"IPv4 Address"** under your active network adapter (usually Wi-Fi or Ethernet)
4. Example: `192.168.1.100`

### Mac/Linux:
1. Open Terminal
2. Run: `ifconfig` or `ip addr`
3. Look for **"inet"** address (not 127.0.0.1)
4. Example: `192.168.1.100`

## Step 2: Update API Configuration

1. Open `frontend/config/api.js`
2. Find this line: `const DEFAULT_IP_ADDRESS = '192.168.1.100';`
3. Replace `'192.168.1.100'` with your actual IP address
4. Save the file

## Step 3: Ensure Backend is Running

1. Make sure your backend server is running on port 4000
2. Check that your computer's firewall allows connections on port 4000
3. Ensure your phone and computer are on the **same WiFi network**

## Step 4: Test Connection

1. Restart your Expo app
2. Check the console logs - you should see: `✅ API Base URL initialized: http://YOUR_IP:4000/api`
3. Try logging in - if you see network errors, double-check:
   - IP address is correct
   - Backend server is running
   - Both devices are on same WiFi
   - Firewall is not blocking port 4000

## Alternative: Set IP Address Programmatically

You can also set the IP address from within the app by calling:
```javascript
import { setApiBaseURL } from './config/api';

// Set your IP address
await setApiBaseURL('http://192.168.1.100:4000/api');
```

## Common Issues

### "Network error" on physical device
- ✅ Check IP address is correct
- ✅ Ensure backend is running on port 4000
- ✅ Verify both devices are on same WiFi
- ✅ Check Windows Firewall settings

### Works on emulator but not physical device
- ✅ Emulator uses `10.0.2.2` automatically
- ✅ Physical device needs your computer's actual IP
- ✅ Update `DEFAULT_IP_ADDRESS` in `api.js`

### Connection timeout
- ✅ Increase timeout in `api.js` (currently 30 seconds)
- ✅ Check if backend server is actually running
- ✅ Verify port 4000 is not blocked

