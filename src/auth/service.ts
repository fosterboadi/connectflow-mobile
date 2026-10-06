import { apiClient } from '../api';
import { getFirebaseAuth } from './firebase';
import type { User } from '../types/api';
import { authStorage } from './storage';
import { createUserWithEmailAndPassword, onIdTokenChanged, reload, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type User as FirebaseUser } from 'firebase/auth';

export type AuthSession = { token: string; user: User };

export const authService = {
  async login(email: string, password: string): Promise<AuthSession> {
    const credential = await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
    const token = await credential.user.getIdToken();
    await authStorage.setToken(token);
    const user = await apiClient.get<User>('users/me/');
    return { token, user };
  },

  getCurrentUser(): Promise<User> {
    return apiClient.get<User>('users/me/');
  },

  async register(email: string, password: string): Promise<void> {
    const credential = await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
    await sendEmailVerification(credential.user);
  },

  resendVerification(): Promise<void> {
    const user = getFirebaseAuth().currentUser;
    if (!user) throw new Error('You must be signed in to resend verification.');
    return sendEmailVerification(user);
  },

  async refreshVerification(): Promise<boolean> {
    const user = getFirebaseAuth().currentUser;
    if (!user) return false;
    await reload(user);
    return getFirebaseAuth().currentUser?.emailVerified ?? false;
  },

  sendPasswordReset(email: string): Promise<void> {
    return sendPasswordResetEmail(getFirebaseAuth(), email);
  },

  refreshToken(): Promise<string | null> {
    const user = getFirebaseAuth().currentUser;
    return user ? user.getIdToken(true) : Promise.resolve(null);
  },

  async logout(): Promise<void> {
    try {
      await signOut(getFirebaseAuth());
    } finally {
      await authStorage.clearToken();
    }
  },

  clearSession(): Promise<void> {
    return authStorage.clearToken();
  },

  observeTokenChanges(callback: (user: FirebaseUser | null) => void): () => void {
    return onIdTokenChanged(getFirebaseAuth(), callback);
  },
};
