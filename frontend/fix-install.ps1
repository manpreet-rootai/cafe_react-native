# Fix Installation Script for Windows PowerShell
# Run this script from the frontend directory

Write-Host "🔧 Fixing npm SSL and installation issues..." -ForegroundColor Cyan

# Configure npm to handle SSL issues
Write-Host "`n1. Configuring npm settings..." -ForegroundColor Yellow
npm config set strict-ssl false
npm config set registry https://registry.npmjs.org/
npm config set fetch-retries 3
npm config set fetch-retry-mintimeout 20000
npm config set fetch-retry-maxtimeout 120000

# Clean up old files
Write-Host "`n2. Cleaning up old files..." -ForegroundColor Yellow
if (Test-Path node_modules) {
    Write-Host "   Removing node_modules..." -ForegroundColor Gray
    Remove-Item -Recurse -Force node_modules
}
if (Test-Path package-lock.json) {
    Write-Host "   Removing package-lock.json..." -ForegroundColor Gray
    Remove-Item -Force package-lock.json
}
if (Test-Path .expo) {
    Write-Host "   Removing .expo..." -ForegroundColor Gray
    Remove-Item -Recurse -Force .expo
}
if (Test-Path .metro-health-check*) {
    Write-Host "   Removing Metro cache..." -ForegroundColor Gray
    Remove-Item -Recurse -Force .metro-health-check*
}

# Clear npm cache
Write-Host "`n3. Clearing npm cache..." -ForegroundColor Yellow
npm cache clean --force

# Install dependencies with legacy peer deps to avoid conflicts
Write-Host "`n4. Installing dependencies (this may take a while)..." -ForegroundColor Yellow
npm install --legacy-peer-deps --verbose

if ($LASTEXITCODE -eq 0) {
    Write-Host "`n✅ Installation successful!" -ForegroundColor Green
    Write-Host "`n5. Fixing Expo dependencies..." -ForegroundColor Yellow
    npx expo install --fix
    
    Write-Host "`n✅ All done! You can now run: npx expo start --clear" -ForegroundColor Green
} else {
    Write-Host "`n❌ Installation failed. Trying alternative method..." -ForegroundColor Red
    Write-Host "`nTrying with yarn..." -ForegroundColor Yellow
    npm install -g yarn
    yarn install
}

