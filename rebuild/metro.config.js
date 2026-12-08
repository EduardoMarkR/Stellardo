const { getDefaultConfig } = require('expo/metro-config');
const { resolve } = require('node:path');

const config = getDefaultConfig(__dirname);
config.watchFolders = [...new Set([...config.watchFolders, resolve(__dirname, '..')])];
const defaults = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(defaults) ? defaults : defaults ? [defaults] : []),
  /[/\\]\.stellardo-tools[/\\]/,
  /[/\\]Stellardo[/\\]mobile[/\\]/,
  /[/\\]Stellardo[/\\]android[/\\](?:build|dist)[/\\]/,
];
module.exports = config;
