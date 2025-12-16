// Simple script to create placeholder assets
// Run: node generate-assets.js

const fs = require('fs');
const path = require('path');

const assetsDir = path.join(__dirname, 'assets');

// Create assets directory if it doesn't exist
if (!fs.existsSync(assetsDir)) {
  fs.mkdirSync(assetsDir, { recursive: true });
}

console.log('⚠️  Placeholder assets need to be created manually.');
console.log('📝 Please create the following files in the assets/ directory:');
console.log('   - icon.png (1024x1024px)');
console.log('   - splash.png (1284x2778px)');
console.log('   - adaptive-icon.png (1024x1024px)');
console.log('   - favicon.png (48x48px)');
console.log('   - notification-icon.png (96x96px)');
console.log('');
console.log('💡 You can use any image editor or online tool to create these.');
console.log('💡 For now, you can use Expo\'s default assets by running:');
console.log('   npx expo install expo-asset');
console.log('');
console.log('✅ Assets directory created at:', assetsDir);

