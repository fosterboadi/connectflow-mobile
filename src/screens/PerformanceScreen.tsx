import { useCallback, useState } from 'react';
import { Button, StyleSheet, Text, TextInput, View } from 'react-native';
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
type Authoring = { can_create: boolean; metric_types: [string, string][]; members: { id: number; username: string }[] };
type Data = { authoring: Authoring; metrics: Metric[]; assignments: Assignment[]; reviews: Review[]; responsibilities: Responsibility[] };

export function PerformanceScreen() {
  const [data, setData] = useState<Data>();
  const [tab, setTab] = useState<Exclude<keyof Data, 'authoring'>>('assignments');
  const [confirmReview, setConfirmReview] = useState<string>();
  const [editing, setEditing] = useState(false);
  const [override, setOverride] = useState<{ review: string; score: string }>();
  const [values, setValues] = useState<Record<string, string>>({});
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
    const [metrics, assignments, reviews, responsibilities, authoring] = await Promise.all([
      listApiRecords<Metric>('kpi-metrics/'), listApiRecords<Assignment>('kpi-assignments/'),
      listApiRecords<Review>('performance-reviews/'), listApiRecords<Responsibility>('responsibilities/'),
      apiClient.get<Authoring>('kpi-metrics/authoring/'),
    ]);
    setData({ metrics, assignments, reviews, responsibilities, authoring });
  }, []);
  useFocusEffect(useCallback(() => { void run(load); }, [run, load]));

  const tabs = [
    { key: 'assignments', title: 'Assignments' },
    { key: 'responsibilities', title: 'Responsibilities' },
    { key: 'reviews', title: 'Reviews' },
    { key: 'metrics', title: 'KPI metrics' },
  ] as const;

  function input(key: string, label: string, multiline = false) {
    return <TextInput accessibilityLabel={label} placeholder={label} editable={!busy} multiline={multiline}
      value={values[key] ?? ''} onChangeText={(value) => setValues((current) => ({ ...current, [key]: value }))} style={styles.input} />;
  }

  function resetAuthoring() {
    setEditing(false);
    setOverride(undefined);
    setValues({});
  }

  async function save() {
    if (override) {
      await apiClient.post('performance-reviews/' + encodeURIComponent(override.review) + '/override-score/', {
        score_id: override.score, score: values.score, reason: values.reason?.trim(),
      });
    } else if (tab === 'metrics') {
      await apiClient.post('kpi-metrics/author/', {
        name: values.name?.trim(), description: values.description?.trim() ?? '',
        metric_type: values.metric_type, weight: values.weight || '1.00', target_value: values.target_value,
      });
    } else if (tab === 'assignments') {
      await apiClient.post('kpi-assignments/assign/', {
        user: Number(values.user), metric: values.metric, review_period: values.period?.trim(),
      });
    } else {
      await apiClient.post('performance-reviews/author/', {
        user: Number(values.user), review_period_start: values.start, review_period_end: values.end,
        comments: values.comments?.trim() ?? '',
      });
    }
    resetAuthoring();
    await load();
  }

  return <Screen scroll><View style={styles.section}>
    <View style={styles.tabs}>
      {tabs.map(({ key, title }) => <Button key={key} title={title} disabled={busy || tab === key} onPress={() => {
        setTab(key);
        setConfirmReview(undefined);
        resetAuthoring();
      }} />)}
    </View>
    <Button title="Refresh" disabled={busy} onPress={() => void run(load)} />
    {error ? <Text accessibilityRole="alert">{error}</Text> : null}
    {!data && busy ? <Text>Loading performance records…</Text> : null}
    {data && !data[tab].length ? <Text>No records to display.</Text> : null}
    {data?.authoring.can_create && tab !== 'responsibilities' && !editing && !override
      ? <Button title={tab === 'metrics' ? 'Create KPI' : tab === 'assignments' ? 'Assign KPI' : 'Author review'}
        disabled={busy} onPress={() => setEditing(true)} /> : null}
    {data && editing ? <View style={styles.card}>
      {tab === 'metrics' ? <>
        {input('name', 'KPI name')}
        {input('description', 'Description', true)}
        {input('weight', 'Weight (defaults to 1.00)')}
        {values.metric_type === 'THRESHOLD' ? input('target_value', 'Target value') : null}
        <View style={styles.tabs}>{data.authoring.metric_types.map(([key, label]) => <Button key={key} title={label}
          disabled={busy || values.metric_type === key} onPress={() => setValues((current) => ({ ...current, metric_type: key }))} />)}</View>
      </> : <>
        <Text>Select member</Text>
        {data.authoring.members.length === 0 ? <Text>No eligible members.</Text> : null}
        <View style={styles.tabs}>{data.authoring.members.map((person) => <Button key={person.id} title={person.username}
          disabled={busy || values.user === String(person.id)} onPress={() => setValues((current) => ({ ...current, user: String(person.id) }))} />)}</View>
        {tab === 'assignments' ? <>
          <Text>Select active KPI</Text>
          <View style={styles.tabs}>{data.metrics.filter((metric) => metric.is_active).map((metric) => <Button key={metric.id} title={metric.name}
            disabled={busy || values.metric === metric.id} onPress={() => setValues((current) => ({ ...current, metric: metric.id }))} />)}</View>
          {input('period', 'Review period (YYYY-MM or YYYY-Q1)')}
        </> : <>
          {input('start', 'Period start (YYYY-MM-DD)')}
          {input('end', 'Period end (YYYY-MM-DD)')}
          {input('comments', 'Review comments', true)}
        </>}
      </>}
      <Button title="Save" disabled={busy || (tab === 'metrics' ? !values.name?.trim() || !values.metric_type
        : !values.user || (tab === 'assignments' ? !values.metric || !values.period?.trim() : !values.start || !values.end))} onPress={() => void run(save)} />
      <Button title="Cancel" disabled={busy} onPress={resetAuthoring} />
    </View> : null}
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
      {row.scores.map((score) => <View key={score.id} style={styles.section}>
        <Text>{score.metric_name} · {score.effective_score}{score.override_reason ? ' · ' + score.override_reason : ''}</Text>
        {override?.score === score.id ? <>
          {input('score', 'New score (0–100)')}
          {input('reason', 'Reason for override', true)}
          <Button title="Save score" disabled={busy || !values.score?.trim() || !values.reason?.trim()} onPress={() => void run(save)} />
          <Button title="Cancel override" disabled={busy} onPress={resetAuthoring} />
        </> : row.can_finalize && !override && !editing ? <Button title={'Override ' + score.metric_name}
          disabled={busy} onPress={() => { setOverride({ review: row.id, score: score.id }); setValues({}); }} /> : null}
      </View>)}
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
  input: { borderWidth: 1, borderColor: theme.colors.mutedText, padding: theme.spacing.sm, color: theme.colors.text },
  heading: { ...theme.typography.heading, color: theme.colors.text },
});
