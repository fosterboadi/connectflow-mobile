import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiClient, chatApi } from '../api';
import { RetryState } from '../components/RetryState';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import type { AppStackParamList } from '../navigation/types';
import { theme } from '../theme';
import type { Channel } from '../types/api';

export function ForwardMessageScreen({ route, navigation }: NativeStackScreenProps<AppStackParamList, 'ForwardMessage'>) {
  const [channels, setChannels] = useState<Channel[] | null>(null);
  const [selection, setSelection] = useState<Channel | null>(null);
  const [query, setQuery] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const retryKeys = useRef(new Map<string, string>());
  const pendingRef = useRef(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setChannels(await chatApi.listChannels());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load channels.');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function forward(target: Channel) {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setError(null);
    try {
      const key = retryKeys.current.get(target.id) ?? randomUUID();
      retryKeys.current.set(target.id, key);
      await apiClient.post(`messages/${encodeURIComponent(route.params.messageId)}/forward/`, {
        target_channel_id: target.id, client_message_id: key,
      });
      navigation.replace('ConversationDetail', { channelId: target.id, title: target.display_name || target.name });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to forward the message.');
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  if (!channels) return <Screen>{error ? <RetryState message={error} onRetry={() => void load()} /> : <StateView loading title="Loading channels" />}</Screen>;
  return <Screen>
    <TextInput accessibilityLabel="Filter channels" placeholder="Filter channels" style={styles.input} value={query} onChangeText={setQuery} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {selection ? <View style={styles.row}>
      <Text>Forward to {selection.display_name || selection.name}?</Text>
      <Pressable accessibilityRole="button" disabled={pending} onPress={() => void forward(selection)}><Text style={styles.action}>{pending ? 'Forwarding…' : 'Confirm forward'}</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={pending} onPress={() => setSelection(null)}><Text style={styles.action}>Cancel</Text></Pressable>
    </View> : null}
    <FlatList
      data={channels.filter((channel) => (channel.display_name || channel.name).toLowerCase().includes(query.trim().toLowerCase()))}
      keyExtractor={(channel) => channel.id}
      ListEmptyComponent={<StateView title="No matching channels" />}
      renderItem={({ item }) => <Pressable accessibilityRole="button" style={styles.row}
        disabled={pending} onPress={() => { setError(null); setSelection(item); }}>
        <Text style={styles.action}>{item.display_name || item.name}</Text>
      </Pressable>}
    />
  </Screen>;
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderColor: theme.colors.border, padding: 10, borderRadius: 8, color: theme.colors.text },
  row: { backgroundColor: theme.colors.surface, borderRadius: 10, padding: 10, marginVertical: 4, gap: 8 },
  action: { color: theme.colors.primary, fontWeight: '700' },
  error: { color: theme.colors.danger, marginTop: 8 },
});
