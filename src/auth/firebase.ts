import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

import { env } from '../config';

let auth: ReturnType<typeof getAuth> | null = null;

export function getFirebaseAuth(): ReturnType<typeof getAuth> {
  if (auth) return auth;
  const firebaseConfig = env.firebase;
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.appId) {
    throw new Error('Firebase client configuration is incomplete. Check EXPO_PUBLIC_FIREBASE_* variables.');
  }
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  auth = getAuth(app);
  return auth;
}
