const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const existing = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(existing) ? existing : [existing].filter(Boolean)),
  /[\\/](?:\.verification|\.npm-cache|\.next)[\\/]/,
];

module.exports = config;
