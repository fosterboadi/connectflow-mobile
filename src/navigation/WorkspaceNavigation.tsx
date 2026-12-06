import Feather from '@expo/vector-icons/Feather';
import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandMark } from '../components/BrandMark';
import { ConversationInbox } from '../screens/ConversationsScreen';
import { useAuth } from '../state/AuthContext';
import { theme } from '../theme';
import type { AppStackParamList } from './types';

const destinations = [
  { route: 'Conversations', label: 'Chats', icon: 'message-square' },
  { route: 'Home', label: 'Workspace', icon: 'grid' },
  { route: 'Notifications', label: 'Activity', icon: 'bell' },
  { route: 'Settings', label: 'Settings', icon: 'settings' },
] as const;

type Destination = typeof destinations[number]['route'];
type Props = PropsWithChildren<{
  route: keyof AppStackParamList;
  onNavigate: (route: Destination | 'Profile') => void;
  channelId?: string;
  onOpenChannel: (id: string, title: string) => void;
}>;

const activeDestinations: Record<keyof AppStackParamList, Destination> = {
  Conversations: 'Conversations',
  ConversationDetail: 'Conversations',
  NativeCall: 'Conversations',
  ChannelInfo: 'Conversations',
  Home: 'Home',
  JoinProject: 'Home',
  EditWorkspaceForm: 'Home',
  WorkspaceForm: 'Home',
  Performance: 'Home',
  Documents: 'Home',
  DocumentDetails: 'Home',
  ProjectGovernance: 'Home',
  ProjectAnalytics: 'Home',
  ProjectFiles: 'Home',
  ProjectMembership: 'Home',
  ProjectMeetings: 'Home',
  TimeOff: 'Home',
  Bookings: 'Home',
  WorkspaceSearch: 'Home',
  MemberDirectory: 'Home',
  MemberProfile: 'Home',
  StartDirect: 'Conversations',
  ForwardMessage: 'Conversations',
  CreateTicket: 'Home',
  FeatureList: 'Home',
  ProjectDetail: 'Home',
  Notifications: 'Notifications',
  Settings: 'Settings',
  Administration: 'Settings',
  Profile: 'Settings',
};

export function WorkspaceNavigation({ children, onNavigate, route, channelId, onOpenChannel }: Props): React.JSX.Element {
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const desktop = width >= 960;
  const active = activeDestinations[route];
  const showTabs = desktop || destinations.some((item) => item.route === route);
  const accountName = user?.full_name || user?.username || user?.email || 'My profile';

  return (
    <View style={[styles.root, desktop && styles.desktop]}>
      <View style={styles.scene}>
        {width >= 1100 && route === 'ConversationDetail' ? (
          <View style={styles.inboxPane}><ConversationInbox openChannel={onOpenChannel} selected={channelId} compact /></View>
        ) : null}
        <View style={styles.screen}>{children}</View>
      </View>
      {showTabs ? (
        <SafeAreaView edges={desktop ? ['left', 'bottom'] : ['left', 'right', 'bottom']} style={desktop ? styles.rail : styles.tabs}>
          {desktop ? <View style={styles.brand}><BrandMark light /></View> : null}
          <View style={desktop ? styles.railLinks : styles.tabLinks}>
            {destinations.map(({ route: target, icon, label }) => {
              const selected = active === target;
              const color = desktop ? selected ? theme.colors.surface : theme.colors.railText : selected ? theme.colors.primary : theme.colors.mutedText;
              return (
                <Pressable
                  key={target}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected }}
                  onPress={() => onNavigate(target)}
                  style={({ pressed }) => [desktop ? styles.railLink : styles.tabLink, desktop && selected && styles.railSelected, !desktop && selected && styles.tabSelected, pressed && styles.pressed]}
                >
                  <Feather name={icon} size={20} color={color} />
                  <Text style={[styles.label, { color }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          {desktop ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Open my profile" onPress={() => onNavigate('Profile')} style={({ pressed }) => [styles.account, pressed && styles.pressed]}>
              <View style={styles.avatar}><Text style={styles.initial}>{accountName.slice(0, 1).toUpperCase()}</Text></View>
              <Text numberOfLines={1} style={styles.accountName}>{accountName}</Text>
            </Pressable>
          ) : null}
        </SafeAreaView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  desktop: { flexDirection: 'row-reverse' },
  scene: { flex: 1, minWidth: 0, flexDirection: 'row' },
  screen: { flex: 1, minWidth: 0 },
  inboxPane: { width: 345, borderRightColor: theme.colors.border, borderRightWidth: 1 },
  rail: { backgroundColor: theme.colors.ink, width: 222, padding: 16 },
  brand: { paddingHorizontal: 4, paddingTop: 12, paddingBottom: 30 },
  railLinks: { gap: 7, flex: 1 },
  railLink: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, gap: 12, paddingHorizontal: 13, minHeight: 48 },
  railSelected: { backgroundColor: theme.colors.railActive },
  tabs: { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border, borderTopWidth: 1 },
  tabLinks: { flexDirection: 'row', gap: 4, padding: 6 },
  tabLink: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 52, borderRadius: 12 },
  tabSelected: { backgroundColor: theme.colors.primaryTint },
  label: { fontSize: 13, fontWeight: '700' },
  account: { borderTopColor: theme.colors.railActive, borderTopWidth: 1, paddingTop: 16, alignItems: 'center', flexDirection: 'row', gap: 10 },
  avatar: { backgroundColor: theme.colors.railActive, borderRadius: 12, width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  initial: { color: theme.colors.surface, fontWeight: '800' },
  accountName: { color: theme.colors.surface, flex: 1, fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.75 },
});
