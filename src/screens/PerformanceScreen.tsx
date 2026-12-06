import { useCallback, useState } from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { apiClient } from '../api';
import { listApiRecords } from '../api/resources';
import { Screen } from '../components/Screen';
import { theme } from '../theme';

type Person = { username: string };
type Metric = { id: string; name: string; description: string; weight: string; is_active: boolean };
type Assignment = { id: string; metric_details: Metric; user_details: Person; review_period: string };
type Review = {
  id: string; user_details: Person; reviewer_details: Person | null;
  review_period_start: string; review_period_end: string; status: string;
  comments: string; final_score: string | null; can_finalize: boolean;
  scores: { id: string; metric_name: string; effective_score: string; override_reason: string }[];
};
type Responsibility = {
  id: string; title: string; description: string; deadline: string;
  user_details: Person; status: string; can_complete: boolean;
};
type Data = { metrics: Metric[]; assignments: Assignment[]; reviews: Review[]; responsibilities: Responsibility[] };

export function PerformanceScreen() {
  const [data, setData] = useState<Data>();
  const [tab, setTab] = useState<keyof Data>('assignments');
  const [confirmReview, setConfirmReview] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = useCallback(async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to complete this performance action.');
    } finally {
      setBusy(false);
    }
  }, []);

  const load = useCallback(async () => {
    const [metrics, assignments, reviews, responsibilities] = await Promise.all([
      listApiRecords<Metric>('kpi-metrics/'), listApiRecords<Assignment>('kpi-assignments/'),
      listApiRecords<Review>('performance-reviews/'), listApiRecords<Responsibility>('responsibilities/'),
    ]);
    setData({ metrics, assignments, reviews, responsibilities });
  }, []);
  useFocusEffect(useCallback(() => { void run(load); }, [run, load]));

  const tabs = [
    { key: 'assignments', title: 'Assignments' },
    { key: 'responsibilities', title: 'Responsibilities' },
    { key: 'reviews', title: 'Reviews' },
    { key: 'metrics', title: 'KPI metrics' },
  ] as const;

  return <Screen scroll><View style={styles.section}>
    <View style={styles.tabs}>
      {tabs.map(({ key, title }) => <Button key={key} title={title} disabled={busy || tab === key} onPress={() => {
        setTab(key);
        setConfirmReview(undefined);
      }} />)}
    </View>
    <Button title="Refresh" disabled={busy} onPress={() => void run(load)} />
    {error ? <Text accessibilityRole="alert">{error}</Text> : null}
    {!data && busy ? <Text>Loading performance records…</Text> : null}
    {data && !data[tab].length ? <Text>No records to display.</Text> : null}
    {tab === 'metrics' ? data?.metrics.map((row) => <View key={row.id} style={styles.card}>
      <Text style={styles.heading}>{row.name}</Text>
      <Text>{row.is_active ? 'Active' : 'Inactive'} · Weight {row.weight}</Text>
      {row.description ? <Text>{row.description}</Text> : null}
    </View>) : null}
    {tab === 'assignments' ? data?.assignments.map((row) => <View key={row.id} style={styles.card}>
      <Text style={styles.heading}>{row.metric_details.name}</Text>
      <Text>{row.user_details.username} · {row.review_period}</Text>
      {row.metric_details.description ? <Text>{row.metric_details.description}</Text> : null}
    </View>) : null}
    {tab === 'responsibilities' ? data?.responsibilities.map((row) => <View key={row.id} style={styles.card}>
      <Text style={styles.heading}>{row.title}</Text>
      <Text>{row.user_details.username} · {row.status} · Due {new Date(row.deadline).toLocaleString()}</Text>
      {row.description ? <Text>{row.description}</Text> : null}
      {row.can_complete ? <Button title="Mark complete" disabled={busy} onPress={() => void run(async () => {
        const updated = await apiClient.post<Responsibility>('responsibilities/' + encodeURIComponent(row.id) + '/complete/');
        setData((current) => current && { ...current, responsibilities: current.responsibilities.map((item) => item.id === row.id ? updated : item) });
      })} /> : null}
    </View>) : null}
    {tab === 'reviews' ? data?.reviews.map((row) => <View key={row.id} style={styles.card}>
      <Text style={styles.heading}>{row.user_details.username} · {row.status}</Text>
      <Text>{row.review_period_start} to {row.review_period_end}</Text>
      {row.reviewer_details ? <Text>Reviewer · {row.reviewer_details.username}</Text> : null}
      {row.final_score != null ? <Text>Final score · {row.final_score}</Text> : null}
      {row.comments ? <Text>{row.comments}</Text> : null}
      {row.scores.map((score) => <Text key={score.id}>{score.metric_name} · {score.effective_score}{score.override_reason ? ' · ' + score.override_reason : ''}</Text>)}
      {row.can_finalize ? confirmReview === row.id ? <>
        <Text>Finalizing locks the review and its scores.</Text>
        <Button title="Confirm finalization" disabled={busy} onPress={() => void run(async () => {
          const updated = await apiClient.post<Review>('performance-reviews/' + encodeURIComponent(row.id) + '/finalize/');
          setData((current) => current && { ...current, reviews: current.reviews.map((item) => item.id === row.id ? updated : item) });
          setConfirmReview(undefined);
        })} />
        <Button title="Cancel" disabled={busy} onPress={() => setConfirmReview(undefined)} />
      </> : <Button title="Finalize review" disabled={busy} onPress={() => setConfirmReview(row.id)} /> : null}
    </View>) : null}
  </View></Screen>;
}

const styles = StyleSheet.create({
  section: { gap: theme.spacing.sm },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  card: { gap: theme.spacing.xs, padding: theme.spacing.sm, backgroundColor: theme.colors.primaryTint },
  heading: { ...theme.typography.heading, color: theme.colors.text },
});
