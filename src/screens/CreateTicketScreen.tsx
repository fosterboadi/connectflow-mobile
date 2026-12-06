import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiClient } from '../api';
import { Screen } from '../components/Screen';
import type { AppStackParamList } from '../navigation/types';
import { theme } from '../theme';

const categories = [
  ['TECHNICAL', 'Technical'], ['ACCOUNT', 'Account'], ['BILLING', 'Billing'],
  ['FEATURE', 'Feature request'], ['OTHER', 'Other'],
] as const;

export function CreateTicketScreen({ navigation }: NativeStackScreenProps<AppStackParamList, 'CreateTicket'>) {
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<(typeof categories)[number][0]>('TECHNICAL');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (submitting || !subject.trim() || !content.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const ticket = await apiClient.post<{ id: string }>('tickets/', {
        subject: subject.trim(), initial_message: content.trim(), category,
      });
      navigation.replace('FeatureList', { featureKey: 'support', itemId: ticket.id });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to open the support ticket.');
    } finally {
      setSubmitting(false);
    }
  }

  return <Screen scroll>
    <Text style={styles.label}>Subject</Text>
    <TextInput accessibilityLabel="Subject" editable={!submitting} maxLength={255} value={subject} onChangeText={setSubject} style={styles.input} />
    <Text style={styles.label}>Category</Text>
    {categories.map(([value, label]) => <Pressable key={value} accessibilityRole="button"
      accessibilityState={{ selected: category === value }} disabled={submitting} onPress={() => setCategory(value)} style={styles.option}>
      <Text style={styles.label}>{label}{category === value ? ' ✓' : ''}</Text>
    </Pressable>)}
    <Text style={styles.label}>Message</Text>
    <TextInput accessibilityLabel="Message" editable={!submitting} maxLength={10000} multiline value={content} onChangeText={setContent} style={[styles.input, styles.message]} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <Pressable accessibilityRole="button" disabled={submitting || !subject.trim() || !content.trim()} onPress={() => void submit()} style={styles.option}>
      <Text style={styles.label}>{submitting ? 'Submitting…' : 'Submit ticket'}</Text>
    </Pressable>
  </Screen>;
}

const styles = StyleSheet.create({
  label: { color: theme.colors.text, fontWeight: '700' },
  input: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 12, padding: theme.spacing.md, marginVertical: theme.spacing.sm, color: theme.colors.text },
  option: { backgroundColor: theme.colors.primaryTint, padding: theme.spacing.sm, marginVertical: 3, borderRadius: 10 },
  message: { minHeight: 110, textAlignVertical: 'top' },
  error: { color: theme.colors.danger },
});
