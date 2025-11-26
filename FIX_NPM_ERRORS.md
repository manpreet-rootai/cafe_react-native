# Fix npm SSL and Installation Errors

## Quick Fix (PowerShell)

Run these commands in the `frontend` directory:

```powershell
# Navigate to frontend
cd frontend

# Configure npm to fix SSL issues
npm config set strict-ssl false
npm config set registry https://registry.npmjs.org/

# Clean everything
Remove-Item -Recurse -Force node_modules -ErrorAction SilentlyContinue
Remove-Item -Force package-lock.json -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force .expo -ErrorAction SilentlyContinue

# Clear cache
npm cache clean --force

# Install with legacy peer deps (fixes dependency conflicts)
npm install --legacy-peer-deps

# Fix Expo dependencies
npx expo install --fix

# Start with cleared cache
npx expo start --clear
```

## Or Use the Fix Script

```powershell
cd frontend
.\fix-install.ps1
```

## Alternative: Use Yarn

If npm continues to fail:

```powershell
# Install yarn globally
npm install -g yarn

# Use yarn instead
cd frontend
yarn install
yarn expo start --clear
```

## What These Commands Do:

1. **`npm config set strict-ssl false`** - Disables strict SSL checking (fixes SSL cipher errors)
2. **`npm config set registry`** - Ensures using official npm registry
3. **`--legacy-peer-deps`** - Uses npm's legacy peer dependency resolution (fixes conflicts)
4. **`npx expo install --fix`** - Fixes any Expo SDK version mismatches

## If Issues Persist:

1. **Update Node.js**: Make sure you're using Node.js 18+ LTS
2. **Check Antivirus**: Some antivirus software blocks npm. Try temporarily disabling it
3. **Use VPN**: If you're behind a corporate firewall, try using a VPN
4. **Try Different Network**: SSL errors can be network-related

## Verify Installation:

After installation, verify:
```powershell
npx expo --version  # Should show SDK 54
npm list expo        # Should show expo@54.x.x
```

