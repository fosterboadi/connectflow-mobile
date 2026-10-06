import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { Screen } from '../components/Screen';
import type { AppStackParamList } from '../navigation/types';
import { theme } from '../theme';
import { useAuth } from '../state/AuthContext';

type Props = NativeStackScreenProps<AppStackParamList, 'Settings'>;

export function SettingsScreen({ navigation }: Props): React.JSX.Element {
  const { user, logout } = useAuth();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [compactMode, setCompactMode] = useState(false);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.accountCard}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{(user?.first_name?.[0] ?? user?.email?.[0] ?? '?').toUpperCase()}</Text></View>
          <View style={styles.accountCopy}>
            <Text style={styles.accountName}>{user?.full_name || user?.email || 'ConnectFlow account'}</Text>
            <Text numberOfLines={1} style={styles.accountEmail}>{user?.email}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Profile')}><Text style={styles.manage}>Manage</Text></Pressable>
        </View>

        <Text style={styles.sectionTitle}>Preferences</Text>
        <View style={styles.card}>
          <SettingToggle label="Notifications" description="Receive updates about messages and workspace activity." value={notificationsEnabled} onValueChange={setNotificationsEnabled} />
          <SettingToggle label="Message sounds" description="Play a sound for new message alerts." value={soundEnabled} onValueChange={setSoundEnabled} />
          <SettingToggle label="Compact layout" description="Show more content in lists and conversations." value={compactMode} onValueChange={setCompactMode} />
        </View>

        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.card}>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Profile')} style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}>
            <View><Text style={styles.actionTitle}>Profile and security</Text><Text style={styles.actionDescription}>Edit your profile and email verification status.</Text></View><Text style={styles.arrow}>›</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => void logout()} style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}>
            <View><Text style={[styles.actionTitle, styles.danger]}>Switch account</Text><Text style={styles.actionDescription}>Sign out and use a different ConnectFlow account.</Text></View><Text style={[styles.arrow, styles.danger]}>›</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => void logout()} style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}>
            <View><Text style={[styles.actionTitle, styles.danger]}>Log out</Text><Text style={styles.actionDescription}>Securely end this session on this device.</Text></View><Text style={[styles.arrow, styles.danger]}>›</Text>
          </Pressable>
        </View>
        <Text style={styles.version}>ConnectFlow mobile</Text>
      </ScrollView>
    </Screen>
  );
}

function SettingToggle({ label, description, value, onValueChange }: { label: string; description: string; value: boolean; onValueChange: (value: boolean) => void }): React.JSX.Element {
  return (
    <View style={styles.toggleRow}>
      <View style={styles.toggleCopy}><Text style={styles.actionTitle}>{label}</Text><Text style={styles.actionDescription}>{description}</Text></View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onValueChange} trackColor={{ false: theme.colors.border, true: '#A9C4FF' }} thumbColor={value ? theme.colors.primary : '#FFFFFF'} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: theme.spacing.xl },
  accountCard: { alignItems: 'center', backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 14, borderWidth: 1, flexDirection: 'row', padding: theme.spacing.md },
  avatar: { alignItems: 'center', backgroundColor: '#DCE8FF', borderRadius: 24, height: 48, justifyContent: 'center', width: 48 },
  avatarText: { color: theme.colors.primary, fontSize: 20, fontWeight: '700' },
  accountCopy: { flex: 1, marginLeft: theme.spacing.sm },
  accountName: { ...theme.typography.body, color: theme.colors.text, fontWeight: '700' },
  accountEmail: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: 2 },
  manage: { ...theme.typography.caption, color: theme.colors.primary, fontWeight: '700' },
  sectionTitle: { ...theme.typography.heading, color: theme.colors.text, marginBottom: theme.spacing.sm, marginTop: theme.spacing.lg },
  card: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  toggleRow: { alignItems: 'center', borderBottomColor: theme.colors.border, borderBottomWidth: 1, flexDirection: 'row', minHeight: 76, paddingHorizontal: theme.spacing.md },
  toggleCopy: { flex: 1, paddingRight: theme.spacing.sm },
  actionRow: { alignItems: 'center', borderBottomColor: theme.colors.border, borderBottomWidth: 1, flexDirection: 'row', minHeight: 72, paddingHorizontal: theme.spacing.md },
  actionTitle: { ...theme.typography.body, color: theme.colors.text, fontWeight: '600' },
  actionDescription: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: 2 },
  arrow: { color: theme.colors.mutedText, fontSize: 25, paddingLeft: theme.spacing.sm },
  danger: { color: theme.colors.danger },
  pressed: { opacity: 0.7 },
  version: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: theme.spacing.lg, textAlign: 'center' },
});
