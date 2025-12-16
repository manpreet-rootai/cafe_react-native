const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Ignore problematic paths in node_modules
config.watchFolders = [__dirname];

// Block problematic paths that cause watch errors
config.resolver = {
  ...config.resolver,
  blockList: [
    /.*\/node_modules\/.*\/\.github\/.*/,
    /.*\/\.zod-to-json-schema-.*\/\.github\/.*/,
  ],
};

// Exclude problematic directories from watching
config.watcher = {
  ...config.watcher,
  additionalExts: ['cjs', 'mjs'],
  healthCheck: {
    enabled: true,
  },
};

module.exports = config;

