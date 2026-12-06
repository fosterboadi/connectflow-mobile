import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiClient } from '../api';
import { RetryState } from '../components/RetryState';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import type { AppStackParamList } from '../navigation/types';
import { theme } from '../theme';

type Member = { id: number; username: string; full_name: string };
type Membership = { members: (Member & { can_remove: boolean })[]; removed: Member[] };
type Decision = { member: Member; action: 'remove' | 'restore' };

export function ProjectMembershipScreen({ route }: NativeStackScreenProps<AppStackParamList, 'ProjectMembership'>) {
  const endpoint = `projects/${encodeURIComponent(route.params.projectId)}/`;
  const [listing, setListing] = useState<Membership | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setListing(await apiClient.get<Membership>(endpoint + 'membership/'));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load project members.');
    }
  }, [endpoint]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function confirm() {
    if (!decision || busy) return;
    setBusy(true);
    setError(null);
    try {
      await apiClient.post(endpoint + 'change-membership/', { member_id: decision.member.id, decision: decision.action });
      setDecision(null);
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to update project access.');
    } finally {
      setBusy(false);
    }
  }

  if (!listing) return <Screen>{error ? <RetryState message={error} onRetry={() => void load()} /> : <StateView title="Loading project members" loading />}</Screen>;
  return <Screen scroll>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {decision ? <View style={styles.card}>
      <Text>{decision.action === 'remove' ? 'Remove project access for' : 'Restore project access for'} {decision.member.full_name || decision.member.username}?</Text>
      <Action label="Confirm" disabled={busy} onPress={() => void confirm()} />
      <Action label="Cancel" disabled={busy} onPress={() => setDecision(null)} />
    </View> : null}
    <Text accessibilityRole="header" style={styles.heading}>Current members</Text>
    {listing.members.map((member) => <View key={member.id} style={styles.card}>
      <Text>{member.full_name || member.username}</Text>
      {member.can_remove ? <Action label="Remove access" disabled={busy} onPress={() => setDecision({ member, action: 'remove' })} /> : null}
    </View>)}
    {listing.removed.length ? <Text accessibilityRole="header" style={styles.heading}>Removed members</Text> : null}
    {listing.removed.map((member) => <View key={member.id} style={styles.card}>
      <Text>{member.full_name || member.username}</Text>
      <Action label="Restore access" disabled={busy} onPress={() => setDecision({ member, action: 'restore' })} />
    </View>)}
  </Screen>;
}

function Action({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={styles.action}>
    <Text style={styles.actionText}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  heading: { ...theme.typography.heading, color: theme.colors.text, marginTop: 10 },
  card: { padding: 12, marginVertical: 5, borderRadius: 12, backgroundColor: theme.colors.surface, gap: 6 },
  action: { padding: 8, backgroundColor: theme.colors.primaryTint, borderRadius: 8 },
  actionText: { color: theme.colors.primary, fontWeight: '700' },
  error: { color: theme.colors.danger, marginVertical: 8 },
});
