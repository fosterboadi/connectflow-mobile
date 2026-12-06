import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { apiClient } from '../api';
import { listApiRecords } from '../api/resources';
import { Screen } from '../components/Screen';
import { theme } from '../theme';
import { localTime, toIso } from '../utils/localDateTime';

type Resource = { id: string; name: string; is_active: boolean; location: string; requires_approval: boolean };
const emptyBooking = { resource: '', title: '', description: '', start_time: '', end_time: '' };
type BookingFields = typeof emptyBooking;
type Booking = BookingFields & {
  id: string;
  resource_details: Resource;
  status: string;
  can_edit: boolean;
  can_cancel: boolean;
  can_review: boolean;
};
type Decision = 'approve' | 'reject' | 'cancel';
const fields = [
  ['title', 'Title'], ['description', 'Description'],
  ['start_time', 'Start (YYYY-MM-DD HH:mm)'], ['end_time', 'End (YYYY-MM-DD HH:mm)'],
] as const;

export function BookingsScreen() {
  const [data, setData] = useState<{ bookings: Booking[]; resources: Resource[] } | null>(null);
  const [draft, setDraft] = useState<(BookingFields & { id?: string }) | null>(null);
  const [decision, setDecision] = useState<{ id: string; action: Decision } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try {
      const [bookings, resources] = await Promise.all([
        listApiRecords<Booking>('bookings/'), listApiRecords<Resource>('resources/'),
      ]);
      setData({ bookings, resources: resources.filter((resource) => resource.is_active) });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load resource bookings.');
    }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function mutate(action: () => Promise<unknown>) {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      await action();
      setDraft(null);
      setDecision(null);
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to save this booking.');
    } finally {
      setBusy(false);
    }
  }

  return <Screen scroll>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {!data ? error ? <Action label="Retry" onPress={() => void load()} /> : <Text>Loading bookings…</Text> : <>
      <Text style={styles.heading}>Bookable resources</Text>
      {data.resources.length === 0 ? <Text>No active resources are configured.</Text> : null}
      {data.resources.map((resource) => <View key={resource.id} style={styles.card}>
        <Text style={styles.heading}>{resource.name}</Text>
        {resource.location ? <Text>{resource.location}</Text> : null}
        {resource.requires_approval ? <Text>Approval required</Text> : null}
        <Action label="Book resource" disabled={busy || !!draft} onPress={() => setDraft({ ...emptyBooking, resource: resource.id })} />
      </View>)}
      {draft ? <View style={styles.card}>
        <Text style={styles.heading}>{draft.id ? 'Edit booking' : 'New booking'}</Text>
        <Text>Enter dates and times in your device’s local time.</Text>
        {fields.map(([field, label]) => <TextInput key={field} accessibilityLabel={label} placeholder={label} editable={!busy}
          value={draft[field]} onChangeText={(value) => setDraft((current) => current && { ...current, [field]: value })} style={styles.input} />)}
        <Action label="Save booking" disabled={busy || !draft.title.trim() || !draft.start_time.trim() || !draft.end_time.trim()} onPress={() => void mutate(() => {
          const input = {
            title: draft.title.trim(), description: draft.description.trim(),
            start_time: toIso(draft.start_time.trim()), end_time: toIso(draft.end_time.trim()),
          };
          return draft.id
            ? apiClient.patch(`bookings/${encodeURIComponent(draft.id)}/`, input)
            : apiClient.post('bookings/', { ...input, resource: draft.resource });
        })} />
        <Action label="Cancel editing" disabled={busy} onPress={() => setDraft(null)} />
      </View> : null}
      <Text style={styles.heading}>Bookings</Text>
      {data.bookings.length === 0 ? <Text>No bookings yet.</Text> : null}
      {data.bookings.map((booking) => <View key={booking.id} style={styles.card}>
        <Text style={styles.heading}>{booking.title} · {booking.status}</Text>
        <Text>{booking.resource_details.name} · {new Date(booking.start_time).toLocaleString()} to {new Date(booking.end_time).toLocaleString()}</Text>
        {booking.description ? <Text>{booking.description}</Text> : null}
        {booking.can_edit ? <Action label="Edit booking" disabled={busy || !!draft} onPress={() => setDraft({
          ...booking, start_time: localTime(booking.start_time), end_time: localTime(booking.end_time),
        })} /> : null}
        {booking.can_cancel ? <Action label="Cancel booking" disabled={busy || !!draft} onPress={() => setDecision({ id: booking.id, action: 'cancel' })} /> : null}
        {booking.can_review ? <>
          <Action label="Approve" disabled={busy || !!draft} onPress={() => setDecision({ id: booking.id, action: 'approve' })} />
          <Action label="Decline" disabled={busy || !!draft} onPress={() => setDecision({ id: booking.id, action: 'reject' })} />
        </> : null}
        {decision?.id === booking.id ? <>
          <Action label="Confirm decision" disabled={busy} onPress={() => void mutate(() => {
            const path = `bookings/${encodeURIComponent(booking.id)}/`;
            return decision.action === 'cancel' ? apiClient.post(path + 'cancel/') : apiClient.post(path + 'review/', { decision: decision.action });
          })} />
          <Action label="Keep booking" disabled={busy} onPress={() => setDecision(null)} />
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
