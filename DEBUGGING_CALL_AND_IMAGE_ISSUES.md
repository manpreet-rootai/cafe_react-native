# Debugging Call and Image Display Issues

## Overview
Enhanced logging has been added to diagnose why call functionality and profile images are not working in chat screens.

## Changes Made

### 1. **SafeImage Component** (`frontend/components/SafeImage.js`)
**Issue:** Images not displaying in chat headers
**Solution:** Added comprehensive logging to track image loading flow

**Logs Added:**
- 🖼️ `SafeImage normalized` - Shows raw URI, normalized URI, and validity check
- ✅ `SafeImage loaded successfully` - Confirms image loaded
- ⏳ `SafeImage loading` - Shows when image starts loading
- ❌ `SafeImage load error` - Captures error details and URI if loading fails
- 🖼️ `SafeImage showing placeholder` - Logs when placeholder is shown due to error

**What to Check:**
- Look for "🖼️ SafeImage normalized" logs to see if URI is being formatted correctly
- Check if images show "❌ SafeImage load error" (network issue, invalid URI, etc.)
- Verify that the normalized URI includes the correct baseURL (should be http://192.168.1.4:4000)

### 2. **User Chat Screen** (`frontend/screens/user/ChatScreen.js`)
**Issue:** Call functionality not working from user side
**Solution:** Added logging and phone number formatting

**Logs Added:**
- 📞 `ChatScreen params` - Shows all route parameters on component mount
- 📞 `handleCall triggered` - Confirms call button was pressed
- 📱 `Phone URL` - Shows formatted phone number for dialing
- 📱 `Opening dialer with` - Confirms Linking.openURL is being called
- ❌ `Call failed` - Error details if call initiation fails

**Changes:**
- Phone numbers now cleaned to remove spaces/special chars: `"123-456-7890"` → `"1234567890"`
- More detailed Alert message showing what will be called

### 3. **Delivery Chat Screen** (`frontend/screens/delivery/ChatScreen.js`)
**Issue:** Call functionality not working from delivery partner side
**Solution:** Added logging and phone number formatting (mirrored from User Chat)

**Logs Added:**
- 📞 `DeliveryChatScreen params` - Shows route parameters on mount
- 📞 `handleCallCustomer triggered` - Confirms call button was pressed
- 📱 `Phone URL` - Shows formatted phone number
- ⚠️ `No customer phone number available` - If phone is missing
- ❌ `Call failed` - Error details if call initiation fails

### 4. **Driver Tracking Screen** (`frontend/screens/delivery/DriverTrackingScreen.js`)
**Issue:** Customer phone not being passed to Chat navigation
**Solution:** Already fixed in previous update; added logging

**Logs Added:**
- 💬 `Opening chat with customer` - Shows all parameters being sent to Chat screen

### 5. **Order Tracking Screen** (`frontend/screens/user/OrderTrackingScreen.js`)
**Issue:** Partner phone may not be extracted correctly
**Solution:** Added logging to track parameter extraction

**Logs Added:**
- 💬 `Opening chat with delivery partner` - Shows all parameters being sent to Chat screen

## Debugging Steps

### For Call Issues:
1. **Open console logs** in your Expo app or terminal running the dev server
2. **Tap message icon** on a delivery partner/customer
3. **Look for logs:**
   - 💬 "Opening chat with..." - Confirms chat is opening with parameters
   - 📞 "ChatScreen params" or "DeliveryChatScreen params" - Verify phone number exists
   - **If no phone number:** Problem is upstream (not being passed from OrderTracking/DriverTracking)
   - **If phone exists:** Tap call button
   - 📞 "handleCall triggered" - Should see this when you tap
   - 📱 "Phone URL" - Shows formatted number being dialed
   - 📱 "Opening dialer with" - Should see if call is initiated

4. **If you still don't see the dialer:**
   - Check for ❌ "Call failed" error logs
   - On Android: May need permission in AndroidManifest.xml: `<uses-permission android:name="android.permission.CALL_PHONE" />`
   - On iOS: May need to ask for permission when first calling

### For Image Issues:
1. **Open console logs** in your Expo app
2. **Tap message icon** to open chat
3. **Look for logs:**
   - 💬 "Opening chat with..." - Verify image URI is being passed
   - 🖼️ "SafeImage normalized" - Check if URI is formatted correctly
   
4. **If image URI is null/undefined:**
   - Problem is upstream (profilePicture not being sent)
   - Check `assignedPartner.profilePicture` or `customerObject.profilePicture` in OrderTracking/DriverTracking
   - May need to fetch full user object from API

5. **If image URI looks correct but image doesn't load:**
   - Check for ❌ "SafeImage load error" logs
   - Verify the URL is reachable: Try opening URL in web browser
   - Check if image file exists at backend: `uploads/profile/[filename]`
   - May need to check CORS settings in backend

## Expected Log Output Examples

### Successful Call Scenario:
```
💬 Opening chat with delivery partner: { partnerName: "John", partnerPhone: "+1234567890", ... }
📞 ChatScreen params: { orderId: "...", partnerName: "John", partnerPhone: "+1234567890", ... }
📞 handleCall triggered. Phone: +1234567890
📱 Phone URL: tel:1234567890
📱 Opening dialer with: tel:1234567890
✅ Phone dialer opens
```

### Successful Image Scenario:
```
💬 Opening chat with delivery partner: { partnerImage: "uploads/profile/avatar.jpg", ... }
🖼️ SafeImage normalized: { 
  raw: "uploads/profile/avatar.jpg", 
  normalized: "http://192.168.1.4:4000/uploads/profile/avatar.jpg", 
  isValid: true 
}
⏳ SafeImage loading: http://192.168.1.4:4000/uploads/profile/avatar.jpg
✅ SafeImage loaded successfully: http://192.168.1.4:4000/uploads/profile/avatar.jpg
✅ Image displays in chat header
```

### Problem Scenario (Missing Phone):
```
💬 Opening chat with delivery partner: { partnerName: "John", partnerPhone: null, ... }
📞 ChatScreen params: { ..., partnerPhone: null, ... }
📞 handleCall triggered. Phone: null
⚠️ No phone number available for call
(No dialer opens)
```

### Problem Scenario (Bad Image URL):
```
🖼️ SafeImage normalized: { 
  raw: "invalid/path", 
  normalized: "http://192.168.1.4:4000/invalid/path", 
  isValid: true 
}
⏳ SafeImage loading: http://192.168.1.4:4000/invalid/path
❌ SafeImage load error: Network request failed URI: http://192.168.1.4:4000/invalid/path
🖼️ SafeImage showing placeholder. Error: true
✅ Placeholder icon shown instead of image
```

## Next Steps After Debugging

1. **If phone numbers aren't being passed:**
   - Check OrderTrackingScreen/DriverTrackingScreen data fetch
   - Verify assignedPartner/customerDetails has phone field
   - May need to add phone to API response

2. **If call opens but wrong number:**
   - Phone number formatting may need adjustment
   - Some countries use different formats (country codes, extensions, etc.)

3. **If images still don't load:**
   - Check that image files exist in backend `uploads/profile/` directory
   - Verify image ownership - upload endpoint may strip unauthorized uploads
   - May need to query full user object from API instead of partial data

4. **Platform-specific issues:**
   - **Android:** May need `CALL_PHONE` permission
   - **iOS:** May need to request permission first time
   - **Web:** Linking.openURL may not work - would need to handle differently
