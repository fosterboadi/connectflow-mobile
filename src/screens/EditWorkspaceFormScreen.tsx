import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiClient } from '../api';
import { Screen } from '../components/Screen';
import type { AppStackParamList } from '../navigation/types';
import { theme } from '../theme';

type EditableField = { id: string; label: string; field_type: string; options: string[]; is_required: boolean };
type EditableForm = { id: string; title: string; description: string; accepts_responses: boolean; fields: EditableField[]; can_review: boolean };
const emptyField = { id: '', label: '', field_type: 'SHORT_TEXT', options: [], is_required: false };
const kinds = [
  ['SHORT_TEXT', 'Short text'], ['LONG_TEXT', 'Long text'], ['EMAIL', 'Email'], ['PHONE', 'Phone'],
  ['NUMBER', 'Number'], ['DROPDOWN', 'Dropdown'], ['MULTIPLE_CHOICE', 'Multiple choice'],
  ['CHECKBOXES', 'Checkboxes'], ['DATE', 'Date'], ['TIME', 'Time'], ['RATING', 'Rating'],
  ['SCALE', 'Scale'], ['SECTION', 'Section'],
] as const;

export function EditWorkspaceFormScreen({ route, navigation }: NativeStackScreenProps<AppStackParamList, 'EditWorkspaceForm'>) {
  const [form, setForm] = useState<EditableForm | null>(null);
  const [loading, setLoading] = useState(!!route.params.formId);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [editing, setEditing] = useState<EditableField | null>(null);
  const [options, setOptions] = useState('');
  const [deleting, setDeleting] = useState<{ id: string; kind: 'field' | 'form' } | null>(null);

  useEffect(() => {
    if (!route.params.formId) return;
    let active = true;
    setLoading(true);
    setError(null);
    void apiClient.get<EditableForm>(`forms/${encodeURIComponent(route.params.formId)}/`).then((result) => {
      if (!active) return;
      if (!result.can_review) throw new Error('Only the form owner can edit it.');
      setForm(result);
      setTitle(result.title);
      setDescription(result.description);
    }).catch((requestError: unknown) => {
      if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to load this form.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt, route.params.formId]);

  async function change(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to save the change.');
    } finally {
      setBusy(false);
    }
  }

  function saveForm() {
    void change(async () => {
      const fields = { title: title.trim(), description: description.trim() };
      const updated = form
        ? await apiClient.patch<EditableForm>(`forms/${form.id}/`, fields)
        : await apiClient.post<EditableForm>('forms/', { ...fields, accepts_responses: false });
      setForm(updated);
      setNotice('Form saved.');
    });
  }

  function saveField() {
    if (!form || !editing) return;
    void change(async () => {
      const payload = {
        label: editing.label.trim(), field_type: editing.field_type,
        is_required: editing.is_required, options: options.split('\n').map((option) => option.trim()).filter(Boolean),
      };
      const saved = editing.id
        ? await apiClient.patch<EditableField>(`form-fields/${editing.id}/`, payload)
        : await apiClient.post<EditableField>('form-fields/', { ...payload, form: form.id });
      setForm((current) => current && {
        ...current, fields: editing.id ? current.fields.map((field) => field.id === saved.id ? saved : field) : [...current.fields, saved],
      });
      setEditing(null);
    });
  }

  function reorder(index: number, delta: number) {
    if (!form) return;
    void change(async () => {
      const fieldIds = form.fields.map((field) => field.id);
      const item = fieldIds.splice(index, 1)[0];
      if (item === undefined) return;
      fieldIds.splice(index + delta, 0, item);
      setForm(await apiClient.put<EditableForm>(`forms/${form.id}/field-order/`, { field_ids: fieldIds }));
    });
  }

  function confirmDelete() {
    if (!deleting) return;
    void change(async () => {
      const { id, kind } = deleting;
      await apiClient.delete(`${kind === 'form' ? 'forms' : 'form-fields'}/${id}/`);
      setDeleting(null);
      if (kind === 'form') navigation.replace('FeatureList', { featureKey: 'forms' });
      else setForm((current) => current && { ...current, fields: current.fields.filter((field) => field.id !== id) });
    });
  }

  if (loading) return <Screen><Text>Loading form editor…</Text></Screen>;
  if (route.params.formId && !form) return <Screen>
    <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
    <Action label="Retry" onPress={() => setAttempt((count) => count + 1)} />
  </Screen>;
  return <Screen scroll>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {notice ? <Text accessibilityLiveRegion="polite">{notice}</Text> : null}
    <TextInput accessibilityLabel="Form title" placeholder="Form title" style={styles.input} maxLength={255} editable={!busy} value={title} onChangeText={setTitle} />
    <TextInput accessibilityLabel="Form description" placeholder="Description" style={styles.input} multiline editable={!busy} value={description} onChangeText={setDescription} />
    <Action label={form ? 'Save form details' : 'Create draft'} disabled={busy || !title.trim()} onPress={saveForm} />
    {form ? <>
      <Action label={form.accepts_responses ? 'Stop accepting responses' : 'Accept responses'} disabled={busy} onPress={() => void change(async () => {
        setForm(await apiClient.patch<EditableForm>(`forms/${form.id}/`, { accepts_responses: !form.accepts_responses }));
      })} />
      <Action label="Preview form" disabled={busy} onPress={() => navigation.replace('WorkspaceForm', { formId: form.id })} />
      <Text accessibilityRole="header" style={styles.heading}>Fields</Text>
      {form.fields.map((field, index) => (
        <View key={field.id} style={styles.card}>
          <Text style={styles.label}>{field.label}</Text>
          <View style={styles.actions}>
            <Action label="Edit" disabled={busy} onPress={() => { setEditing(field); setOptions(field.options.join('\n')); }} />
            <Action label="Up" disabled={busy || index === 0} onPress={() => reorder(index, -1)} />
            <Action label="Down" disabled={busy || index === form.fields.length - 1} onPress={() => reorder(index, 1)} />
            <Action label="Remove" disabled={busy} onPress={() => setDeleting({ id: field.id, kind: 'field' })} />
          </View>
        </View>
      ))}
      <Action label="Add field" disabled={busy} onPress={() => { setEditing(emptyField); setOptions(''); }} />
      {editing ? <View style={styles.card}>
        <TextInput accessibilityLabel="Field label" placeholder="Field label" style={styles.input} maxLength={300}
          editable={!busy} value={editing.label} onChangeText={(label) => setEditing((field) => field && { ...field, label })} />
        <View style={styles.actions}>{kinds.map(([kind, label]) => <Action key={kind} disabled={busy}
          label={editing.field_type === kind ? `${label} ✓` : label} onPress={() => setEditing((field) => field && { ...field, field_type: kind })} />)}</View>
        {['DROPDOWN', 'MULTIPLE_CHOICE', 'CHECKBOXES'].includes(editing.field_type) ? <TextInput accessibilityLabel="Choices" placeholder="One choice per line"
          style={styles.input} multiline editable={!busy} value={options} onChangeText={setOptions} /> : null}
        <Action label={editing.is_required ? 'Required ✓' : 'Mark required'} disabled={busy}
          onPress={() => setEditing((field) => field && { ...field, is_required: !field.is_required })} />
        <View style={styles.actions}>
          <Action label="Save field" disabled={busy || !editing.label.trim()} onPress={saveField} />
          <Action label="Cancel" disabled={busy} onPress={() => setEditing(null)} />
        </View>
      </View> : null}
      <Action label="Delete form" disabled={busy} onPress={() => setDeleting({ id: form.id, kind: 'form' })} />
    </> : null}
    {deleting ? <View style={styles.card}>
      <Text>{deleting.kind === 'form' ? 'Delete this form and its responses?' : 'Remove this field from the form?'}</Text>
      <Action label="Confirm deletion" disabled={busy} onPress={confirmDelete} />
      <Action label="Keep" disabled={busy} onPress={() => setDeleting(null)} />
    </View> : null}
  </Screen>;
}

function Action({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.action, disabled && styles.disabled]}>
    <Text style={styles.label}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  heading: { ...theme.typography.heading, color: theme.colors.text, marginTop: 12 },
  label: { color: theme.colors.text, fontWeight: '700' },
  input: { padding: 10, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 8, marginVertical: 4, color: theme.colors.text },
  card: { padding: 10, marginVertical: 5, borderRadius: 10, backgroundColor: theme.colors.surface, gap: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  action: { padding: 8, borderRadius: 8, backgroundColor: theme.colors.primaryTint, marginVertical: 4 },
  disabled: { opacity: 0.5 },
  error: { color: theme.colors.danger, marginVertical: 8 },
});
