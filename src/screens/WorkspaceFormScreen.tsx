import { useCallback, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiClient } from '../api';
import { env } from '../config';
import { listApiRecords } from '../api/resources';
import { RetryState } from '../components/RetryState';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import type { AppStackParamList } from '../navigation/types';
import { theme } from '../theme';
import { exportCsv } from '../utils/csvExport';

type Answer = string | string[];
type Answers = Record<string, Answer>;
type Field = {
  id: string;
  label: string;
  is_required: boolean;
  field_type: string;
  placeholder: string;
  help_text: string;
  options: string[];
  max_length: number | null;
  show_if_field: string | null;
  show_if_value: string;
};
type WorkspaceForm = { title: string; description: string; fields: Field[]; is_accepting_responses: boolean; can_review: boolean; share_link: string; is_public: boolean; require_login: boolean };
type Submission = { id: string; respondent_name: string; submitted_at: string; answers: Answers };

function fieldVisible(field: Field, fields: Field[], answers: Answers, visited = new Set([field.id])): boolean {
  if (!field.show_if_field) return true;
  const parent = fields.find((item) => item.id === field.show_if_field);
  if (!parent || visited.has(parent.id) || !fieldVisible(parent, fields, answers, new Set([...visited, parent.id]))) return false;
  const selected = answers[parent.id];
  return Array.isArray(selected) ? selected.includes(field.show_if_value) : selected === field.show_if_value;
}

export function WorkspaceFormScreen({ route, navigation }: NativeStackScreenProps<AppStackParamList, 'WorkspaceForm'>) {
  const endpoint = `forms/${encodeURIComponent(route.params.formId)}/`;
  const [form, setForm] = useState<WorkspaceForm | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [responses, setResponses] = useState<Submission[] | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    setForm(null);
    setError(null);
    setAnswers({});
    setResponses(null);
    setSubmitted(false);
    void apiClient.get<WorkspaceForm>(endpoint).then((result) => {
      if (active) setForm(result);
    }).catch((requestError: unknown) => {
      if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to load this form.');
    });
    return () => { active = false; };
  }, [attempt, endpoint]));

  async function submit() {
    if (submitting || submitted) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.post(endpoint + 'submit/', { answers });
      setSubmitted(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to submit your response.');
    } finally {
      setSubmitting(false);
    }
  }

  async function review() {
    if (reviewing) return;
    setReviewing(true);
    setError(null);
    try {
      setResponses(await listApiRecords<Submission>(endpoint + 'responses/'));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load responses.');
    } finally {
      setReviewing(false);
    }
  }

  async function download() {
    if (!form || !responses || exporting) return;
    setExporting(true);
    setError(null);
    try {
      const questions = form.fields.filter((field) => field.field_type !== 'SECTION');
      const titles = ['Respondent', 'Submitted at', ...questions.map((field) => field.label)];
      const fields = responses.map((response) => [response.respondent_name, response.submitted_at, ...questions.map((field) => {
        const answer = response.answers[field.id];
        return Array.isArray(answer) ? answer.join('; ') : answer ?? '';
      })]);
      await exportCsv(`form-${route.params.formId.replace(/[^a-f0-9-]/gi, '')}-responses.csv`, [titles, ...fields]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to export responses.');
    } finally {
      setExporting(false);
    }
  }

  if (!form) return <Screen>{error ? <RetryState message={error} onRetry={() => setAttempt((value) => value + 1)} /> : <StateView title="Loading form" loading />}</Screen>;
  const requiredFile = form.fields.some((field) => field.field_type === 'FILE' && field.is_required && fieldVisible(field, form.fields, answers));
  return <Screen scroll>
    <Text accessibilityRole="header" style={styles.heading}>{form.title}</Text>
    {form.description ? <Text>{form.description}</Text> : null}
    {form.is_public && !form.require_login && form.share_link ? (
      <Action label="Open public form" onPress={() => {
        try {
          const url = new URL(`/f/${encodeURIComponent(form.share_link)}/`, env.apiUrl);
          if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported form link.');
          void Linking.openURL(url.href).catch(() => setError('Unable to open the public form.'));
        } catch {
          setError('Unable to open the public form.');
        }
      }} />
    ) : null}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {form.can_review && !responses ? <Action label="Edit form" onPress={() => navigation.navigate('EditWorkspaceForm', { formId: route.params.formId })} /> : null}
    {form.can_review ? <Action label={responses ? 'Return to form' : 'View responses'} disabled={reviewing}
      onPress={() => { if (responses) setResponses(null); else void review(); }} /> : null}
    {responses ? <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.heading}>Response summary</Text>
      <Text>{responses.length} responses</Text>
      {form.fields.filter((field) => field.field_type !== 'SECTION').map((field) => {
        const answered = responses.filter((response) => {
          const answer = response.answers[field.id];
          return Array.isArray(answer) ? answer.length > 0 : !!answer;
        }).length;
        return <Text key={field.id}>{field.label}: {answered} answered</Text>;
      })}
      <Action label={exporting ? 'Exporting…' : 'Export CSV'} disabled={exporting || !responses.length} onPress={() => void download()} />
    </View> : null}
    {responses ? responses.length ? responses.map((response) => <View key={response.id} style={styles.card}>
      <Text style={styles.heading}>{response.respondent_name || 'Anonymous'}</Text>
      <Text>{new Date(response.submitted_at).toLocaleString()}</Text>
      {Object.entries(response.answers).map(([fieldId, answer]) => <Text key={fieldId}>
        {form.fields.find((field) => field.id === fieldId)?.label ?? 'Archived field'}: {Array.isArray(answer) ? answer.join(', ') : answer}
      </Text>)}
    </View>) : <StateView title="No responses yet" /> : submitted ? <StateView title="Response submitted" />
      : !form.is_accepting_responses ? <StateView title="This form is closed" />
      : <>
        {form.fields.filter((field) => fieldVisible(field, form.fields, answers)).map((field) => (
          <FieldInput key={field.id} field={field} value={answers[field.id] ?? ''} disabled={submitting}
            onChange={(value) => setAnswers((current) => ({ ...current, [field.id]: value }))} />
        ))}
        {requiredFile ? <Text accessibilityRole="alert" style={styles.error}>A visible answer requires a file upload. Native file answers are unavailable.</Text> : null}
        <Action label={submitting ? 'Submitting…' : 'Submit response'} disabled={submitting || requiredFile} onPress={() => void submit()} />
      </>}
  </Screen>;
}

function FieldInput({ field, value, onChange, disabled }: { field: Field; value: Answer; onChange: (answer: Answer) => void; disabled: boolean }) {
  const label = field.label + (field.is_required ? ' *' : '');
  if (field.field_type === 'SECTION') return <Text accessibilityRole="header" style={styles.heading}>{field.label}</Text>;
  if (field.field_type === 'FILE') return <Text>{field.label} · File upload unavailable</Text>;
  const options = field.field_type === 'RATING' ? ['1', '2', '3', '4', '5'] : field.options;
  const choice = ['RATING', 'CHECKBOXES', 'MULTIPLE_CHOICE', 'DROPDOWN'].includes(field.field_type);
  return <View style={styles.card}>
    <Text style={styles.label}>{label}</Text>
    {field.help_text ? <Text>{field.help_text}</Text> : null}
    {choice ? options.map((option) => {
      const selected = Array.isArray(value) ? value.includes(option) : value === option;
      return <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected }} disabled={disabled} style={styles.action}
        onPress={() => {
          if (field.field_type !== 'CHECKBOXES') onChange(option);
          else {
            const current = Array.isArray(value) ? value : [];
            onChange(selected ? current.filter((item) => item !== option) : [...current, option]);
          }
        }}><Text>{option}{selected ? ' ✓' : ''}</Text></Pressable>;
    }) : <TextInput accessibilityLabel={label}
      value={typeof value === 'string' ? value : ''} onChangeText={onChange} editable={!disabled}
      maxLength={field.max_length ?? 10000} multiline={field.field_type === 'LONG_TEXT'}
      placeholder={field.placeholder || (field.field_type === 'DATE' ? 'YYYY-MM-DD' : field.field_type === 'TIME' ? 'HH:mm' : undefined)}
      keyboardType={field.field_type === 'EMAIL' ? 'email-address' : ['NUMBER', 'SCALE'].includes(field.field_type) ? 'numeric' : field.field_type === 'PHONE' ? 'phone-pad' : 'default'}
      style={styles.input} />}
  </View>;
}

function Action({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={styles.action}>
    <Text style={styles.label}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  heading: { color: theme.colors.text, ...theme.typography.heading },
  label: { color: theme.colors.text, fontWeight: '700' },
  input: { padding: 10, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 8, color: theme.colors.text },
  card: { padding: 10, marginVertical: 5, borderRadius: 10, backgroundColor: theme.colors.surface, gap: 6 },
  action: { padding: 10, borderRadius: 8, backgroundColor: theme.colors.primaryTint, marginVertical: 4 },
  error: { color: theme.colors.danger, marginVertical: 8 },
});
