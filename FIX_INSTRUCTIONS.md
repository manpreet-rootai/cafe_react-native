# Fix Instructions for Metro Bundler and Expo SDK Issues

## Steps to Fix:

### 1. Clean and Reinstall Dependencies

```bash
cd frontend

# Remove node_modules and lock files
rm -rf node_modules
rm -rf package-lock.json
rm -rf .expo
rm -rf .metro-health-check*

# Clear npm cache
npm cache clean --force

# Reinstall dependencies
npm install

# Install Expo CLI globally if not already installed
npm install -g expo-cli

# Install compatible versions
npx expo install --fix
```

### 2. Clear Metro Bundler Cache

```bash
# Stop any running Metro bundler
# Then clear cache and restart
npx expo start --clear
```

### 3. For Windows (PowerShell):

```powershell
cd frontend

# Remove node_modules and lock files
Remove-Item -Recurse -Force node_modules
Remove-Item -Force package-lock.json
Remove-Item -Recurse -Force .expo
Remove-Item -Recurse -Force .metro-health-check*

# Clear npm cache
npm cache clean --force

# Reinstall dependencies
npm install

# Install compatible versions
npx expo install --fix

# Start with cleared cache
npx expo start --clear
```

### 4. If Issues Persist:

1. **Delete the problematic folder manually:**
   - Navigate to `frontend/node_modules/.zod-to-json-schema-Or9RPKXP/`
   - Delete the `.github` folder if it exists (it shouldn't)

2. **Reset Watchman (if installed):**
   ```bash
   watchman watch-del-all
   ```

3. **Try alternative Metro config:**
   - The `.metro.config.js` file has been created to ignore problematic paths
   - If issues persist, you can try removing `node_modules` and reinstalling

### 5. Verify Installation:

After reinstalling, verify the Expo SDK version:
```bash
npx expo --version
```

You should see SDK 54.0.0 or higher.

### 6. Start the App:

```bash
npx expo start --clear
```

Then scan the QR code with Expo Go (SDK 54) on your device.

## What Was Fixed:

1. ✅ Upgraded Expo SDK from 49 to 54
2. ✅ Updated all Expo packages to SDK 54 compatible versions
3. ✅ Updated React Native to 0.76.5
4. ✅ Updated React to 18.3.1
5. ✅ Created `.metro.config.js` to ignore problematic paths
6. ✅ Created `.watchmanconfig` for Watchman
7. ✅ Updated `.gitignore` to exclude problematic files
8. ✅ Added iOS location permissions to `app.json`

## Notes:

- The Metro bundler error was caused by a corrupted node_modules folder
- The SDK mismatch was because Expo Go app was updated to SDK 54, but the project was still on SDK 49
- All dependencies have been updated to be compatible with SDK 54

