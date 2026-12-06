import { useEffect, useState } from 'react';
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RootNavigator } from './src/navigation/RootNavigator';
import type { AppStackParamList } from './src/navigation/types';
import { AuthProvider, useAuth } from './src/state/AuthContext';
import { theme } from './src/theme';
import { configureNotificationHandling } from './src/notifications';

configureNotificationHandling();
const navigation = createNavigationContainerRef<AppStackParamList>();

function PushActivityNavigation() {
  const response = Notifications.useLastNotificationResponse();
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    if (!isAuthenticated || user?.organization === null || !response || !navigation.isReady()) return;
    const { kind, notificationId } = response.notification.request.content.data;
    if (kind !== 'connectflow-activity' || typeof notificationId !== 'string') return;
    navigation.navigate('Notifications', { notificationId });
    void Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
  }, [isAuthenticated, response, user?.organization]);
  return null;
}

function AppNavigation() {
  const [ready, setReady] = useState(false);
  return <>
    <NavigationContainer ref={navigation} onReady={() => setReady(true)}>
      <RootNavigator />
    </NavigationContainer>
    {ready && Platform.OS !== 'web' ? <PushActivityNavigation /> : null}
    <StatusBar style={theme.statusBarStyle} />
  </>;
}

export default function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppNavigation />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
