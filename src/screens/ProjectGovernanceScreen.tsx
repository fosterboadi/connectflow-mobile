import { useCallback, useEffect, useState } from 'react';
import { Button, Linking, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as DocumentPicker from 'expo-document-picker';

import { apiClient } from '../api';
import { listApiRecords } from '../api/resources';
import { Screen } from '../components/Screen';
import type { AppStackParamList } from '../navigation/types';
import { theme } from '../theme';

type Analytics = {
  member_count: number;
  channel_count: number;
  file_count: number;
  task_count: number;
  task_statuses: { status: string; count: number }[];
  organizations: { id: string; name: string; member_count: number; tasks_assigned: number; tasks_completed: number; files_uploaded: number }[];
  contributors: { id: number; username: string; completed_tasks: number; files_uploaded: number }[];
};
type GovernanceSummary = {
  applicable_requirements: number;
  covered_requirements: number;
  passed_controls: number;
  total_controls: number;
  can_manage_requirements: boolean;
};
type RecordValue = string | number | boolean | string[] | null;
type GovernanceRecord = { id: string } & Record<string, RecordValue>;
type Field = { key: string; label: string; choices?: string[]; numeric?: boolean; optional?: boolean };
type Section = { endpoint: string; title: string; fields: Field[] };

const sections: [Section, ...Section[]] = [
  { endpoint: 'project-risks', title: 'Risks', fields: [
    { key: 'category', label: 'Category', choices: ['FIN', 'SCH', 'TEC', 'OPE', 'COM'] },
    { key: 'description', label: 'Description' },
    { key: 'probability', label: 'Probability (0–100, in steps of 10)', numeric: true },
    { key: 'impact', label: 'Impact (1–4)', numeric: true },
    { key: 'mitigation_plan', label: 'Mitigation plan' },
  ] },
  { endpoint: 'audit-trails', title: 'Audits', fields: [
    { key: 'audit_type', label: 'Audit type', choices: ['PROJ', 'DOC', 'FIN', 'COMP'] },
    { key: 'audit_date', label: 'Audit date (YYYY-MM-DD)' },
    { key: 'findings', label: 'Findings (one per line)' },
    { key: 'recommendations', label: 'Recommendations' },
    { key: 'risk_rating', label: 'Risk rating', choices: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] },
    { key: 'follow_up_date', label: 'Follow-up date (YYYY-MM-DD)', optional: true },
  ] },
  { endpoint: 'control-tests', title: 'Control tests', fields: [
    { key: 'control_objective', label: 'Control objective' },
    { key: 'test_procedure', label: 'Test procedure' },
    { key: 'sample_size', label: 'Sample size', numeric: true },
    { key: 'exceptions_found', label: 'Exceptions found', numeric: true },
    { key: 'test_result', label: 'Test result', choices: ['PASS', 'FAIL', 'PARTIAL'] },
    { key: 'evidence_reference', label: 'Evidence link', optional: true },
  ] },
  { endpoint: 'compliance-requirements', title: 'Requirements', fields: [
    { key: 'regulation', label: 'Regulation', choices: ['SOX', 'GDPR', 'HIPAA', 'PCI', 'ISO27001'] },
    { key: 'requirement_id', label: 'Requirement code' },
    { key: 'requirement_text', label: 'Requirement text' },
    { key: 'applicable', label: 'Applicable', choices: ['Yes', 'No'] },
  ] },
  { endpoint: 'compliance-evidence', title: 'Evidence', fields: [
    { key: 'evidence_type', label: 'Evidence type' },
    { key: 'validity_period', label: 'Expiry date (YYYY-MM-DD)' },
  ] },
];

const choiceLabels: Record<string, string> = {
  FIN: 'Financial', SCH: 'Schedule', TEC: 'Technical', OPE: 'Operational', COM: 'Compliance',
  PROJ: 'Project', DOC: 'Document', COMP: 'Compliance', PARTIAL: 'Partially effective',
};

const errorText = (error: unknown) => error instanceof Error ? error.message : 'Unable to complete the request.';
const readable = (value: RecordValue | undefined) =>
  typeof value === 'boolean' ? (value ? 'Yes' : 'No') : Array.isArray(value) ? value.join('\n') : value == null ? '' : choiceLabels[String(value)] ?? String(value);

export function ProjectAnalyticsScreen({ route }: NativeStackScreenProps<AppStackParamList, 'ProjectAnalytics'>) {
  const projectId = encodeURIComponent(route.params.projectId);
  const [data, setData] = useState<Analytics>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      setData(await apiClient.get<Analytics>('projects/' + projectId + '/analytics/'));
    } catch (cause) {
      setData(undefined);
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }, [projectId]);
  useEffect(() => { void load(); }, [load]);
  return <Screen scroll>
    <View style={styles.section}>
      <Button title="Refresh" disabled={busy} onPress={() => void load()} />
      {busy && !data ? <Text>Loading analytics…</Text> : null}
      {error ? <Text accessibilityRole="alert">{error}</Text> : null}
      {data ? <>
        <Text style={styles.heading}>{data.member_count} members · {data.channel_count} channels · {data.file_count} files</Text>
        <Text style={styles.heading}>Tasks ({data.task_count})</Text>
        {data.task_statuses.map((entry) => <Text key={entry.status}>{entry.status.replaceAll('_', ' ')} · {entry.count}</Text>)}
        <Text style={styles.heading}>Organization activity</Text>
        {data.organizations.map((org) => <View key={org.id} style={styles.card}>
          <Text style={styles.heading}>{org.name}</Text>
          <Text>{org.member_count} members · {org.tasks_completed} of {org.tasks_assigned} tasks completed · {org.files_uploaded} files uploaded</Text>
        </View>)}
        <Text style={styles.heading}>Top contributors</Text>
        {data.contributors.map((person) => <Text key={person.id}>{person.username} · {person.completed_tasks} completed tasks · {person.files_uploaded} files</Text>)}
      </> : null}
    </View>
  </Screen>;
}

export function ProjectGovernanceScreen({ route }: NativeStackScreenProps<AppStackParamList, 'ProjectGovernance'>) {
  const { projectId } = route.params;
  const scope = '?project=' + encodeURIComponent(projectId);
  const [summary, setSummary] = useState<GovernanceSummary>();
  const [section, setSection] = useState<Section>(sections[0]);
  const [records, setRecords] = useState<GovernanceRecord[]>([]);
  const [requirements, setRequirements] = useState<GovernanceRecord[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [upload, setUpload] = useState<DocumentPicker.DocumentPickerAsset>();
  const [requirement, setRequirement] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<string>();

  const reload = useCallback(async () => {
    const details = await apiClient.get<GovernanceSummary>('projects/' + encodeURIComponent(projectId) + '/governance/');
    const [rows, requirementRows] = await Promise.all([
      listApiRecords<GovernanceRecord>(section.endpoint + '/' + scope),
      section.endpoint === 'compliance-evidence' ? listApiRecords<GovernanceRecord>('compliance-requirements/' + scope) : Promise.resolve([]),
    ]);
    setSummary(details);
    setRecords(rows);
    setRequirements(requirementRows);
  }, [section, scope, projectId]);

  const run = useCallback(async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await action(); }
    catch (cause) { setError(errorText(cause)); }
    finally { setBusy(false); }
  }, []);

  useEffect(() => { void run(async () => {
    try { await reload(); }
    catch (cause) { setSummary(undefined); setRecords([]); throw cause; }
  }); }, [reload, run]);

  function resetForm() {
    setCreating(false);
    setValues({});
    setUpload(undefined);
    setRequirement('');
  }

  async function create() {
    const fields = Object.fromEntries(section.fields.flatMap<[string, RecordValue]>((field) => {
      const value = values[field.key]?.trim() ?? '';
      if (!value && field.optional) return [];
      if (field.numeric && !/^\d+$/.test(value)) throw new Error('Enter a whole number for ' + field.label.toLowerCase() + '.');
      if (field.key === 'findings') return [[field.key, value.split('\n').map((item) => item.trim()).filter(Boolean)]];
      if (field.key === 'applicable') return [[field.key, value === 'Yes']];
      return [[field.key, field.numeric ? Number(value) : value]];
    }));
    if (section.endpoint === 'compliance-evidence') {
      if (!upload || !requirement) throw new Error('Choose a requirement and file.');
      const body = new FormData();
      for (const [key, value] of Object.entries(fields)) body.append(key, String(value));
      body.append('requirement', requirement);
      if (Platform.OS === 'web') {
        if (!upload.file) throw new Error('The browser did not provide the selected file.');
        body.append('upload', upload.file, upload.name);
      } else {
        body.append('upload', { uri: upload.uri, name: upload.name, type: upload.mimeType ?? 'application/octet-stream' } as unknown as Blob);
      }
      await apiClient.post(section.endpoint + '/', body, { timeoutMs: 120000 });
    } else {
      await apiClient.post(section.endpoint + '/', { ...fields, project: projectId });
    }
    resetForm();
    await reload();
  }

  const canCreate = summary && (section.endpoint !== 'compliance-requirements' || summary.can_manage_requirements);
  return <Screen scroll><View style={styles.section}>
    <Button title="Refresh" disabled={busy} onPress={() => void run(reload)} />
    {error ? <Text accessibilityRole="alert">{error}</Text> : null}
    {busy && !summary ? <Text>Loading governance…</Text> : null}
    {summary ? <>
      <Text>{summary.covered_requirements} of {summary.applicable_requirements} applicable requirements covered</Text>
      <Text>{summary.passed_controls} of {summary.total_controls} control tests passed</Text>
      <View style={styles.choices}>{sections.map((entry) => <Button key={entry.endpoint} title={entry.title} disabled={busy || section === entry} onPress={() => {
        setRecords([]);
        setRemoving(undefined);
        resetForm();
        setSection(entry);
      }} />)}</View>
      <Text style={styles.heading}>{section.title}</Text>
      {!busy && records.length === 0 ? <Text>No records in this project.</Text> : null}
      {records.map((record) => <View key={record.id} style={styles.card}>
        {section.fields.map(({ key, label }) => record[key] != null ? <Text key={key}>{label} · {readable(record[key])}</Text> : null)}
        {((section.endpoint === 'compliance-requirements' && summary.can_manage_requirements)
          || (section.endpoint === 'compliance-evidence' && record.can_remove)) ? (
          removing === record.id ? <>
            <Text>{section.endpoint === 'compliance-requirements' ? 'Delete this requirement and its evidence?' : 'Delete this evidence record?'}</Text>
            <Button title="Confirm delete" disabled={busy} onPress={() => void run(async () => {
              await apiClient.delete(section.endpoint + '/' + encodeURIComponent(record.id) + '/');
              setRemoving(undefined);
              await reload();
            })} />
            <Button title="Cancel delete" disabled={busy} onPress={() => setRemoving(undefined)} />
          </> : <Button title="Delete record" disabled={busy} onPress={() => setRemoving(record.id)} />
        ) : null}
        {section.endpoint === 'project-risks' ? <Text>Status · {record.status}</Text> : null}
        {section.endpoint === 'compliance-evidence' ? <>
          <Text>Requirement · {requirements.find((row) => row.id === record.requirement)?.requirement_id ?? record.requirement}</Text>
          <Text>Review · {record.review_status}</Text>
          {typeof record.file_url === 'string' && /^https:\/\//i.test(record.file_url) ? <Button title="Open evidence file" disabled={busy} onPress={() => void run(() => Linking.openURL(String(record.file_url)))} /> : null}
          {summary.can_manage_requirements ? <View style={styles.choices}>
            {['APPROVED', 'REJECTED'].map((status) => <Button key={status} title={status === 'APPROVED' ? 'Approve' : 'Reject'} disabled={busy || record.review_status === status} onPress={() => void run(async () => {
              await apiClient.patch(section.endpoint + '/' + encodeURIComponent(record.id) + '/', { review_status: status });
              await reload();
            })} />)}
          </View> : null}
        </> : null}
      </View>)}
      {canCreate && !creating ? <Button title="Add record" disabled={busy} onPress={() => setCreating(true)} /> : null}
      {canCreate && creating ? <>
        {section.fields.map((field) => <View key={field.key} style={styles.section}>
          <Text>{field.label}</Text>
          {field.choices ? <View style={styles.choices}>{field.choices.map((choice) => <Button key={choice} title={choiceLabels[choice] ?? choice} disabled={busy || values[field.key] === choice} onPress={() => setValues({ ...values, [field.key]: choice })} />)}</View>
            : <TextInput accessibilityLabel={field.label} value={values[field.key] ?? ''} editable={!busy} keyboardType={field.numeric ? 'number-pad' : 'default'} multiline={field.key === 'findings'} onChangeText={(value) => setValues({ ...values, [field.key]: value })} style={styles.input} />}
        </View>)}
        {section.endpoint === 'compliance-evidence' ? <>
          <Text>{requirements.length ? 'Select requirement' : 'Add a requirement before uploading evidence.'}</Text>
          <View style={styles.choices}>{requirements.map((row) => <Button key={row.id} title={String(row.requirement_id)} disabled={busy || requirement === row.id} onPress={() => setRequirement(row.id)} />)}</View>
          <Button title={upload?.name ?? 'Choose evidence file'} disabled={busy} onPress={() => void run(async () => {
            const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
            if (!result.canceled) setUpload(result.assets[0]);
          })} />
        </> : null}
        <Button title="Save record" disabled={busy || section.fields.some((field) => !field.optional && !values[field.key]?.trim())} onPress={() => void run(create)} />
        <Button title="Cancel" disabled={busy} onPress={resetForm} />
      </> : null}
    </> : null}
  </View></Screen>;
}

const styles = StyleSheet.create({
  heading: { ...theme.typography.heading, color: theme.colors.text },
  section: { gap: theme.spacing.sm },
  choices: { gap: theme.spacing.sm, flexDirection: 'row', flexWrap: 'wrap' },
  card: { backgroundColor: theme.colors.primaryTint, padding: theme.spacing.sm, gap: theme.spacing.xs },
  input: { borderWidth: 1, borderColor: theme.colors.mutedText, padding: theme.spacing.sm, color: theme.colors.text },
});
