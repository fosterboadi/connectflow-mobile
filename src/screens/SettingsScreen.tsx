import Feather from '@expo/vector-icons/Feather';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiClient } from '../api';
import { Screen } from '../components/Screen';
import type { AppStackParamList } from '../navigation/types';
import { useAuth } from '../state/AuthContext';
import { activityPushEnabled, enableActivityPush, disableActivityPush } from '../notifications/service';
import { theme } from '../theme';

type Props = NativeStackScreenProps<AppStackParamList, 'Settings'>;

export function SettingsScreen({ navigation }: Props): React.JSX.Element {
  const { user, logout } = useAuth();
  const [access, setAccess] = useState<{ billing: boolean; platform: boolean }>();
  const [signingOut, setSigningOut] = useState(false);
  const [pushEnabled, setPushEnabled] = useState<boolean | null>(null);
  const [pushPending, setPushPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = user?.full_name || user?.username || user?.email || 'ConnectFlow account';

  useEffect(() => {
    if (Platform.OS === 'web' || !user) return;
    let active = true;
    void activityPushEnabled(String(user.id)).then((enabled) => {
      if (active) setPushEnabled(enabled);
    }).catch(() => { if (active) setPushEnabled(false); });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    let active = true;
    setAccess(undefined);
    if (user) {
      void apiClient.get<{ billing: boolean; platform: boolean }>('administration/access/').then((result) => {
        if (active) setAccess(result);
      }).catch(() => undefined);
    }
    return () => { active = false; };
  }, [user]);

  async function togglePush() {
    if (!user || pushPending) return;
    setPushPending(true);
    setError(null);
    try {
      if (pushEnabled) await disableActivityPush(String(user.id));
      else await enableActivityPush(String(user.id));
      setPushEnabled(!pushEnabled);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to change push notifications.');
    } finally {
      setPushPending(false);
    }
  }

  async function signOut() {
    setSigningOut(true);
    setError(null);
    try {
      await logout();
    } catch {
      setError('Unable to sign out. Try again.');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <Screen scroll>
      <View style={styles.accountCard}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{name.slice(0, 1).toUpperCase()}</Text></View>
        <View style={styles.copy}>
          <Text style={styles.accountName}>{name}</Text>
          <Text numberOfLines={1} style={[styles.description, styles.accountEmail]}>{user?.email}</Text>
        </View>
      </View>

      <Text accessibilityRole="header" style={styles.sectionTitle}>Account</Text>
      <View style={styles.card}>
        <SettingsAction icon="user" label="Profile and security" description="Edit your profile and check email verification." onPress={() => navigation.navigate('Profile')} />
        <SettingsAction icon="bell" label="Recent activity" description="See updates from your workspace." onPress={() => navigation.navigate('Notifications')} />
        {access?.billing ? <SettingsAction icon="credit-card" label="Billing" onPress={() => navigation.navigate('Administration', { section: 'billing' })} /> : null}
        {access?.platform ? <SettingsAction icon="shield" label="Platform administration" onPress={() => navigation.navigate('Administration', { section: 'platform' })} /> : null}
        {pushEnabled !== null ? <SettingsAction icon="bell" label={pushEnabled ? 'Disable push notifications' : 'Enable push notifications'}
          disabled={pushPending || signingOut} onPress={() => void togglePush()} /> : null}
        <SettingsAction icon="log-out" label={signingOut ? 'Signing out…' : 'Sign out'} disabled={signingOut || pushPending} onPress={() => void signOut()} />
      </View>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    </Screen>
  );
}

function SettingsAction({ icon, label, description, disabled, onPress }: {
  icon: 'user' | 'bell' | 'log-out' | 'credit-card' | 'shield';
  label: string;
  description?: string;
  disabled?: boolean;
  onPress: () => void;
}): React.JSX.Element {
  const color = icon === 'log-out' ? theme.colors.danger : theme.colors.primary;
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      <View style={styles.actionIcon}><Feather name={icon} color={color} size={18} /></View>
      <View style={styles.copy}>
        <Text style={[styles.actionTitle, icon === 'log-out' && styles.error]}>{label}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      <Feather name="chevron-right" color={theme.colors.mutedText} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  accountCard: { backgroundColor: theme.colors.ink, borderRadius: 20, alignItems: 'center', flexDirection: 'row', gap: 12, padding: 18 },
  avatar: { width: 50, height: 50, borderRadius: 15, backgroundColor: theme.colors.railActive, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: theme.colors.surface, fontSize: 22, fontWeight: '800' },
  copy: { flex: 1, minWidth: 0 },
  accountName: { ...theme.typography.heading, color: theme.colors.surface },
  accountEmail: { color: theme.colors.railText },
  sectionTitle: { ...theme.typography.heading, color: theme.colors.ink, marginVertical: 14 },
  card: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 17, padding: 6 },
  action: { minHeight: 60, alignItems: 'center', flexDirection: 'row', gap: 12, padding: 9, borderRadius: 12 },
  actionIcon: { backgroundColor: theme.colors.primaryTint, width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  actionTitle: { color: theme.colors.text, fontSize: 15, fontWeight: '700' },
  description: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: 3 },
  error: { color: theme.colors.danger },
  pressed: { backgroundColor: theme.colors.background },
});
