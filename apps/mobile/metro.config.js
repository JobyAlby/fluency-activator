const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const existing = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(existing) ? existing : [existing].filter(Boolean)),
  /[\\/](?:\.verification|\.npm-cache|\.next)[\\/]/,
];

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (
    (moduleName === './index.js' || moduleName === './index') &&
    path.resolve(path.dirname(context.originModulePath)) !== path.resolve(__dirname)
  ) {
    return { type: 'sourceFile', filePath: path.join(__dirname, 'index.js') };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
