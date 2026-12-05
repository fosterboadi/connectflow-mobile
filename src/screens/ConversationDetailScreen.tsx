import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { chatApi } from '../api';
import { RetryState } from '../components/RetryState';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import type { AppStackParamList } from '../navigation/types';
import type { Message } from '../types/api';
import { ChatSocket, socketEventToMessage, type ConnectionState } from '../realtime';
import { theme } from '../theme';
import { useAuth } from '../state/AuthContext';

type Props = NativeStackScreenProps<AppStackParamList, 'ConversationDetail'>;

function formatMessageDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

function isNewMessageDay(current: Message, previous?: Message): boolean {
  return !previous || new Date(current.created_at).toDateString() !== new Date(previous.created_at).toDateString();
}

export function ConversationDetailScreen({ route, navigation }: Props): React.JSX.Element {
  const { channelId } = route.params;
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [connection, setConnection] = useState<ConnectionState>('idle');
  const [typing, setTyping] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [savedMessageIds, setSavedMessageIds] = useState<string[]>([]);
  const socketRef = useRef<ChatSocket | null>(null);
  const visibleMessages = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    if (!normalizedQuery) return messages;
    return messages.filter((message) => `${message.content} ${message.sender_details.full_name} ${message.sender_details.username}`.toLowerCase().includes(normalizedQuery));
  }, [messages, searchQuery]);

  const load = useCallback(async () => {
    setError(null);
    try { setMessages(await chatApi.listMessages(channelId)); }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Unable to load messages.'); }
    finally { setLoading(false); }
  }, [channelId]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const socket = new ChatSocket({
      channelId,
      onStateChange: setConnection,
      onEvent: (event) => {
        if (event.type === 'chat_message') {
          setMessages((current) => current.some((message) => message.id === event.message_id) ? current : [...current, socketEventToMessage(event, channelId)]);
        } else if (event.type === 'message_update') {
          setMessages((current) => current.map((message) => message.id === event.message_id ? { ...message, content: event.message } : message));
        } else if (event.type === 'message_deleted') {
          setMessages((current) => current.map((message) => message.id === event.message_id ? { ...message, is_deleted: true } : message));
        } else if (event.type === 'typing' && String(event.sender_id) !== String(user?.id)) {
          setTyping(event.is_typing ? event.sender_name : null);
        }
      },
    });
    socketRef.current = socket;
    socket.connect();
    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, [channelId, user?.id]);

  async function send(): Promise<void> {
    const trimmed = content.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setSendError(null);
    try {
      const message = await chatApi.sendMessage(channelId, trimmed, replyTo?.id ?? null);
      setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
      setContent('');
      setReplyTo(null);
    } catch (requestError) {
      setSendError(requestError instanceof Error ? requestError.message : 'Unable to send message.');
    } finally { setSending(false); }
  }

  function updateContent(value: string): void {
    setContent(value);
    socketRef.current?.send({ type: 'typing', message: '', is_typing: value.trim().length > 0 });
  }

  function showMessageActions(message: Message): void {
    const isSaved = savedMessageIds.includes(message.id);
    Alert.alert(
      message.sender_details.full_name || message.sender_details.username,
      message.is_deleted ? 'This message was deleted.' : message.content,
      [
        { text: 'Reply', onPress: () => setReplyTo(message) },
        { text: isSaved ? 'Remove from follow-up' : 'Save for follow-up', onPress: () => setSavedMessageIds((current) => isSaved ? current.filter((id) => id !== message.id) : [...current, message.id]) },
        { text: 'Cancel', style: 'cancel' },
      ],
    );
  }

  async function refresh(): Promise<void> {
    setRefreshing(true);
    try { await load(); } finally { setRefreshing(false); }
  }

  if (loading) return <Screen><StateView title="Loading messages" loading /></Screen>;
  if (error && messages.length === 0) return <Screen><RetryState message={error} onRetry={() => void load()} /></Screen>;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}>
      <Screen>
        <View style={styles.channelHeader}>
          <View style={styles.channelBadge}><Text style={styles.channelBadgeText}>#</Text></View>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate('ChannelInfo', { channelId, title: route.params.title })} style={styles.channelCopy}><Text style={styles.channelTitle}>{route.params.title}</Text><Text style={styles.channelSubtitle}>Tap for chat info</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: searchOpen }} accessibilityLabel={searchOpen ? "Close message search" : "Search messages"} onPress={() => { setSearchOpen((current) => !current); if (searchOpen) setSearchQuery(''); }}><Text style={styles.headerAction}>⌕</Text></Pressable>
        </View>
        <View style={styles.statusBar}>
          <View style={[styles.statusDot, connection === 'connected' && styles.connectedDot]} />
          <Text style={styles.statusText}>{connection === 'connected' ? 'Live conversation' : connection === 'reconnecting' || connection === 'connecting' ? 'Connecting…' : 'Offline mode'}</Text>
          {connection === 'connecting' || connection === 'reconnecting' ? <ActivityIndicator color={theme.colors.primary} size="small" /> : null}
        </View>
        {searchOpen ? (
          <View style={styles.messageSearch}>
            <TextInput accessibilityLabel="Search messages in this conversation" autoCapitalize="none" onChangeText={setSearchQuery} placeholder="Search this conversation" placeholderTextColor={theme.colors.mutedText} style={styles.messageSearchInput} value={searchQuery} />
            {searchQuery ? <Text style={styles.resultCount}>{visibleMessages.length}</Text> : null}
          </View>
        ) : null}
        <FlatList
          data={visibleMessages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={messages.length === 0 ? styles.empty : styles.messages}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
          ListEmptyComponent={<StateView title={searchQuery ? 'No matching messages' : 'No messages yet'} message={searchQuery ? 'Try another word or teammate name.' : 'Start the conversation.'} />}
          renderItem={({ item, index }) => {
            const own = String(item.sender) === String(user?.id);
            return (
            <View>
              {isNewMessageDay(item, visibleMessages[index - 1]) ? <View style={styles.dateDivider}><Text style={styles.dateLabel}>{formatMessageDate(item.created_at)}</Text></View> : null}
            <Pressable onLongPress={() => showMessageActions(item)} style={({ pressed }) => [styles.messageRow, own && styles.ownRow, pressed && styles.messagePressed]}>
                      <View style={[styles.message, own && styles.ownMessage]}>
                <View style={styles.messageHeader}>
                  {!own ? <Text style={styles.sender}>{item.sender_details.full_name || item.sender_details.username}</Text> : null}
                  <Text style={styles.time}>{new Date(item.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text>
                </View>
                {item.parent_details ? <Text numberOfLines={1} style={styles.replyPreview}>Replying to {item.parent_details.sender_name}: {item.parent_details.content}</Text> : null}
                <Text style={[styles.content, own && styles.ownContent]}>{item.is_deleted ? 'This message was deleted.' : item.content}</Text>
                {item.reactions.length > 0 ? <View style={styles.reactions}>{item.reactions.map((reaction) => <View key={reaction.id} style={styles.reaction}><Text style={styles.reactionText}>{reaction.emoji} {reaction.username}</Text></View>)}</View> : null}
                {savedMessageIds.includes(item.id) ? <Text style={styles.savedLabel}>Saved for follow-up</Text> : null}
                {own ? <Text style={styles.messageStatus}>{item.status === 'SENT' ? '✓' : '…'}</Text> : null}
              </View>
            </Pressable>
            </View>
            );
          }}
        />
        {typing ? <Text style={styles.typing}>{typing} is typing…</Text> : null}
        {replyTo ? (
          <View style={styles.replyBar}>
            <View style={styles.replyAccent} />
            <View style={styles.replyCopy}><Text style={styles.replyLabel}>Replying to {replyTo.sender_details.full_name || replyTo.sender_details.username}</Text><Text numberOfLines={1} style={styles.replyText}>{replyTo.content}</Text></View>
            <Pressable accessibilityLabel="Cancel reply" onPress={() => setReplyTo(null)}><Text style={styles.cancel}>×</Text></Pressable>
          </View>
        ) : null}
        {error || sendError ? <Text accessibilityRole="alert" style={styles.inlineError}>{sendError || error}</Text> : null}
        <View style={styles.composer}>
          <Pressable accessibilityLabel="Message attachments" onPress={() => Alert.alert('Attachments', 'File sharing will be connected when the backend upload contract is available.')} style={styles.composerAction}><Text style={styles.composerActionText}>＋</Text></Pressable>
          <TextInput accessibilityLabel="Message" editable={!sending} multiline onChangeText={updateContent} placeholder="Share an update with your team..." placeholderTextColor={theme.colors.mutedText} value={content} style={styles.input} />
          <Pressable accessibilityRole="button" accessibilityLabel="Send message" disabled={sending || !content.trim()} onPress={() => void send()} style={({ pressed }) => [styles.send, pressed && styles.pressed, (!content.trim() || sending) && styles.disabled]}>
            <Text style={styles.sendText}>{sending ? '…' : '↑'}</Text>
          </Pressable>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  empty: { flex: 1 },
  channelHeader: { alignItems: 'center', borderBottomColor: theme.colors.border, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', marginBottom: theme.spacing.xs, paddingBottom: theme.spacing.sm },
  channelBadge: { alignItems: 'center', backgroundColor: '#E7EAF0', borderRadius: 21, height: 42, justifyContent: 'center', width: 42 },
  channelBadgeText: { color: theme.colors.primary, fontSize: 18, fontWeight: '700' },
  channelCopy: { flex: 1, marginLeft: theme.spacing.sm },
  channelTitle: { ...theme.typography.body, color: theme.colors.text, fontWeight: '700' },
  channelSubtitle: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: 2 },
  headerAction: { color: theme.colors.primary, fontSize: 24, paddingHorizontal: theme.spacing.sm },
  statusBar: { alignItems: 'center', flexDirection: 'row', gap: theme.spacing.xs, paddingBottom: theme.spacing.sm },
  statusDot: { backgroundColor: theme.colors.disabled, borderRadius: 4, height: 8, width: 8 },
  connectedDot: { backgroundColor: '#12B76A' },
  statusText: { ...theme.typography.caption, color: theme.colors.mutedText, flex: 1 },
  messageSearch: { alignItems: 'center', backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 10, borderWidth: 1, flexDirection: 'row', marginBottom: theme.spacing.sm, paddingHorizontal: theme.spacing.sm },
  messageSearchInput: { ...theme.typography.body, color: theme.colors.text, flex: 1, height: 44 },
  resultCount: { ...theme.typography.caption, color: theme.colors.mutedText, paddingHorizontal: theme.spacing.xs },
  messages: { paddingBottom: theme.spacing.sm },
  dateDivider: { alignItems: 'center', paddingVertical: theme.spacing.sm },
  dateLabel: { ...theme.typography.caption, backgroundColor: '#E1E5EB', borderRadius: 12, color: theme.colors.mutedText, overflow: 'hidden', paddingHorizontal: theme.spacing.sm, paddingVertical: 3 },
  messageRow: { alignItems: 'flex-start', marginBottom: 3 },
  ownRow: { alignItems: 'flex-end' },
  messagePressed: { opacity: 0.8 },
  message: { backgroundColor: '#E7E9ED', borderRadius: 16, borderTopLeftRadius: 5, maxWidth: '88%', paddingHorizontal: theme.spacing.sm, paddingVertical: 7 },
  ownMessage: { backgroundColor: '#DCE4F0', borderTopLeftRadius: 16, borderTopRightRadius: 5 },
  messageHeader: { alignItems: 'center', flexDirection: 'row', gap: theme.spacing.sm },
  sender: { ...theme.typography.caption, color: theme.colors.primary, fontWeight: '700' },
  ownSender: { color: '#DDE3EE' },
  content: { ...theme.typography.body, color: theme.colors.text, marginTop: theme.spacing.xs },
  ownContent: { color: theme.colors.text },
  time: { ...theme.typography.caption, color: theme.colors.mutedText },
  messageStatus: { ...theme.typography.caption, color: theme.colors.primary, fontSize: 11, marginLeft: 3, marginTop: -12, textAlign: 'right' },
  reactions: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs, marginTop: theme.spacing.sm },
  reaction: { backgroundColor: '#E5EAF1', borderColor: theme.colors.border, borderRadius: 12, borderWidth: 1, paddingHorizontal: theme.spacing.sm, paddingVertical: 2 },
  reactionText: { ...theme.typography.caption, color: theme.colors.mutedText, fontSize: 11 },
  savedLabel: { ...theme.typography.caption, color: theme.colors.primary, fontSize: 11, fontWeight: '700', marginTop: theme.spacing.xs },
  replyPreview: { ...theme.typography.caption, borderLeftColor: theme.colors.primary, borderLeftWidth: 2, color: theme.colors.mutedText, marginTop: theme.spacing.sm, paddingLeft: theme.spacing.sm },
  typing: { ...theme.typography.caption, color: theme.colors.mutedText, fontStyle: 'italic', paddingBottom: theme.spacing.xs },
  replyBar: { alignItems: 'center', backgroundColor: '#E8EBF0', borderRadius: 10, flexDirection: 'row', marginBottom: theme.spacing.xs, padding: theme.spacing.sm },
  replyAccent: { backgroundColor: theme.colors.primary, borderRadius: 2, height: 32, width: 3 },
  replyCopy: { flex: 1, marginLeft: theme.spacing.sm },
  replyLabel: { ...theme.typography.caption, color: theme.colors.primary, fontWeight: '700' },
  replyText: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: 2 },
  cancel: { color: theme.colors.mutedText, fontSize: 24, paddingHorizontal: theme.spacing.xs },
  inlineError: { ...theme.typography.caption, color: theme.colors.danger, marginBottom: theme.spacing.sm },
  composer: { alignItems: 'flex-end', borderTopColor: theme.colors.border, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', gap: theme.spacing.xs, paddingTop: theme.spacing.sm },
  composerAction: { alignItems: 'center', backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 22, borderWidth: 1, height: 44, justifyContent: 'center', width: 44 },
  composerActionText: { color: theme.colors.primary, fontSize: 25, fontWeight: '300' },
  input: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 22, borderWidth: 1, color: theme.colors.text, flex: 1, maxHeight: 120, minHeight: 44, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm },
  send: { alignItems: 'center', backgroundColor: theme.colors.primary, borderRadius: 22, height: 44, justifyContent: 'center', width: 44 },
  pressed: { opacity: 0.8 },
  disabled: { backgroundColor: theme.colors.disabled },
  sendText: { color: theme.colors.surface, fontSize: 22, fontWeight: '700' },
});
