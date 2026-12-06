import { useCallback, useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { listApiRecords } from '../api/resources';
import { env } from '../config';
import { apiClient } from '../api';
import { RetryState } from '../components/RetryState';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import { featureCatalog } from '../features/catalog';
import type { AppStackParamList } from '../navigation/types';
import { theme } from '../theme';

type Props = NativeStackScreenProps<AppStackParamList, 'FeatureList'>;
type Row = Record<string, unknown>;

function valueAt(row: Row, path: string): string {
  const value = path.split('.').reduce<unknown>((current, key) => current && typeof current === 'object' ? (current as Row)[key] : undefined, row);
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return '—';
  return String(value);
}

export function FeatureListScreen({ route, navigation }: Props): React.JSX.Element {
  const feature = useMemo(() => featureCatalog.find((item) => item.key === route.params.featureKey), [route.params.featureKey]);
  const { itemId } = route.params;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reply, setReply] = useState('');
  const [replying, setReplying] = useState(false);
  const [acknowledging, setAcknowledging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    if (!feature) return;
    setError(null);
    if (refresh) setRefreshing(true); else setLoading(true);
    try {
      setRows(itemId
        ? [await apiClient.get<Row>(feature.endpoint + encodeURIComponent(itemId) + '/')]
        : await listApiRecords<Row>(feature.endpoint));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : `Unable to load ${feature.title.toLowerCase()}.`);
    } finally { setLoading(false); setRefreshing(false); }
  }, [feature, itemId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function acknowledgeAnnouncement(id: string) {
    if (acknowledging) return;
    setAcknowledging(true);
    setError(null);
    try {
      const announcement = await apiClient.post<Row>(`announcements/${encodeURIComponent(id)}/acknowledge/`);
      setRows([announcement]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to acknowledge this announcement.');
    } finally {
      setAcknowledging(false);
    }
  }

  async function sendSupportReply(id: string) {
    if (replying || !reply.trim()) return;
    setReplying(true);
    setError(null);
    try {
      const message = await apiClient.post<Row>(`tickets/${encodeURIComponent(id)}/add_message/`, { content: reply.trim() });
      setRows((current) => current.map((ticket) => ({
        ...ticket,
        status: message.ticket_status ?? ticket.status,
        messages: [...(Array.isArray(ticket.messages) ? ticket.messages : []), message],
      })));
      setReply('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to send the reply.');
    } finally {
      setReplying(false);
    }
  }

  async function openResource(url: string) {
    try {
      const target = new URL(url, env.apiUrl);
      if (!['https:', 'http:'].includes(target.protocol)) throw new Error('Unsupported resource link');
      await Linking.openURL(target.href);
    } catch {
      setError('Unable to open this resource.');
    }
  }
  if (!feature) return <Screen><StateView title="Module unavailable" message="This workspace module is not configured." /></Screen>;
  if (loading) return <Screen><StateView title={`Loading ${feature.title.toLowerCase()}`} loading /></Screen>;
  if (error && !rows.length) return <Screen><RetryState message={error} onRetry={() => void load()} /></Screen>;
  return (
    <Screen>
      {!itemId ? <Text style={styles.description}>{feature.description}</Text> : null}
      {error ? <Text accessibilityRole="alert" style={styles.description}>{error}</Text> : null}
      {!itemId && feature.key === 'support' ? <Pressable accessibilityRole="button" onPress={() => navigation.navigate('CreateTicket')} style={styles.row}>
        <Text style={styles.link}>Create support ticket</Text>
      </Pressable> : null}
      {!itemId && feature.key === 'forms' ? <Pressable accessibilityRole="button" onPress={() => navigation.navigate('EditWorkspaceForm', {})} style={styles.row}>
        <Text style={styles.link}>Create form</Text>
      </Pressable> : null}
      <FlatList
        data={rows}
        keyExtractor={(item, index) => String(item.id ?? index)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
        ListEmptyComponent={<StateView title={`No ${feature.title.toLowerCase()} found`} message="Records will appear here when they are available to your account." />}
        ListFooterComponent={itemId && feature.key === 'support' && rows.length ? <View style={styles.row}>
          <Text style={styles.label}>Reply to support</Text>
          <TextInput accessibilityLabel="Support reply" editable={!replying} multiline maxLength={10000} value={reply} onChangeText={setReply} style={styles.value} />
          <Pressable accessibilityRole="button" disabled={replying || !reply.trim()} onPress={() => void sendSupportReply(itemId)}>
            <Text style={styles.link}>{replying ? 'Sending…' : 'Send reply'}</Text>
          </Pressable>
        </View> : null}
        renderItem={({ item }) => {
          const fields = itemId ? [...feature.fields, ...(feature.detailFields ?? [])] : feature.fields;
          const version = item.latest_version as { file_url?: string } | null | undefined;
          const fileUrl = feature.key === 'documents' ? version?.file_url : undefined;
          const formUrl = feature.key === 'forms' && item.is_public === true && item.require_login === false
            && item.is_active === true && item.accepts_responses === true && typeof item.share_link === 'string'
            ? '/f/' + encodeURIComponent(item.share_link) + '/' : undefined;
          const requiresAcknowledgement = itemId && feature.key === 'announcements' && item.require_acknowledgement === true;
          const content = (
            <View style={styles.row}>
              {fields.map((field) => <View key={field} style={styles.field}><Text style={styles.label}>{field.replaceAll('_', ' ').replaceAll('.', ' · ')}</Text><Text style={styles.value}>{valueAt(item, field)}</Text></View>)}
              {itemId && fileUrl ? <Pressable accessibilityRole="button" onPress={() => void openResource(fileUrl)}><Text style={styles.link}>Open document</Text></Pressable> : null}
              {requiresAcknowledgement ? item.acknowledged_at ? <Text style={styles.value}>Acknowledged</Text>
                : <Pressable accessibilityRole="button" disabled={acknowledging} onPress={() => void acknowledgeAnnouncement(itemId)}>
                  <Text style={styles.link}>{acknowledging ? 'Acknowledging…' : 'Acknowledge announcement'}</Text>
                </Pressable> : null}
              {itemId && formUrl ? <Pressable accessibilityRole="button" onPress={() => void openResource(formUrl)}><Text style={styles.link}>Open form</Text></Pressable> : null}
              {itemId && feature.key === 'support' && Array.isArray(item.messages) ? item.messages.filter((message) => message?.is_internal_note === false).map((message) => <Text key={message.id} style={styles.value}>{message.content}</Text>) : null}
              {!itemId ? <Text style={styles.link}>View details</Text> : null}
            </View>
          );
          if (itemId || (typeof item.id !== 'string' && typeof item.id !== 'number')) return content;
          const id = String(item.id);
          return <Pressable accessibilityRole="button" onPress={() => {
            if (feature.key === 'projects') navigation.navigate('ProjectDetail', { projectId: id, title: String(item.name ?? 'Project') });
            else if (feature.key === 'forms') navigation.navigate('WorkspaceForm', { formId: id });
            else navigation.push('FeatureList', { featureKey: feature.key, itemId: id });
          }}>{content}</Pressable>;
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { color: theme.colors.primary, fontWeight: '700', marginTop: theme.spacing.sm },
  description: { ...theme.typography.body, color: theme.colors.mutedText, marginBottom: theme.spacing.md },
  row: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 15, borderWidth: 1, marginBottom: theme.spacing.sm, padding: theme.spacing.md },
  field: { marginBottom: theme.spacing.sm },
  label: { ...theme.typography.caption, color: theme.colors.mutedText, textTransform: 'capitalize' },
  value: { ...theme.typography.body, color: theme.colors.text, marginTop: 2 },
});
