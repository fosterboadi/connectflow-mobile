import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { apiClient } from '../api';
import { listApiRecords } from '../api/resources';
import { Screen } from '../components/Screen';
import { theme } from '../theme';

type LeaveType = { id: string; name: string };
type LeaveFields = { leave_type: string; start_date: string; end_date: string; reason: string };
type LeaveRequest = LeaveFields & {
  id: string;
  leave_type_details: LeaveType;
  user_details: { full_name: string; username: string };
  status: string;
  can_edit: boolean;
  can_review: boolean;
};
type LeaveBalance = { id: string; leave_type_details: LeaveType; year: number; remaining: string | number };
const emptyDraft: LeaveFields = { leave_type: '', start_date: '', end_date: '', reason: '' };
const fields = [
  ['start_date', 'Start date (YYYY-MM-DD)'],
  ['end_date', 'End date (YYYY-MM-DD)'],
  ['reason', 'Reason'],
] as const;

export function TimeOffScreen() {
  const [data, setData] = useState<{ requests: LeaveRequest[]; balances: LeaveBalance[]; types: LeaveType[] } | null>(null);
  const [draft, setDraft] = useState<(LeaveFields & { id?: string }) | null>(null);
  const [decision, setDecision] = useState<{ id: string; action: 'approve' | 'reject' | 'cancel' } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [requests, balances, types] = await Promise.all([
        listApiRecords<LeaveRequest>('leave-requests/'),
        listApiRecords<LeaveBalance>('leave-balances/?mine=true'),
        listApiRecords<LeaveType>('leave-types/'),
      ]);
      setData({ requests, balances, types });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load time off.');
    }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function mutate(action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
      setDraft(null);
      setDecision(null);
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to save this change.');
    } finally {
      setBusy(false);
    }
  }

  return <Screen scroll>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {!data ? error ? <Action label="Retry" onPress={() => void load()} /> : <Text>Loading time off…</Text> : <>
      <Text accessibilityRole="header" style={styles.heading}>My leave balances</Text>
      {data.balances.length === 0 ? <Text>No leave balances are recorded.</Text> :
        data.balances.map((balance) => <Text key={balance.id}>{balance.leave_type_details.name} · {balance.year} · {balance.remaining} days left</Text>)}
      <Action label="Request time off" disabled={busy || !!draft || !data.types.length} onPress={() => setDraft(emptyDraft)} />
      {!data.types.length ? <Text>Ask your workspace administrator to set up leave types.</Text> : null}
      {draft ? <View style={styles.card}>
        <Text style={styles.heading}>{draft.id ? 'Edit request' : 'New request'}</Text>
        {data.types.map((type) => <Pressable key={type.id} accessibilityRole="button"
          accessibilityState={{ selected: draft.leave_type === type.id }} disabled={busy}
          onPress={() => setDraft((current) => current && { ...current, leave_type: type.id })} style={styles.action}>
          <Text>{type.name}{draft.leave_type === type.id ? ' ✓' : ''}</Text>
        </Pressable>)}
        {fields.map(([field, label]) => <TextInput key={field} accessibilityLabel={label} placeholder={label} editable={!busy}
          value={draft[field]} onChangeText={(value) => setDraft((current) => current && { ...current, [field]: value })} style={styles.input} />)}
        <Action label="Save request" disabled={busy || !draft.leave_type || !draft.start_date.trim() || !draft.end_date.trim()} onPress={() => {
          const { id, leave_type, start_date, end_date, reason } = draft;
          const payload = { leave_type, start_date: start_date.trim(), end_date: end_date.trim(), reason: reason.trim() };
          void mutate(() => id ? apiClient.patch(`leave-requests/${encodeURIComponent(id)}/`, payload) : apiClient.post('leave-requests/', payload));
        }} />
        <Action label="Cancel editing" disabled={busy} onPress={() => setDraft(null)} />
      </View> : null}
      <Text accessibilityRole="header" style={styles.heading}>Leave requests</Text>
      {data.requests.length === 0 ? <Text>No requests yet.</Text> : null}
      {data.requests.map((request) => <View key={request.id} style={styles.card}>
        <Text style={styles.heading}>{request.leave_type_details.name} · {request.status}</Text>
        <Text>{request.user_details.full_name || request.user_details.username} · {request.start_date} to {request.end_date}</Text>
        {request.reason ? <Text>{request.reason}</Text> : null}
        {request.can_edit ? <>
          <Action label="Edit request" disabled={busy || !!draft} onPress={() => setDraft(request)} />
          <Action label="Withdraw request" disabled={busy || !!draft} onPress={() => setDecision({ id: request.id, action: 'cancel' })} />
        </> : null}
        {request.can_review ? <>
          <Action label="Approve" disabled={busy || !!draft} onPress={() => setDecision({ id: request.id, action: 'approve' })} />
          <Action label="Decline" disabled={busy || !!draft} onPress={() => setDecision({ id: request.id, action: 'reject' })} />
        </> : null}
        {decision?.id === request.id ? <>
          <Action label="Confirm decision" disabled={busy} onPress={() => void mutate(() => {
            const path = `leave-requests/${encodeURIComponent(request.id)}/`;
            return decision.action === 'cancel' ? apiClient.post(path + 'cancel/') : apiClient.post(path + 'review/', { decision: decision.action });
          })} />
          <Action label="Keep pending" disabled={busy} onPress={() => setDecision(null)} />
        </> : null}
      </View>)}
    </>}
  </Screen>;
}

function Action({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.action, disabled && styles.disabled]}>
    <Text style={styles.actionText}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  heading: { color: theme.colors.text, ...theme.typography.heading },
  error: { marginVertical: theme.spacing.sm, color: theme.colors.danger },
  card: { padding: theme.spacing.md, marginVertical: theme.spacing.sm, gap: theme.spacing.sm, borderRadius: 12, backgroundColor: theme.colors.surface },
  input: { padding: theme.spacing.sm, borderWidth: 1, borderRadius: 10, borderColor: theme.colors.border, color: theme.colors.text },
  action: { padding: theme.spacing.sm, borderRadius: 10, backgroundColor: theme.colors.primaryTint, marginVertical: 4 },
  actionText: { color: theme.colors.primary, fontWeight: '700' },
  disabled: { opacity: 0.55 },
});
