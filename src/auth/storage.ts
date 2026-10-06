import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'connectflow.auth.token';
let webToken: string | null = null;

export const authStorage = {
  getToken(): Promise<string | null> {
    if (Platform.OS === 'web') return Promise.resolve(webToken);
    return SecureStore.getItemAsync(TOKEN_KEY);
  },

  setToken(token: string): Promise<void> {
    if (Platform.OS === 'web') {
      webToken = token;
      return Promise.resolve();
    }
    return SecureStore.setItemAsync(TOKEN_KEY, token);
  },

  clearToken(): Promise<void> {
    if (Platform.OS === 'web') {
      webToken = null;
      return Promise.resolve();
    }
    return SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};
