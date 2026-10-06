import { useCallback, useEffect, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { chatApi } from '../api';
import { RetryState } from '../components/RetryState';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import type { AppStackParamList } from '../navigation/types';
import type { Message } from '../types/api';
import { theme } from '../theme';

type Props = NativeStackScreenProps<AppStackParamList, 'ConversationDetail'>;

export function ConversationDetailScreen({ route }: Props): React.JSX.Element {
  const { channelId } = route.params;
  const [messages, setMessages] = useState<Message[]>([]);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try { setMessages(await chatApi.listMessages(channelId)); }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Unable to load messages.'); }
    finally { setLoading(false); }
  }, [channelId]);

  useEffect(() => { void load(); }, [load]);

  async function send(): Promise<void> {
    const trimmed = content.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      const message = await chatApi.sendMessage(channelId, trimmed);
      setMessages((current) => [...current, message]);
      setContent('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to send message.');
    } finally { setSending(false); }
  }

  if (loading) return <Screen><StateView title="Loading messages" loading /></Screen>;
  if (error && messages.length === 0) return <Screen><RetryState message={error} onRetry={() => void load()} /></Screen>;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}>
      <Screen>
        <FlatList
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={messages.length === 0 ? styles.empty : undefined}
          ListEmptyComponent={<StateView title="No messages yet" message="Start the conversation." />}
          renderItem={({ item }) => (
            <View style={styles.message}>
              <Text style={styles.sender}>{item.sender_details.full_name || item.sender_details.username}</Text>
              <Text style={styles.content}>{item.is_deleted ? 'This message was deleted.' : item.content}</Text>
              <Text style={styles.time}>{new Date(item.created_at).toLocaleString()}</Text>
            </View>
          )}
        />
        <View style={styles.composer}>
          <TextInput editable={!sending} multiline placeholder="Write a message..." value={content} onChangeText={setContent} style={styles.input} />
          <Pressable disabled={sending || !content.trim()} onPress={() => void send()} style={({ pressed }) => [styles.send, pressed && styles.pressed, (!content.trim() || sending) && styles.disabled]}>
            <Text style={styles.sendText}>Send</Text>
          </Pressable>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  empty: { flex: 1 },
  message: { backgroundColor: theme.colors.surface, borderRadius: 10, marginBottom: theme.spacing.sm, padding: theme.spacing.md },
  sender: { ...theme.typography.caption, color: theme.colors.primary, fontWeight: '700' },
  content: { ...theme.typography.body, color: theme.colors.text, marginTop: theme.spacing.xs },
  time: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: theme.spacing.xs },
  composer: { alignItems: 'flex-end', flexDirection: 'row', gap: theme.spacing.sm, paddingTop: theme.spacing.sm },
  input: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 8, borderWidth: 1, color: theme.colors.text, flex: 1, maxHeight: 100, padding: theme.spacing.sm },
  send: { backgroundColor: theme.colors.primary, borderRadius: 8, padding: theme.spacing.sm },
  pressed: { opacity: 0.8 },
  disabled: { backgroundColor: theme.colors.disabled },
  sendText: { color: theme.colors.surface, fontWeight: '700' },
});
