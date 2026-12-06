import { useCallback, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiClient } from '../api';
import { listApiRecords } from '../api/resources';
import { Screen } from '../components/Screen';
import { theme } from '../theme';
import type { AppStackParamList } from '../navigation/types';

const emptyMeeting = { title: '', description: '', start_time: '', end_time: '', meeting_link: '' };
type MeetingFields = typeof emptyMeeting;
type Meeting = MeetingFields & { id: string; can_manage: boolean };
const fields = [
  ['title', 'Title'], ['description', 'Description'], ['start_time', 'Start (YYYY-MM-DD HH:mm)'],
  ['end_time', 'End (YYYY-MM-DD HH:mm)'], ['meeting_link', 'Meeting URL'],
] as const;

function localTime(value: string): string {
  const date = new Date(value);
  const pad = (number: number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toIso(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value)) throw new Error('Enter the date and time as YYYY-MM-DD HH:mm.');
  const date = new Date(value.replace(' ', 'T'));
  if (!Number.isFinite(date.getTime()) || localTime(date.toISOString()) !== value) throw new Error('Enter a valid local date and time.');
  return date.toISOString();
}

export function ProjectMeetingsScreen({ route }: NativeStackScreenProps<AppStackParamList, 'ProjectMeetings'>) {
  const { projectId } = route.params;
  const [meetings, setMeetings] = useState<Meeting[] | null>(null);
  const [draft, setDraft] = useState<(MeetingFields & { id?: string }) | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try {
      setMeetings(await listApiRecords<Meeting>(`project-meetings/?project=${encodeURIComponent(projectId)}`));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load project meetings.');
    }
  }, [projectId]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function save() {
    if (!draft || busy) return;
    setBusy(true);
    setError(null);
    try {
      const { id, title, description, start_time, end_time, meeting_link } = draft;
      const input = {
        title: title.trim(), description: description.trim(), meeting_link: meeting_link.trim(),
        start_time: toIso(start_time.trim()), end_time: toIso(end_time.trim()),
      };
      if (id) await apiClient.patch(`project-meetings/${encodeURIComponent(id)}/`, input);
      else await apiClient.post('project-meetings/', { ...input, project: projectId });
      setDraft(null);
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to save the meeting.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await apiClient.delete(`project-meetings/${encodeURIComponent(id)}/`);
      setMeetings((current) => current?.filter((item) => item.id !== id) ?? null);
      setDeleting(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to delete this meeting.');
    } finally {
      setBusy(false);
    }
  }

  async function openLink(link: string) {
    try {
      if (!['http:', 'https:'].includes(new URL(link).protocol)) throw new Error('Unsupported meeting link.');
      await Linking.openURL(link);
    } catch {
      setError('Could not open the meeting link.');
    }
  }

  return <Screen scroll>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {meetings === null ? error ? <Action label="Retry" onPress={() => void load()} /> : <Text>Loading meetings…</Text> : <>
      <Action label="Schedule meeting" disabled={busy || draft !== null} onPress={() => { setError(null); setDraft(emptyMeeting); }} />
      {draft ? <View style={styles.card}>
        <Text style={styles.title}>{draft.id ? 'Edit meeting' : 'Schedule meeting'}</Text>
        <Text>Enter dates and times in your device’s local time.</Text>
        {fields.map(([field, label]) => <TextInput key={field} accessibilityLabel={label} placeholder={label} editable={!busy}
          style={styles.input} value={draft[field]} onChangeText={(value) => setDraft((current) => current && { ...current, [field]: value })} />)}
        <Action label={busy ? 'Saving…' : 'Save meeting'} disabled={busy || !draft.title.trim()} onPress={() => void save()} />
        <Action label="Cancel" disabled={busy} onPress={() => { setDraft(null); setError(null); }} />
      </View> : null}
      {meetings.length === 0 ? <Text>No project meetings yet.</Text> : null}
      {meetings.map((meeting) => <View key={meeting.id} style={styles.card}>
        <Text style={styles.title}>{meeting.title}</Text>
        <Text>{new Date(meeting.start_time).toLocaleString()} – {new Date(meeting.end_time).toLocaleString()}</Text>
        {meeting.description ? <Text>{meeting.description}</Text> : null}
        {meeting.meeting_link ? <Action label="Open meeting link" onPress={() => void openLink(meeting.meeting_link)} /> : null}
        {meeting.can_manage ? <>
          <Action label="Edit meeting" disabled={busy || draft !== null} onPress={() => {
            setDeleting(null);
            setError(null);
            setDraft({ ...meeting, start_time: localTime(meeting.start_time), end_time: localTime(meeting.end_time) });
          }} />
          {deleting === meeting.id ? <>
            <Text>Delete this meeting?</Text>
            <Action label="Confirm delete" disabled={busy} onPress={() => void remove(meeting.id)} />
            <Action label="Keep meeting" disabled={busy} onPress={() => setDeleting(null)} />
          </> : <Action label="Delete meeting" disabled={busy || draft !== null} onPress={() => setDeleting(meeting.id)} />}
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
  title: { color: theme.colors.text, ...theme.typography.heading },
  error: { marginVertical: theme.spacing.sm, color: theme.colors.danger },
  card: { padding: theme.spacing.md, marginVertical: theme.spacing.sm, gap: theme.spacing.sm, borderRadius: 12, backgroundColor: theme.colors.surface },
  input: { padding: theme.spacing.sm, borderWidth: 1, borderRadius: 10, borderColor: theme.colors.border, color: theme.colors.text },
  action: { padding: theme.spacing.sm, borderRadius: 10, backgroundColor: theme.colors.primaryTint, marginVertical: 4 },
  actionText: { color: theme.colors.primary, fontWeight: '700' },
  disabled: { opacity: 0.55 },
});
