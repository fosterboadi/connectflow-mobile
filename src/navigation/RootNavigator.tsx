import Feather from '@expo/vector-icons/Feather';
import { Platform, Pressable } from 'react-native';
import { CommonActions, StackActions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { featureCatalog } from '../features/catalog';
import { WorkspaceNavigation } from './WorkspaceNavigation';

import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { PlaceholderScreen } from '../screens/PlaceholderScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { ConversationsScreen } from '../screens/ConversationsScreen';
import { NativeCallScreen } from '../screens/NativeCallScreen';
import { ConversationDetailScreen } from '../screens/ConversationDetailScreen';
import { ChannelInfoScreen } from '../screens/ChannelInfoScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { WorkspaceSetupScreen, JoinProjectScreen } from '../screens/WorkspaceSetupScreen';
import { ForwardMessageScreen } from '../screens/ForwardMessageScreen';
import { StartDirectScreen } from '../screens/StartDirectScreen';
import { CreateTicketScreen } from '../screens/CreateTicketScreen';
import { MemberDirectoryScreen } from '../screens/MemberDirectoryScreen';
import { WorkspaceSearchScreen, MemberProfileScreen } from '../screens/WorkspaceSearchScreen';
import { BookingsScreen } from '../screens/BookingsScreen';
import { TimeOffScreen } from '../screens/TimeOffScreen';
import { EditWorkspaceFormScreen } from '../screens/EditWorkspaceFormScreen';
import { WorkspaceFormScreen } from '../screens/WorkspaceFormScreen';
import { PerformanceScreen } from '../screens/PerformanceScreen';
import { DocumentsScreen, DocumentDetailsScreen } from '../screens/DocumentsScreen';
import { ProjectAnalyticsScreen, ProjectGovernanceScreen } from '../screens/ProjectGovernanceScreen';
import { ProjectFilesScreen } from '../screens/ProjectFilesScreen';
import { ProjectMembershipScreen } from '../screens/ProjectMembershipScreen';
import { ProjectMeetingsScreen } from '../screens/ProjectMeetingsScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { FeatureListScreen } from '../screens/FeatureListScreen';
import { ProjectDetailScreen } from '../screens/ProjectDetailScreen';
import { AdministrationScreen } from '../screens/AdministrationScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { FavoriteChannelsProvider } from '../state/FavoriteChannels';
import { useAuth } from '../state/AuthContext';
import { theme } from '../theme';
import type { AppStackParamList, AuthStackParamList } from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const AppStack = createNativeStackNavigator<AppStackParamList>();

function releaseWebFocus(): void {
  if (Platform.OS === 'web' && document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function webBackButton(goBack: () => void) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => { releaseWebFocus(); goBack(); }}
      style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Feather name="arrow-left" color={theme.colors.ink} size={21} />
    </Pressable>
  );
}

const webScreenOptions = Platform.OS === 'web' ? {
  headerBackVisible: false,
} : {};

function AuthNavigator(): React.JSX.Element {
  return (
    <AuthStack.Navigator
      screenListeners={{ blur: releaseWebFocus }}
      screenOptions={({ navigation }) => ({
        ...webScreenOptions,
        headerLeft: Platform.OS === 'web' && navigation.canGoBack() ? () => webBackButton(navigation.goBack) : undefined,
        headerStyle: { backgroundColor: theme.colors.background }, headerTintColor: theme.colors.ink, headerShadowVisible: false,
      })}
    >
      <AuthStack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      <AuthStack.Screen name="Register" component={RegisterScreen} options={{ title: 'Create account' }} />
    </AuthStack.Navigator>
  );
}

function AppNavigator(): React.JSX.Element {
  return (
    <AppStack.Navigator
      initialRouteName="Conversations"
      screenListeners={{ blur: releaseWebFocus }}
      screenOptions={({ navigation }) => ({
        ...webScreenOptions,
        headerLeft: Platform.OS === 'web' && navigation.canGoBack() ? () => webBackButton(navigation.goBack) : undefined,
        headerStyle: { backgroundColor: theme.colors.surface }, headerTintColor: theme.colors.ink,
        headerTitleStyle: { fontWeight: '700' }, headerShadowVisible: false, contentStyle: { backgroundColor: theme.colors.background },
      })}
      screenLayout={({ children, navigation, route }) => (
        <WorkspaceNavigation
          onNavigate={(target) => navigation.dispatch(CommonActions.navigate(target))}
          onOpenChannel={(channelId, title) => {
            if (route.name === 'ConversationDetail' && route.params.channelId !== channelId) {
              navigation.dispatch(StackActions.replace('ConversationDetail', { channelId, title }));
            }
          }}
          channelId={route.name === 'ConversationDetail' ? route.params.channelId : undefined}
          route={route.name}
        >{children}</WorkspaceNavigation>
      )}
    >
      <AppStack.Screen name="Conversations" component={ConversationsScreen} options={{ headerShown: false }} />
      <AppStack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
      <AppStack.Screen name="CreateTicket" component={CreateTicketScreen} options={{ title: 'New support ticket' }} />
      <AppStack.Screen name="ForwardMessage" component={ForwardMessageScreen} options={{ title: 'Forward message' }} />
      <AppStack.Screen name="StartDirect" component={StartDirectScreen} options={{ title: 'New direct message' }} />
      <AppStack.Screen name="MemberDirectory" component={MemberDirectoryScreen} options={{ title: 'Member directory' }} />
      <AppStack.Screen name="WorkspaceSearch" component={WorkspaceSearchScreen} options={{ title: 'Search workspace' }} />
      <AppStack.Screen name="MemberProfile" component={MemberProfileScreen} options={{ title: 'Member profile' }} />
      <AppStack.Screen name="Bookings" component={BookingsScreen} options={{ title: 'Resource bookings' }} />
      <AppStack.Screen name="TimeOff" component={TimeOffScreen} options={{ title: 'Time off' }} />
      <AppStack.Screen name="EditWorkspaceForm" component={EditWorkspaceFormScreen} options={{ title: 'Form editor' }} />
      <AppStack.Screen name="WorkspaceForm" component={WorkspaceFormScreen} options={{ title: 'Workspace form' }} />
      <AppStack.Screen name="Performance" component={PerformanceScreen} options={{ title: "Performance" }} />
      <AppStack.Screen name="Documents" component={DocumentsScreen} options={({ route }) => ({ title: route.params?.title ?? "Documents" })} />
      <AppStack.Screen name="DocumentDetails" component={DocumentDetailsScreen} options={({ route }) => ({ title: route.params.title })} />
      <AppStack.Screen name="ProjectGovernance" component={ProjectGovernanceScreen} options={{ title: "Risk and compliance" }} />
      <AppStack.Screen name="ProjectAnalytics" component={ProjectAnalyticsScreen} options={{ title: "Project analytics" }} />
      <AppStack.Screen name="ProjectFiles" component={ProjectFilesScreen} options={{ title: 'Project files' }} />
      <AppStack.Screen name="ProjectMembership" component={ProjectMembershipScreen} options={{ title: 'Project members' }} />
      <AppStack.Screen name="ProjectMeetings" component={ProjectMeetingsScreen} options={{ title: 'Project meetings' }} />
      <AppStack.Screen name="JoinProject" component={JoinProjectScreen} options={{ title: 'Join a project' }} />
      <AppStack.Screen name="FeatureList" component={FeatureListScreen} options={({ route }) => ({ title: featureCatalog.find(item => item.key === route.params.featureKey)?.title ?? 'Workspace' })} />
      <AppStack.Screen name="ProjectDetail" component={ProjectDetailScreen} options={({ route }) => ({ title: route.params.title })} />
      <AppStack.Screen name="ConversationDetail" component={ConversationDetailScreen} options={{ title: 'Conversation' }} />
      <AppStack.Screen name="NativeCall" component={NativeCallScreen} options={{ title: "Call" }} />
      <AppStack.Screen name="ChannelInfo" component={ChannelInfoScreen} options={{ title: 'Chat info' }} />
      <AppStack.Screen name="Notifications" component={NotificationsScreen} />
      <AppStack.Screen name="Profile">
        {() => <ProfileScreen />}
      </AppStack.Screen>
      <AppStack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
      <AppStack.Screen name="Administration" component={AdministrationScreen} options={({ route }) => ({ title: route.params.section === "billing" ? "Billing" : "Platform administration" })} />
    </AppStack.Navigator>
  );
}

export function RootNavigator(): React.JSX.Element {
  const { isAuthenticated, isRestoring, user } = useAuth();
  if (isRestoring) return <PlaceholderScreen title="Restoring your session..." />;
  if (isAuthenticated && user?.organization === null) return <WorkspaceSetupScreen />;
  return isAuthenticated ? <FavoriteChannelsProvider><AppNavigator /></FavoriteChannelsProvider> : <AuthNavigator />;
}
