type ApiConfig =
  | { status: 'missing' }
  | { status: 'invalid' }
  | { status: 'ready'; baseUrl: string };

export function parseApiConfig(value: string | undefined): ApiConfig {
  const candidate = value?.trim();
  if (!candidate) return { status: 'missing' };
  if (!/^https?:\/\//i.test(candidate)) return { status: 'invalid' };

  try {
    const url = new URL(candidate);
    if (url.username || url.password || url.search || url.hash) {
      return { status: 'invalid' };
    }

    return { status: 'ready', baseUrl: url.href.replace(/\/+$/, '') };
  } catch {
    return { status: 'invalid' };
  }
}

export const apiConfig = parseApiConfig(process.env.EXPO_PUBLIC_API_URL);