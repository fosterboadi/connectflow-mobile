import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { chatApi } from '../api';
import { RetryState } from '../components/RetryState';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import type { AppStackParamList } from '../navigation/types';
import type { Channel, Message } from '../types/api';
import { theme } from '../theme';

type Props = NativeStackScreenProps<AppStackParamList, 'ChannelInfo'>;
type Tab = 'overview' | 'media' | 'files' | 'links';

function isLink(value: string): boolean {
  return /https?:\/\/\S+/i.test(value);
}

export function ChannelInfoScreen({ route }: Props): React.JSX.Element {
  const [channel, setChannel] = useState<Channel | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [tab, setTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [channels, channelMessages] = await Promise.all([chatApi.listChannels(), chatApi.listMessages(route.params.channelId)]);
      setChannel(channels.find((item) => item.id === route.params.channelId) ?? null);
      setMessages(channelMessages);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load chat information.');
    } finally {
      setLoading(false);
    }
  }, [route.params.channelId]);

  useEffect(() => { void load(); }, [load]);

  const media = useMemo(() => messages.flatMap((message) => message.attachments.filter((attachment) => attachment.is_image || attachment.is_video)), [messages]);
  const files = useMemo(() => messages.flatMap((message) => message.attachments.filter((attachment) => !attachment.is_image && !attachment.is_video)), [messages]);
  const links = useMemo(() => messages.filter((message) => isLink(message.content)), [messages]);

  async function exportChat(): Promise<void> {
    setSharing(true);
    try {
      const title = channel?.display_name || channel?.name || route.params.title;
      const body = messages.map((message) => {
        const sender = message.sender_details.full_name || message.sender_details.username;
        return `[${new Date(message.created_at).toLocaleString()}] ${sender}: ${message.is_deleted ? '[deleted]' : message.content}`;
      }).join('\n');
      await Share.share({ title: `${title} chat export`, message: `${title}\n\n${body || 'No messages available.'}` });
    } catch (shareError) {
      if (shareError instanceof Error && shareError.message !== 'User did not share') Alert.alert('Export unavailable', 'The chat could not be shared from this device.');
    } finally {
      setSharing(false);
    }
  }

  if (loading) return <Screen><StateView title="Loading chat info" loading /></Screen>;
  if (error) return <Screen><RetryState message={error} onRetry={() => void load()} /></Screen>;

  const channelName = channel?.display_name || channel?.name || route.params.title;
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{channelName.slice(0, 1).toUpperCase()}</Text></View>
          <Text style={styles.title}>{channelName}</Text>
          <Text style={styles.subtitle}>{channel?.description || 'Project collaboration channel'}</Text>
          <Text style={styles.meta}>{channel?.member_count ?? 0} members · {channel?.is_private ? 'Private channel' : 'Team channel'}</Text>
        </View>

        <View style={styles.tabs}>
          {(['overview', 'media', 'files', 'links'] as const).map((item) => (
            <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: tab === item }} onPress={() => setTab(item)} style={[styles.tab, tab === item && styles.activeTab]}>
              <Text style={[styles.tabText, tab === item && styles.activeTabText]}>{item.charAt(0).toUpperCase() + item.slice(1)}</Text>
            </Pressable>
          ))}
        </View>

        {tab === 'overview' ? (
          <>
            <InfoRow label="Members" value={`${channel?.member_count ?? 0} people`} onPress={() => Alert.alert('Members', 'Member profiles will appear here when the channel-members API is available.')} />
            <InfoRow label="Shared media" value={`${media.length} items`} onPress={() => setTab('media')} />
            <InfoRow label="Files" value={`${files.length} items`} onPress={() => setTab('files')} />
            <InfoRow label="Links" value={`${links.length} items`} onPress={() => setTab('links')} />
            <Text style={styles.sectionTitle}>Notifications</Text>
            <InfoRow label="Mute this channel" value={muted ? 'Muted' : 'On'} onPress={() => setMuted((current) => !current)} />
            <Text style={styles.sectionTitle}>Chat actions</Text>
            <InfoRow label="Export chat" value={sharing ? 'Preparing…' : 'Share a text copy'} onPress={() => { if (!sharing) void exportChat(); }} />
            <InfoRow label="Search messages" value="Find project decisions" onPress={() => Alert.alert('Search', 'Use the search icon in the conversation header to search this channel.')} />
          </>
        ) : (
          <SharedItems tab={tab} messages={tab === 'links' ? links : []} attachments={tab === 'media' ? media : files} />
        )}
      </ScrollView>
    </Screen>
  );
}

function InfoRow({ label, value, onPress }: { label: string; value: string; onPress: () => void }): React.JSX.Element {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}><View style={styles.rowCopy}><Text style={styles.rowLabel}>{label}</Text><Text style={styles.rowValue}>{value}</Text></View><Text style={styles.chevron}>›</Text></Pressable>;
}

function SharedItems({ tab, messages, attachments }: { tab: Tab; messages: Message[]; attachments: { id: string; url: string; is_image: boolean; is_video: boolean }[] }): React.JSX.Element {
  if (tab === 'links') return messages.length ? <View>{messages.map((message) => <View key={message.id} style={styles.item}><Text style={styles.itemTitle}>{message.content}</Text><Text style={styles.itemMeta}>{new Date(message.created_at).toLocaleDateString()}</Text></View>)}</View> : <StateView title="No links shared" message="Links shared in this channel will appear here." />;
  if (!attachments.length) return <StateView title={`No ${tab} shared`} message={`Shared ${tab} will appear here when available.`} />;
  return <View>{attachments.map((attachment) => <View key={attachment.id} style={styles.item}><Text style={styles.itemTitle}>{attachment.is_image ? 'Image' : attachment.is_video ? 'Video' : 'File'}</Text><Text numberOfLines={1} style={styles.itemMeta}>{attachment.url}</Text></View>)}</View>;
}

const styles = StyleSheet.create({
  content: { paddingBottom: theme.spacing.xl },
  hero: { alignItems: 'center', paddingVertical: theme.spacing.md },
  avatar: { alignItems: 'center', backgroundColor: theme.colors.primaryTint, borderRadius: 42, height: 84, justifyContent: 'center', width: 84 },
  avatarText: { color: theme.colors.primary, fontSize: 32, fontWeight: '700' },
  title: { ...theme.typography.heading, color: theme.colors.text, marginTop: theme.spacing.sm },
  subtitle: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: theme.spacing.xs, textAlign: 'center' },
  meta: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: theme.spacing.xs },
  tabs: { borderBottomColor: theme.colors.border, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', marginBottom: theme.spacing.sm },
  tab: { alignItems: 'center', borderBottomColor: 'transparent', borderBottomWidth: 2, flex: 1, paddingVertical: theme.spacing.sm },
  activeTab: { borderBottomColor: theme.colors.primary },
  tabText: { ...theme.typography.caption, color: theme.colors.mutedText, fontWeight: '600' },
  activeTabText: { color: theme.colors.primary },
  sectionTitle: { ...theme.typography.caption, color: theme.colors.mutedText, fontWeight: '700', marginBottom: theme.spacing.xs, marginTop: theme.spacing.lg, textTransform: 'uppercase' },
  row: { alignItems: 'center', backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', minHeight: 58, paddingHorizontal: theme.spacing.sm },
  rowCopy: { flex: 1 },
  rowLabel: { ...theme.typography.body, color: theme.colors.text, fontWeight: '600' },
  rowValue: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: 2 },
  chevron: { color: theme.colors.mutedText, fontSize: 24, marginLeft: theme.spacing.sm },
  pressed: { opacity: 0.7 },
  item: { backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border, borderBottomWidth: StyleSheet.hairlineWidth, padding: theme.spacing.sm },
  itemTitle: { ...theme.typography.body, color: theme.colors.text },
  itemMeta: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: 2 },
});
