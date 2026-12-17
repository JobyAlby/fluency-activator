import { createAuthClient } from 'better-auth/react';
import { expoClient } from '@better-auth/expo/client';
import * as SecureStore from 'expo-secure-store';
import { apiUrl, setAuthCookieProvider } from './api';

const baseURL = (() => {
  try {
    return apiUrl('');
  } catch {
    return 'http://127.0.0.1:3000';
  }
})();

export const authClient = createAuthClient({
  baseURL,
  plugins: [
    expoClient({
      scheme: 'fluency-activator',
      storagePrefix: 'fluency_activator',
      storage: SecureStore,
    }),
  ],
});

setAuthCookieProvider(() => authClient.getCookie());
