const { existsSync } = require('node:fs');
const { resolve } = require('node:path');

module.exports = ({ config }) => {
  const simulatorSlug = process.env.STELLARDO_SIMULATOR_SLUG;
  if (process.env.EXPO_PUBLIC_STELLARDO_PREVIEW === 'true') {
    return simulatorSlug ? { ...config, slug: simulatorSlug } : config;
  }
  const googleServicesFile = './google-services.json';
  if (existsSync(resolve(__dirname, googleServicesFile))) {
    return { ...config, android: { ...config.android, googleServicesFile } };
  }
  return config;
};
