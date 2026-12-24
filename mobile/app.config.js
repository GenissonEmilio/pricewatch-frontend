module.exports = ({ config }) => {
  const owner = process.env.EXPO_PROJECT_OWNER?.trim();
  const slug = process.env.EXPO_PROJECT_SLUG?.trim();
  const projectId = process.env.EXPO_PROJECT_ID?.trim();
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON?.trim();

  const internalMock = process.env.EXPO_PUBLIC_API_TRANSPORT === 'internal-mock';

  return {
    ...config,
    ...(internalMock && { name: 'PriceWatch Simulado', scheme: 'pricewatch-mock' }),
    ...(owner && { owner }),
    ...(slug && { slug }),
    android: {
      ...config.android,
      ...(internalMock
        ? { package: 'com.pricewatch.mobile.mock' }
        : googleServicesFile && { googleServicesFile }),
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
