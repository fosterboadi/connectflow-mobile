import Constants from 'expo-constants';

type ExpoExtra = {
  apiUrl?: string;
  apiPrefix?: string;
  wsUrl?: string;
  apiTimeoutMs?: number;
};

const extra = (Constants.expoConfig?.extra ?? {}) as ExpoExtra;

function configuredUrl(value: string | undefined): string {
  return value?.replace(/\/+$/, '') ?? '';
}

function timeout(value: string | undefined): number {
  const parsed = Number(value ?? extra.apiTimeoutMs ?? 10000);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 10000;
}

export const env = {
  apiUrl: configuredUrl(process.env.EXPO_PUBLIC_API_URL ?? extra.apiUrl),
  apiPrefix: (process.env.EXPO_PUBLIC_API_PREFIX ?? extra.apiPrefix ?? '/api/v1').replace(/^\/?/, '/').replace(/\/+$/, ''),
  wsUrl: configuredUrl(process.env.EXPO_PUBLIC_WS_URL ?? extra.wsUrl),
  apiTimeoutMs: timeout(process.env.EXPO_PUBLIC_API_TIMEOUT_MS),
  firebase: {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
    messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
  },
} as const;
