import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Pressable, Text } from 'react-native';

import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { PlaceholderScreen } from '../screens/PlaceholderScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { ConversationsScreen } from '../screens/ConversationsScreen';
import { ConversationDetailScreen } from '../screens/ConversationDetailScreen';
import { ChannelInfoScreen } from '../screens/ChannelInfoScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { FeatureListScreen } from '../screens/FeatureListScreen';
import { ProjectDetailScreen } from '../screens/ProjectDetailScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { useAuth } from '../state/AuthContext';
import { theme } from '../theme';
import type { AppStackParamList, AuthStackParamList } from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const AppStack = createNativeStackNavigator<AppStackParamList>();

function AuthNavigator(): React.JSX.Element {
  return (
    <AuthStack.Navigator>
      <AuthStack.Screen name="Login" component={LoginScreen} options={{ title: 'Sign in' }} />
      <AuthStack.Screen name="Register" component={RegisterScreen} options={{ title: 'Create account' }} />
    </AuthStack.Navigator>
  );
}

function AppNavigator(): React.JSX.Element {
  return (
    <AppStack.Navigator>
      <AppStack.Screen name="Home" component={HomeScreen} options={({ navigation }) => ({ title: 'Workspace', headerRight: () => <Pressable accessibilityLabel="Open settings" accessibilityRole="button" onPress={() => navigation.navigate('Settings')}><Text style={{ color: theme.colors.primary, fontSize: 22 }}>⚙</Text></Pressable> })} />
      <AppStack.Screen name="FeatureList" component={FeatureListScreen} options={({ route }) => ({ title: route.params.featureKey })} />
      <AppStack.Screen name="ProjectDetail" component={ProjectDetailScreen} options={({ route }) => ({ title: route.params.title })} />
      <AppStack.Screen name="Conversations" component={ConversationsScreen} options={{ title: 'Conversations' }} />
      <AppStack.Screen name="ConversationDetail" component={ConversationDetailScreen} options={({ route }) => ({ title: route.params.title })} />
      <AppStack.Screen name="ChannelInfo" component={ChannelInfoScreen} options={{ title: 'Chat info' }} />
      <AppStack.Screen name="Notifications" component={NotificationsScreen} />
      <AppStack.Screen name="Profile">
        {() => <ProfileScreen />}
      </AppStack.Screen>
      <AppStack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
    </AppStack.Navigator>
  );
}

export function RootNavigator(): React.JSX.Element {
  const { isAuthenticated, isRestoring } = useAuth();
  if (isRestoring) return <PlaceholderScreen title="Restoring your session..." />;
  return isAuthenticated ? <AppNavigator /> : <AuthNavigator />;
}
