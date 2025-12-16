# Quick Fix for npm SSL and Installation Errors

## ⚡ Quick Solution

Open PowerShell in the **cafe** directory (not frontend) and run:

```powershell
# Step 1: Configure npm to fix SSL issues
npm config set strict-ssl false
npm config set registry https://registry.npmjs.org/

# Step 2: Navigate to frontend and clean up
cd frontend
Remove-Item -Recurse -Force node_modules -ErrorAction SilentlyContinue
Remove-Item -Force package-lock.json -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force .expo -ErrorAction SilentlyContinue

# Step 3: Clear npm cache
npm cache clean --force

# Step 4: Install dependencies (use --legacy-peer-deps to avoid conflicts)
npm install --legacy-peer-deps

# Step 5: Fix Expo dependencies
npx expo install --fix

# Step 6: Start the app
npx expo start --clear
```

## 🔍 What Each Step Does:

1. **`npm config set strict-ssl false`** - Fixes SSL cipher errors
2. **`npm config set registry`** - Ensures using official npm registry
3. **`--legacy-peer-deps`** - Uses legacy peer dependency resolution (fixes version conflicts)
4. **`npx expo install --fix`** - Automatically fixes Expo SDK version mismatches

## 🚨 If npm install still fails:

### Option 1: Use Yarn instead
```powershell
# Install yarn globally
npm install -g yarn

# Use yarn
cd frontend
yarn install
yarn expo start --clear
```

### Option 2: Update Node.js
Make sure you're using Node.js 18+ LTS:
```powershell
node --version  # Should be v18.x.x or higher
```

### Option 3: Check your network/firewall
- SSL errors can be caused by corporate firewalls
- Try using a VPN if you're on a restricted network
- Temporarily disable antivirus if it's blocking npm

## ✅ Verify Installation:

After successful installation:
```powershell
npx expo --version  # Should show SDK 54
npm list expo        # Should show expo@54.x.x
```

## 📝 Notes:

- The `--legacy-peer-deps` flag is important for React Native projects
- Always use `npx expo install --fix` after npm install to ensure Expo packages are compatible
- If you see "PluginError" for expo-notifications, it means node_modules wasn't installed properly - run the steps again

