import { useCallback, useState } from 'react';
import { Button, Linking, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiClient } from '../api';
import { Screen } from '../components/Screen';
import { env } from '../config';
import type { AppStackParamList } from '../navigation/types';
import { theme } from '../theme';

type Billing = {
  organization: string; status: string; current_plan: string | null; manage_path: string;
  plans: { id: string; name: string; price_monthly: number; max_users: number; max_projects: number; max_storage_mb: number }[];
  payments: { id: string; amount: number; plan__name: string | null; provider: string; status: string; created_at: string }[];
};
type PlatformOverview = {
  organizations: number; users: number; payments: number; plans: number; tickets: number;
  links: { label: string; path: string }[];
};

function limit(value: number) {
  return value === -1 ? 'Unlimited' : String(value);
}

export function AdministrationScreen({ route }: NativeStackScreenProps<AppStackParamList, 'Administration'>) {
  const section = route.params.section;
  const [billing, setBilling] = useState<Billing>();
  const [platform, setPlatform] = useState<PlatformOverview>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      if (section === 'billing') setBilling(await apiClient.get<Billing>('administration/billing/'));
      else setPlatform(await apiClient.get<PlatformOverview>('administration/platform/'));
    } catch (cause) {
      setBilling(undefined);
      setPlatform(undefined);
      setError(cause instanceof Error ? cause.message : 'Unable to load administration.');
    } finally {
      setBusy(false);
    }
  }, [section]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function open(path: string) {
    try {
      setError('');
      const base = new URL(env.apiUrl);
      const target = new URL(path, base);
      if (target.origin !== base.origin || target.protocol !== 'https:') throw new Error('Unable to open the ConnectFlow web portal.');
      await Linking.openURL(target.href);
    } catch {
      setError('Unable to open the ConnectFlow web portal.');
    }
  }

  return <Screen scroll><View style={styles.section}>
    <Button title="Refresh" disabled={busy} onPress={() => void load()} />
    {error ? <Text accessibilityRole="alert">{error}</Text> : null}
    {busy && !billing && !platform ? <Text>Loading…</Text> : null}
    {section === 'billing' && billing ? <>
      <Text style={styles.heading}>{billing.organization}</Text>
      <Text>{billing.current_plan ?? 'No plan'} · {billing.status.replaceAll('_', ' ')}</Text>
      <Button title="Change plan or pay on ConnectFlow web" onPress={() => void open(billing.manage_path)} />
      <Text>Sign in to ConnectFlow web if prompted. Refresh here after you finish.</Text>
      <Text style={styles.heading}>Available plans</Text>
      {billing.plans.map((plan) => <View key={plan.id} style={styles.card}>
        <Text style={styles.heading}>{plan.name}</Text>
        <Text>{Number(plan.price_monthly) === 0 ? 'Free' : 'See current pricing on ConnectFlow web'}</Text>
        <Text>{limit(plan.max_users)} users · {limit(plan.max_projects)} projects · {limit(plan.max_storage_mb)} MB storage</Text>
      </View>)}
      <Text style={styles.heading}>Recent payments</Text>
      {billing.payments.length === 0 ? <Text>No payments recorded.</Text> : null}
      {billing.payments.map((payment) => <View key={payment.id} style={styles.card}>
        <Text>{payment.plan__name ?? 'Subscription'} · {payment.status}</Text>
        <Text>{payment.provider} · {new Date(payment.created_at).toLocaleDateString()}</Text>
      </View>)}
    </> : null}
    {section === 'platform' && platform ? <>
      <Text style={styles.heading}>Platform overview</Text>
      <Text>{platform.organizations} organizations · {platform.users} users · {platform.tickets} support tickets</Text>
      <Text>{platform.plans} plans · {platform.payments} payment records</Text>
      <Text>Management opens ConnectFlow web. Sign in there if prompted.</Text>
      {platform.links.map((link) => <Button key={link.path} title={link.label} onPress={() => void open(link.path)} />)}
    </> : null}
  </View></Screen>;
}

const styles = StyleSheet.create({
  section: { gap: theme.spacing.sm },
  card: { gap: theme.spacing.xs, padding: theme.spacing.sm, backgroundColor: theme.colors.primaryTint },
  heading: { ...theme.typography.heading, color: theme.colors.text },
});
