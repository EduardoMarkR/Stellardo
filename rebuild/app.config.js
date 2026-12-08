module.exports = ({ config }) => {
  const simulatorSlug = process.env.STELLARDO_SIMULATOR_SLUG;
  if (process.env.EXPO_PUBLIC_STELLARDO_PREVIEW !== 'true' || !simulatorSlug) return config;
  return { ...config, slug: simulatorSlug };
};
