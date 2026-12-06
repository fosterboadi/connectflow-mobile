import { randomUUID } from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { VoiceNoteButton, type VoiceNote } from '../components/VoiceNoteButton';
import Feather from '@expo/vector-icons/Feather';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, KeyboardAvoidingView, Linking, Platform, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { chatApi } from '../api';
import { RetryState } from '../components/RetryState';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import type { AppStackParamList } from '../navigation/types';
import { ApiError, type Message } from '../types/api';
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
  const [attachment, setAttachment] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [voice, setVoice] = useState<VoiceNote | null>(null);
  const [recording, setRecording] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [connection, setConnection] = useState<ConnectionState>('idle');
  const [typing, setTyping] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [actionMessageId, setActionMessageId] = useState<string | null>(null);
  const [savedOnly, setSavedOnly] = useState(false);
  const [messageEdit, setMessageEdit] = useState<{ id: string; text: string } | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<string | null>(null);
  const [messageActionPending, setMessageActionPending] = useState(false);
  const [pinning, setPinning] = useState(false);
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [reacting, setReacting] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const listRef = useRef<FlatList<Message> | null>(null);
  const scrollOnRender = useRef(true);
  const socketRef = useRef<ChatSocket | null>(null);
  const pendingLoad = useRef<Promise<void> | null>(null);
  const timelineRevision = useRef(0);
  const sendPending = useRef(false);
  const attemptedSend = useRef<{ id: string; channelId: string; body: string; parentId: string | null; mediaUri: string | null } | null>(null);
  const focused = useRef(false);
  const visibleMessages = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return messages.filter((message) => (
      (!savedOnly || message.is_starred)
      && (!pinnedOnly || message.is_pinned)
      && (!normalizedQuery || (!message.is_deleted && `${message.content} ${message.sender_details.full_name} ${message.sender_details.username}`.toLowerCase().includes(normalizedQuery)))
    ));
  }, [messages, pinnedOnly, savedOnly, searchQuery]);

  const load = useCallback(() => {
    if (pendingLoad.current) return pendingLoad.current;
    const revision = timelineRevision.current;
    const request = (async () => {
      try {
        const timeline = await chatApi.listMessages(channelId);
        if (revision === timelineRevision.current) setMessages(timeline);
        setError(null);
        const latest = timeline.reduce<Message | undefined>((newest, item) => !newest || item.created_at >= newest.created_at ? item : newest, undefined);
        if (latest && focused.current) {
          try {
            const channel = await chatApi.getChannel(channelId);
            if (channel.unread_count && focused.current) await chatApi.markChannelRead(channelId, latest.id);
          } catch (readError) {
            if (!(readError instanceof ApiError && (readError.status === 404 || readError.status === 405))) {
              setError('Messages loaded, but their read status could not be updated.');
            }
          }
        }
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : 'Unable to load messages.');
      } finally {
        pendingLoad.current = null;
        setLoading(false);
      }
    })();
    pendingLoad.current = request;
    return request;
  }, [channelId]);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    void load();

    const resume = () => {
      void load();
      void socketRef.current?.connect();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') resume();
    };
    const subscription = Platform.OS === 'web' ? null : AppState.addEventListener('change', (state) => {
      if (state === 'active') resume();
    });
    if (Platform.OS === 'web') {
      window.addEventListener('online', resume);
      document.addEventListener('visibilitychange', handleVisibility);
    }
    return () => {
      focused.current = false;
      subscription?.remove();
      if (Platform.OS === 'web') {
        window.removeEventListener('online', resume);
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [load]));

  useEffect(() => {
    const socket = new ChatSocket({
      channelId,
      onStateChange: (state) => {
        setConnection(state);
        if (state === 'connected' && focused.current) void load();
      },
      onEvent: (event) => {
        if (event.type === 'chat_message') {
          timelineRevision.current += 1;
          setMessages((current) => current.some((message) => message.id === event.message_id) ? current : [...current, socketEventToMessage(event, channelId)]);
          if (focused.current && String(event.sender_id) !== String(user?.id)) {
            void chatApi.markChannelRead(channelId, event.message_id).catch(() => {
              if (focused.current) setError('The new message arrived, but its read status could not be updated.');
            });
          }
        } else if (event.type === 'message_pinned' || event.type === 'message_unpinned') {
          timelineRevision.current += 1;
          setMessages((current) => current.map((message) => message.id === event.message_id
            ? { ...message, is_pinned: event.is_pinned } : message));
        } else if (event.type === 'reaction_update') {
          if (event.reaction_records) {
            timelineRevision.current += 1;
            const reactions = event.reaction_records;
            setMessages((current) => current.map((message) => message.id === event.message_id ? { ...message, reactions } : message));
          } else {
            void chatApi.messageDetails(event.message_id).then((updated) => {
              timelineRevision.current += 1;
              setMessages((current) => current.map((message) => message.id === updated.id
                ? { ...message, reactions: updated.reactions } : message));
            }).catch(() => { /* A later timeline refresh will reconcile reactions. */ });
          }
        } else if (event.type === 'message_update') {
          timelineRevision.current += 1;
          setMessages((current) => current.map((message) => message.id === event.message_id ? { ...message, content: event.message } : message));
        } else if (event.type === 'message_deleted') {
          timelineRevision.current += 1;
          setMessages((current) => current.map((message) => message.id === event.message_id ? { ...message, is_deleted: true } : message));
        } else if (event.type === 'typing' && String(event.sender_id) !== String(user?.id)) {
          setTyping(event.is_typing ? event.sender_name : null);
        }
      },
    });
    socketRef.current = socket;
    void socket.connect();
    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, [channelId, load, user?.id]);

  async function send(): Promise<void> {
    const trimmed = content.trim();
    if ((!trimmed && !attachment && !voice) || sendPending.current || recording) return;
    sendPending.current = true;
    setSending(true);
    setSendError(null);
    try {
      const parentId = replyTo?.id ?? null;
      const mediaUri = voice?.uri ?? attachment?.uri ?? null;
      let attempt = attemptedSend.current;
      if (!attempt || attempt.channelId !== channelId || attempt.body !== trimmed || attempt.parentId !== parentId || attempt.mediaUri !== mediaUri) {
        attempt = { id: randomUUID(), channelId, body: trimmed, parentId, mediaUri };
        attemptedSend.current = attempt;
      }
      let message: Message;
      if (attachment || voice) {
        const body = new FormData();
        body.append('channel', channelId);
        body.append('content', trimmed);
        body.append('client_message_id', attempt.id);
        if (parentId) body.append('parent_message', parentId);
        if (attachment?.file && Platform.OS === 'web') {
          body.append('file', attachment.file, attachment.name);
        } else {
          const file = voice
            ? { uri: voice.uri, type: 'audio/mp4', name: 'voice-message.m4a' }
            : { uri: attachment?.uri, type: attachment?.mimeType || 'application/octet-stream', name: attachment?.name };
          body.append('file', file as unknown as Blob);
        }
        if (voice) body.append('voice_duration', String(voice.duration));
        message = await chatApi.sendMedia(body);
      } else {
        message = await chatApi.sendMessage(channelId, trimmed, parentId, attempt.id);
      }
      attemptedSend.current = null;
      timelineRevision.current += 1;
      setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
      scrollOnRender.current = !searchQuery && !savedOnly;
      setContent('');
      setAttachment(null);
      setVoice(null);
      setReplyTo(null);
    } catch (requestError) {
      setSendError(requestError instanceof Error ? requestError.message : 'Unable to send message.');
    } finally {
      sendPending.current = false;
      setSending(false);
    }
  }

  async function chooseAttachment() {
    setSendError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (result.canceled || !result.assets[0]) return;
      const file = result.assets[0];
      if (file.size && file.size > 100 * 1024 * 1024) throw new Error('Choose a file no larger than 100 MB.');
      if (Platform.OS === 'web' && !file.file) throw new Error('The browser did not provide the selected file.');
      setAttachment(file);
      setVoice(null);
    } catch (requestError) {
      setSendError(requestError instanceof Error ? requestError.message : 'Unable to choose a file.');
    }
  }

  async function openMedia(url: string) {
    try {
      const target = new URL(url);
      if (target.protocol !== 'https:') throw new Error('Unsupported file URL.');
      await Linking.openURL(target.href);
    } catch {
      setSendError('Unable to open this file.');
    }
  }

  async function toggleSaved(item: Message): Promise<void> {
    if (savingId || item.is_deleted) return;
    setSavingId(item.id);
    setSendError(null);
    try {
      const result = await chatApi.toggleSavedMessage(item.id);
      timelineRevision.current += 1;
      setMessages((current) => current.map((message) => message.id === item.id ? { ...message, is_starred: result.is_starred } : message));
      setActionMessageId(null);
    } catch (saveError) {
      setSendError(saveError instanceof Error ? saveError.message : 'Unable to update saved messages.');
    } finally {
      setSavingId(null);
    }
  }

  function hasReaction(item: Message, emoji: string) {
    return item.reactions.some((reaction) => reaction.emoji === emoji && String(reaction.user) === String(user?.id));
  }

  async function togglePin(item: Message) {
    if (pinning) return;
    setPinning(true);
    setSendError(null);
    try {
      const result = await chatApi.setPinned(item.id, !item.is_pinned);
      timelineRevision.current += 1;
      setMessages((current) => current.map((message) => message.id === item.id
        ? { ...message, is_pinned: result.is_pinned } : message));
    } catch (requestError) {
      setSendError(requestError instanceof Error ? requestError.message : 'Unable to update the pin.');
    } finally {
      setPinning(false);
    }
  }

  async function react(item: Message, emoji: string) {
    if (reacting) return;
    setReacting(true);
    setSendError(null);
    try {
      const { reactions } = await chatApi.setReaction(item.id, emoji, !hasReaction(item, emoji));
      timelineRevision.current += 1;
      setMessages((current) => current.map((message) => message.id === item.id ? { ...message, reactions } : message));
    } catch (requestError) {
      setSendError(requestError instanceof Error ? requestError.message : 'Unable to update the reaction.');
    } finally {
      setReacting(false);
    }
  }

  async function editMessage() {
    if (!messageEdit?.text.trim() || messageActionPending) return;
    setMessageActionPending(true);
    setSendError(null);
    try {
      const updated = await chatApi.editMessage(messageEdit.id, messageEdit.text.trim());
      timelineRevision.current += 1;
      setMessages((current) => current.map((item) => item.id === updated.id ? updated : item));
      setMessageEdit(null);
    } catch (requestError) {
      setSendError(requestError instanceof Error ? requestError.message : 'Unable to edit the message.');
    } finally {
      setMessageActionPending(false);
    }
  }

  async function deleteMessage(id: string) {
    if (messageActionPending) return;
    setMessageActionPending(true);
    setSendError(null);
    try {
      await chatApi.deleteMessage(id);
      timelineRevision.current += 1;
      setMessages((current) => current.filter((item) => item.id !== id));
      setReplyTo((current) => current?.id === id ? null : current);
      setDeleteConfirmation(null);
      setActionMessageId(null);
    } catch (requestError) {
      setSendError(requestError instanceof Error ? requestError.message : 'Unable to delete the message.');
    } finally {
      setMessageActionPending(false);
    }
  }

  function updateContent(value: string): void {
    setContent(value);
    socketRef.current?.send({ type: 'typing', message: '', is_typing: value.trim().length > 0 });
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
          <View style={styles.channelBadge}><Feather name="hash" size={20} color={theme.colors.primary} /></View>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate('ChannelInfo', { channelId, title: route.params.title })} accessibilityLabel={`Open channel info for ${route.params.title}`} style={styles.channelCopy}><Text style={styles.channelTitle}>{route.params.title}</Text><Text style={styles.channelSubtitle}>Channel info</Text></Pressable>
          {Platform.OS !== "web" ? <Pressable style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Start a call" onPress={() => navigation.navigate("NativeCall", { channelId })}><Feather name="phone" color={theme.colors.primary} size={20} /></Pressable> : null}
          <Pressable style={[styles.iconButton, savedOnly && styles.iconSelected]} accessibilityRole="button" accessibilityState={{ selected: savedOnly }} accessibilityLabel={savedOnly ? 'Show all messages' : 'Show saved messages'} onPress={() => { setPinnedOnly(false); setSavedOnly((current) => !current); }}><Feather name="bookmark" color={savedOnly ? theme.colors.brassInk : theme.colors.primary} size={20} /></Pressable>
          <Pressable style={styles.iconButton} accessibilityRole="button" accessibilityState={{ expanded: searchOpen }} accessibilityLabel={searchOpen ? "Close message search" : "Search messages"} onPress={() => { setSearchOpen((current) => !current); if (searchOpen) setSearchQuery(''); }}><Feather name={searchOpen ? "x" : "search"} color={theme.colors.primary} size={21} /></Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: pinnedOnly }} style={styles.messageAction}
          onPress={() => { setSavedOnly(false); setPinnedOnly((selected) => !selected); }}>
          <Text style={styles.actionText}>{pinnedOnly ? 'Show all messages' : 'Show pinned messages'}</Text>
        </Pressable>
        <View style={styles.statusBar}>
          <View style={[styles.statusDot, connection === 'connected' && styles.connectedDot]} />
          <Text style={styles.statusText}>{connection === 'connected' ? 'Live conversation' : connection === 'reconnecting' || connection === 'connecting' ? 'Connecting…' : 'Refresh to check for new messages'}</Text>
          {connection === 'connecting' || connection === 'reconnecting' ? <ActivityIndicator color={theme.colors.primary} size="small" /> : null}
          <Pressable accessibilityRole="button" accessibilityLabel="Refresh messages" disabled={refreshing} onPress={() => void refresh()} style={styles.refreshButton}>
            <Feather name="refresh-cw" color={theme.colors.primary} size={16} />
          </Pressable>
        </View>
        {searchOpen ? (
          <View style={styles.messageSearch}>
            <TextInput accessibilityLabel="Search messages in this conversation" autoCapitalize="none" onChangeText={setSearchQuery} placeholder="Search this conversation" placeholderTextColor={theme.colors.mutedText} style={styles.messageSearchInput} value={searchQuery} />
            {searchQuery ? <Text style={styles.resultCount}>{visibleMessages.length}</Text> : null}
          </View>
        ) : null}
        <FlatList
          ref={listRef}
          data={visibleMessages}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => {
            if (!scrollOnRender.current || !visibleMessages.length) return;
            scrollOnRender.current = false;
            listRef.current?.scrollToEnd({ animated: false });
          }}
          keyExtractor={(item) => item.id}
          contentContainerStyle={messages.length === 0 ? styles.empty : styles.messages}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
          ListEmptyComponent={<StateView title={searchQuery ? 'No matching messages' : savedOnly ? 'No saved messages' : pinnedOnly ? 'No pinned messages' : 'No messages yet'} message={searchQuery ? 'Try another word or teammate name.' : savedOnly ? 'Use a message’s action menu to save it.' : 'Start the conversation.'} />}
          renderItem={({ item, index }) => {
            const own = String(item.sender) === String(user?.id);
            return (
            <View>
              {isNewMessageDay(item, visibleMessages[index - 1]) ? <View style={styles.dateDivider}><Text style={styles.dateLabel}>{formatMessageDate(item.created_at)}</Text></View> : null}
            <View style={[styles.messageRow, own && styles.ownRow]}>
                      <View style={[styles.message, own && styles.ownMessage]}>
                <View style={styles.messageHeader}>
                  {!own ? <Text style={styles.sender}>{item.sender_details.full_name || item.sender_details.username}</Text> : null}
                  <Text style={styles.time}>{new Date(item.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Message actions"
                    accessibilityState={{ expanded: actionMessageId === item.id }}
                    onPress={() => setActionMessageId((current) => current === item.id ? null : item.id)}
                    style={styles.messageMenu}
                  ><Feather name="more-horizontal" color={theme.colors.mutedText} size={18} /></Pressable>
                </View>
                {item.parent_details ? <Text numberOfLines={1} style={styles.replyPreview}>Replying to {item.parent_details.sender_name}: {item.parent_details.content}</Text> : null}
                <Text style={[styles.content, own && styles.ownContent]}>{item.is_deleted ? 'This message was deleted.' : item.content}</Text>
                {!item.is_deleted ? item.attachments.map((file) => <Pressable key={file.id ?? file.url} accessibilityRole="button"
                  onPress={() => void openMedia(file.url)} style={styles.messageAction}>
                  <Text style={styles.actionText}>{file.name ? `Open ${file.name}` : 'Open attachment'}</Text>
                </Pressable>) : null}
                {!item.is_deleted && item.voice_message_url ? <Pressable accessibilityRole="button"
                  onPress={() => void openMedia(item.voice_message_url!)} style={styles.messageAction}>
                  <Text style={styles.actionText}>Open voice note{item.voice_duration ? ` (${item.voice_duration}s)` : ''}</Text>
                </Pressable> : null}
                {item.reactions.length > 0 ? <View style={styles.reactions}>{item.reactions.map((reaction) => <View key={reaction.id} style={styles.reaction}><Text style={styles.reactionText}>{reaction.emoji} {reaction.username}</Text></View>)}</View> : null}
                {item.is_pinned ? <Text style={styles.savedLabel}>Pinned</Text> : null}
                {item.is_starred ? <Text style={styles.savedLabel}>Saved for follow-up</Text> : null}
                {own ? <Text style={styles.messageStatus}>{item.status === 'SENT' ? '✓' : '…'}</Text> : null}
              </View>
              {actionMessageId === item.id ? (
                <View style={styles.messageActions}>
                  {!item.is_deleted && item.attachments.length === 0 && ['TEXT', 'EMOJI'].includes(item.message_type) ? (
                    <Pressable accessibilityRole="button" style={styles.messageAction} onPress={() => {
                      setActionMessageId(null);
                      navigation.navigate('ForwardMessage', { messageId: item.id });
                    }}><Text style={styles.actionText}>Forward message</Text></Pressable>
                  ) : null}
                  {!item.is_deleted ? <Pressable accessibilityRole="button" style={styles.messageAction}
                    disabled={pinning} onPress={() => void togglePin(item)}>
                    <Text style={styles.actionText}>{item.is_pinned ? 'Unpin message' : 'Pin message'}</Text>
                  </Pressable> : null}
                  {!item.is_deleted ? <View style={styles.reactions}>
                    {(['👍', '❤️', '😂', '🎉', '👀', '🙏'] as const).map((emoji) => (
                      <Pressable key={emoji} accessibilityRole="button" accessibilityLabel={`React ${emoji}`}
                        accessibilityState={{ selected: hasReaction(item, emoji) }} disabled={reacting}
                        onPress={() => void react(item, emoji)} style={styles.messageAction}>
                        <Text style={styles.actionText}>{emoji}{hasReaction(item, emoji) ? ' ✓' : ''}</Text>
                      </Pressable>
                    ))}
                  </View> : null}
                  <Pressable accessibilityRole="button" style={styles.messageAction} disabled={item.is_deleted} onPress={() => { setReplyTo(item); setActionMessageId(null); }}><Text style={styles.actionText}>Reply</Text></Pressable>
                  <Pressable accessibilityRole="button" style={styles.messageAction} disabled={Boolean(savingId) || item.is_deleted} onPress={() => void toggleSaved(item)}>
                    <Text style={styles.actionText}>{savingId === item.id ? 'Saving…' : item.is_starred ? 'Remove save' : 'Save message'}</Text>
                  </Pressable>
                  {own && !item.is_deleted && ['TEXT', 'EMOJI'].includes(item.message_type) ? (
                    <Pressable accessibilityRole="button" style={styles.messageAction} disabled={recording || messageActionPending} onPress={() => {
                      setSendError(null);
                      setDeleteConfirmation(null);
                      setMessageEdit({ id: item.id, text: item.content });
                      setActionMessageId(null);
                    }}><Text style={styles.actionText}>Edit message</Text></Pressable>
                  ) : null}
                  {own && !item.is_deleted ? (
                    <Pressable accessibilityRole="button" style={styles.messageAction} disabled={messageActionPending} onPress={() => {
                      setSendError(null);
                      setMessageEdit(null);
                      setDeleteConfirmation(item.id);
                      setActionMessageId(null);
                    }}><Text style={styles.actionText}>Delete message</Text></Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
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
        {deleteConfirmation ? <View style={styles.replyBar}>
          <Text style={styles.replyCopy}>Delete this message?</Text>
          <Pressable accessibilityRole="button" disabled={messageActionPending} onPress={() => setDeleteConfirmation(null)}><Text style={styles.actionText}>Cancel</Text></Pressable>
          <Pressable accessibilityRole="button" disabled={messageActionPending} onPress={() => void deleteMessage(deleteConfirmation)}><Text style={styles.actionText}>Delete</Text></Pressable>
        </View> : null}
        {!messageEdit ? <View style={styles.replyBar}>
          <Pressable accessibilityRole="button" disabled={sending || recording} onPress={() => void chooseAttachment()}>
            <Text style={styles.actionText}>Attach file</Text>
          </Pressable>
          <VoiceNoteButton disabled={sending} onActive={setRecording} onError={setSendError} onRecording={(note) => {
            setVoice(note);
            setAttachment(null);
            setSendError(null);
          }} />
          {attachment || voice ? <Pressable accessibilityRole="button" disabled={sending || recording} onPress={() => {
            setAttachment(null); setVoice(null);
          }}>
            <Text style={styles.actionText}>Remove {attachment?.name ?? 'voice note'}</Text>
          </Pressable> : null}
        </View> : null}
        {messageEdit ? <View style={styles.composer}>
          <TextInput accessibilityLabel="Edit message text" multiline editable={!messageActionPending} value={messageEdit.text}
            onChangeText={(text) => setMessageEdit((current) => current ? { ...current, text } : null)} style={styles.input} />
          <Pressable accessibilityRole="button" disabled={messageActionPending} onPress={() => setMessageEdit(null)}><Text style={styles.actionText}>Cancel</Text></Pressable>
          <Pressable accessibilityRole="button" disabled={messageActionPending || !messageEdit.text.trim()} onPress={() => void editMessage()}><Text style={styles.actionText}>Save</Text></Pressable>
        </View> : <View style={styles.composer}>
          <TextInput accessibilityLabel="Message" editable={!sending} multiline onChangeText={updateContent} placeholder="Share an update with your team..." placeholderTextColor={theme.colors.mutedText} value={content} style={styles.input} />
          <Pressable accessibilityRole="button" accessibilityLabel="Send message" disabled={sending || recording || (!content.trim() && !attachment && !voice)} onPress={() => void send()} style={({ pressed }) => [styles.send, pressed && styles.pressed, (!content.trim() || sending) && styles.disabled]}>
            <Feather name={sending ? 'clock' : 'send'} color={theme.colors.surface} size={19} />
          </Pressable>
        </View>}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  empty: { flex: 1 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: theme.colors.primaryTint },
  iconSelected: { backgroundColor: theme.colors.brass },
  refreshButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  channelHeader: { gap: 5, alignItems: 'center', borderBottomColor: theme.colors.border, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', marginBottom: theme.spacing.xs, paddingBottom: theme.spacing.sm },
  channelBadge: { alignItems: 'center', backgroundColor: theme.colors.primaryTint, borderRadius: 14, height: 42, justifyContent: 'center', width: 42 },
  channelCopy: { flex: 1, marginLeft: theme.spacing.sm },
  channelTitle: { ...theme.typography.body, color: theme.colors.text, fontWeight: '700' },
  channelSubtitle: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: 2 },
  statusBar: { alignItems: 'center', flexDirection: 'row', gap: theme.spacing.xs, paddingBottom: theme.spacing.sm },
  statusDot: { backgroundColor: theme.colors.disabled, borderRadius: 4, height: 8, width: 8 },
  connectedDot: { backgroundColor: '#12B76A' },
  statusText: { ...theme.typography.caption, color: theme.colors.mutedText, flex: 1 },
  messageSearch: { alignItems: 'center', backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 10, borderWidth: 1, flexDirection: 'row', marginBottom: theme.spacing.sm, paddingHorizontal: theme.spacing.sm },
  messageSearchInput: { ...theme.typography.body, color: theme.colors.text, flex: 1, height: 44 },
  resultCount: { ...theme.typography.caption, color: theme.colors.mutedText, paddingHorizontal: theme.spacing.xs },
  messages: { paddingBottom: theme.spacing.sm },
  dateDivider: { alignItems: 'center', paddingVertical: theme.spacing.sm },
  dateLabel: { ...theme.typography.caption, backgroundColor: theme.colors.primaryTint, borderRadius: 12, color: theme.colors.mutedText, overflow: 'hidden', paddingHorizontal: theme.spacing.sm, paddingVertical: 3 },
  messageRow: { alignItems: 'flex-start', marginBottom: 10 },
  ownRow: { alignItems: 'flex-end' },
  message: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 17, borderTopLeftRadius: 5, maxWidth: '91%', paddingHorizontal: 12, paddingVertical: 8 },
  ownMessage: { backgroundColor: theme.colors.primaryTint, borderTopLeftRadius: 16, borderTopRightRadius: 5 },
  messageHeader: { alignItems: 'center', flexDirection: 'row', gap: theme.spacing.sm },
  sender: { ...theme.typography.caption, color: theme.colors.primary, fontWeight: '700' },
  content: { ...theme.typography.body, color: theme.colors.text, marginTop: theme.spacing.xs },
  ownContent: { color: theme.colors.text },
  time: { ...theme.typography.caption, color: theme.colors.mutedText },
  messageStatus: { ...theme.typography.caption, color: theme.colors.primary, fontSize: 11, marginLeft: 3, marginTop: 2, textAlign: 'right' },
  messageMenu: { minWidth: 44, minHeight: 36, justifyContent: 'center', alignItems: 'center' },
  messageActions: { flexDirection: 'row', gap: 6, marginTop: 4 },
  messageAction: { backgroundColor: theme.colors.surface, borderRadius: 10, minHeight: 40, justifyContent: 'center', paddingHorizontal: 12 },
  actionText: { ...theme.typography.caption, color: theme.colors.primary, fontWeight: '700' },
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
  input: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 22, borderWidth: 1, color: theme.colors.text, flex: 1, maxHeight: 120, minHeight: 44, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm },
  send: { alignItems: 'center', backgroundColor: theme.colors.primary, borderRadius: 22, height: 44, justifyContent: 'center', width: 44 },
  pressed: { opacity: 0.8 },
  disabled: { backgroundColor: theme.colors.disabled },
});
