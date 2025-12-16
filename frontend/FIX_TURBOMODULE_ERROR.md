# Fix TurboModuleRegistry 'PlatformConstants' Error

## 🔴 The Error:
```
TurboModuleRegistry.getEnforcing(...): 'PlatformConstants' could not be found.
```

## ✅ Complete Fix Steps:

### Step 1: Clean Everything
```powershell
cd frontend

# Remove all build artifacts and caches
Remove-Item -Recurse -Force node_modules -ErrorAction SilentlyContinue
Remove-Item -Force package-lock.json -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force .expo -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force .metro-health-check* -ErrorAction SilentlyContinue

# Clear all caches
npm cache clean --force
npx expo start --clear
```

### Step 2: Reinstall Dependencies
```powershell
# Install with legacy peer deps
npm install --legacy-peer-deps

# Fix Expo dependencies to ensure compatibility
npx expo install --fix
```

### Step 3: Rebuild Native Modules (Important!)
```powershell
# For Expo Go - you need to rebuild the app
# Close Expo Go completely on your device
# Then restart:
npx expo start --clear

# Scan the QR code again with Expo Go
```

### Step 4: If Using Development Build
If you're using a development build (not Expo Go), you need to rebuild:
```powershell
# For iOS
npx expo prebuild --clean
npx expo run:ios

# For Android
npx expo prebuild --clean
npx expo run:android
```

## 🔍 Why This Happens:

1. **SDK Version Mismatch**: The native modules in Expo Go don't match your project's SDK version
2. **Cache Issues**: Old cached native modules from SDK 49
3. **Native Module Linking**: Native modules need to be properly linked after SDK upgrade

## ⚠️ Important Notes:

- **Expo Go Limitation**: Expo Go only supports the latest SDK version. If your Expo Go app is SDK 54, your project MUST be SDK 54
- **Development Build**: For more control, consider creating a development build with `eas build`
- **Clear Cache**: Always use `--clear` flag when restarting after major changes

## 🚀 Alternative: Use Development Build

If Expo Go continues to have issues, create a development build:

```powershell
# Install EAS CLI
npm install -g eas-cli

# Login to Expo
eas login

# Configure project
eas build:configure

# Build for your device
eas build --profile development --platform ios
# or
eas build --profile development --platform android
```

## ✅ Verification:

After fixing, verify:
1. App loads without TurboModuleRegistry errors
2. Native features (location, notifications) work
3. No red screen errors

