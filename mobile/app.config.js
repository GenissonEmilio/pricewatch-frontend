module.exports = ({ config }) => {
  const owner = process.env.EXPO_PROJECT_OWNER?.trim();
  const slug = process.env.EXPO_PROJECT_SLUG?.trim();
  const projectId = process.env.EXPO_PROJECT_ID?.trim();
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON?.trim();

  return {
    ...config,
    ...(owner && { owner }),
    ...(slug && { slug }),
    android: {
      ...config.android,
      ...(googleServicesFile && { googleServicesFile }),
    },
    extra: {
      ...config.extra,
      eas: {
        ...config.extra?.eas,
        ...(projectId && { projectId }),
      },
    },
  };
};
