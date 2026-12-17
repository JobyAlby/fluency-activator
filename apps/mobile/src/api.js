const configuredUrl = process.env.EXPO_PUBLIC_API_URL;
const originPattern = /^https?:\/\/(?:[a-z0-9.-]+|\[[a-f0-9:.]+\])(?::\d{1,5})?\/?$/i;

let cookieProvider = null;

export function setAuthCookieProvider(provider) {
  cookieProvider = typeof provider === 'function' ? provider : null;
}

export function apiUrl(path) {
  if (!configuredUrl) {
    throw new Error('Set EXPO_PUBLIC_API_URL to connect the app to your practice server.');
  }
  if (!originPattern.test(configuredUrl)) {
    throw new Error('EXPO_PUBLIC_API_URL must be a server origin, including its scheme and port.');
  }
  return configuredUrl.replace(/\/$/, '') + path;
}

export function audioUrl(path) {
  if (/^\/audio\/[\w.-]+\.mp3(?:\?v=[\w.-]+)?$/i.test(path) ||
      /^\/api\/audio\/[a-f0-9]{64}\.mp3$/.test(path)) {
    return apiUrl(path);
  }
  if (/^https:\/\/(?:[a-z0-9.-]+|\[[a-f0-9:.]+\])(?::\d{1,5})?(?:[/?#][^\s]*)?$/i.test(path)) {
    return path;
  }
  throw new Error('The app received an invalid audio address.');
}

export async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const rawCookie = cookieProvider ? await cookieProvider() : '';
    const cookie = typeof rawCookie === 'string' ? rawCookie : '';
    const headers = {
      ...(options.headers || {}),
      ...(cookie ? { Cookie: cookie } : {}),
    };

    const response = await fetch(apiUrl(path), {
      ...options,
      headers,
      credentials: 'omit',
      signal: controller.signal,
    });

    if (response.status === 401) {
      throw new Error('Sign in to continue.');
    }
    if (response.status === 403) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload?.error?.message || 'Course enrollment is required to access this lesson.');
    }
    if (response.status === 409 || response.status === 503) {
      throw new Error('The WILL lesson is unavailable. Check that your server is running and the curriculum is loaded.');
    }
    if (!response.ok) {
      throw new Error('The practice server could not complete your request. Try again.');
    }
    return await response.json();
  } catch (error) {
    if (error.name === 'AbortError' || error instanceof TypeError) {
      throw new Error('Could not reach the practice server. Check your connection and try again.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
