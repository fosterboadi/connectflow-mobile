import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { apiClient } from '../api';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export type NotificationPermissionState = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (Platform.OS === 'web') return 'unsupported';
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return 'granted';
  if (current.canAskAgain === false) return 'denied';
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted ? 'granted' : 'denied';
}

export async function getNotificationPermission(): Promise<NotificationPermissionState> {
  if (Platform.OS === 'web') return 'unsupported';
  const permission = await Notifications.getPermissionsAsync();
  if (permission.granted) return 'granted';
  return permission.canAskAgain === false ? 'denied' : 'undetermined';
}

export function configureNotificationHandling(): void {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: false,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

const REGISTRATION_KEY = 'connectflow.push.registration';

type Registration = { userId: string; token: string };

async function getRegistration(): Promise<Registration | null> {
  if (Platform.OS === 'web') return null;
  const saved = await SecureStore.getItemAsync(REGISTRATION_KEY);
  if (!saved) return null;
  try { return JSON.parse(saved) as Registration; } catch { return null; }
}

export async function activityPushEnabled(userId: string): Promise<boolean> {
  return (await getRegistration())?.userId === userId && await getNotificationPermission() === 'granted';
}

export async function enableActivityPush(userId: string): Promise<void> {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') throw new Error('Push is available in the native app.');
  const platform = Platform.OS;
  if (platform === 'android') await Notifications.setNotificationChannelAsync('activity', {
    name: 'ConnectFlow activity', importance: Notifications.AndroidImportance.DEFAULT,
  });
  const permission = await requestNotificationPermission();
  if (permission !== 'granted') throw new Error('Allow ConnectFlow notifications in your device settings.');
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (typeof projectId !== 'string') throw new Error('This build is missing its Expo push project configuration.');
  const previous = await getRegistration();
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await apiClient.put('users/push-device/', { token, platform });
  await SecureStore.setItemAsync(REGISTRATION_KEY, JSON.stringify({ userId, token }));
  if (previous?.userId === userId && previous.token !== token) {
    await apiClient.delete('users/push-device/', { body: { token: previous.token } });
  }
}

export async function disableActivityPush(userId: string): Promise<void> {
  const registration = await getRegistration();
  if (!registration || registration.userId !== userId) return;
  await apiClient.delete('users/push-device/', { body: { token: registration.token } });
  await SecureStore.deleteItemAsync(REGISTRATION_KEY);
}
