import Feather from '@expo/vector-icons/Feather';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { env } from '../config';
import type { ChannelPreference } from '../api/resources';
import { chatApi } from '../api';
import { RetryState } from '../components/RetryState';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import type { AppStackParamList } from '../navigation/types';
import type { Channel, Message } from '../types/api';
import { theme } from '../theme';

type Props = NativeStackScreenProps<AppStackParamList, 'ChannelInfo'>;
type Tab = 'overview' | 'media' | 'files' | 'links';

function webLinks(value: string): string[] {
  return (value.match(/https?:\/\/[^\s<>"']+/gi) ?? []).map((url) => url.replace(/[),.!?;]+$/, ''));
}

export function ChannelInfoScreen({ route }: Props): React.JSX.Element {
  const [channel, setChannel] = useState<Channel | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [tab, setTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(true);
  const [preference, setPreference] = useState<ChannelPreference | null>(null);
  const [savingPreference, setSavingPreference] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [channelDetails, channelMessages] = await Promise.all([chatApi.getChannel(route.params.channelId), chatApi.listMessages(route.params.channelId)]);
      setChannel(channelDetails);
      setMessages(channelMessages);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load chat information.');
    } finally {
      setLoading(false);
    }
  }, [route.params.channelId]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    let active = true;
    setPreference(null);
    void chatApi.getPreferences(route.params.channelId).then((settings) => {
      if (active) setPreference(settings);
    }).catch((error: unknown) => {
      if (active) setActionError(error instanceof Error ? error.message : 'Unable to load notification preferences.');
    });
    return () => { active = false; };
  }, [route.params.channelId]);

  async function updatePreference(changes: Partial<ChannelPreference>) {
    if (savingPreference) return;
    setSavingPreference(true);
    setActionError(null);
    try {
      setPreference(await chatApi.updatePreferences(route.params.channelId, changes));
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to save notification preferences.');
    } finally {
      setSavingPreference(false);
    }
  }

  const media = useMemo(() => messages.filter((message) => !message.is_deleted).flatMap((message) => message.attachments.filter((attachment) => attachment.is_image || attachment.is_video)), [messages]);
  const files = useMemo(() => messages.filter((message) => !message.is_deleted).flatMap((message) => message.attachments.filter((attachment) => !attachment.is_image && !attachment.is_video)), [messages]);
  const links = useMemo(() => Array.from(new Set(messages.filter((message) => !message.is_deleted).flatMap((message) => webLinks(message.content)))), [messages]);

  async function exportChat(): Promise<void> {
    setSharing(true);
    setActionError(null);
    try {
      const title = channel?.display_name || channel?.name || route.params.title;
      const body = messages.map((message) => {
        const sender = message.sender_details.full_name || message.sender_details.username;
        return `[${new Date(message.created_at).toLocaleString()}] ${sender}: ${message.is_deleted ? '[deleted]' : message.content}`;
      }).join('\n');
      const text = `${title}\n\n${body || 'No messages available.'}`;
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'connectflow-chat.txt';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        await Share.share({ title: `${title} chat export`, message: text });
      }
    } catch (shareError) {
      if (!(shareError instanceof Error && shareError.message === 'User did not share')) setActionError('The chat export could not be opened on this device.');
    } finally {
      setSharing(false);
    }
  }

  async function openLink(value: string) {
    setActionError(null);
    try {
      const url = new URL(value, env.apiUrl || undefined);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Unsupported link');
      await Linking.openURL(url.href);
    } catch {
      setActionError('This link could not be opened.');
    }
  }

  if (loading) return <Screen><StateView title="Loading chat info" loading /></Screen>;
  if (error) return <Screen><RetryState message={error} onRetry={() => void load()} /></Screen>;

  const channelName = channel?.display_name || channel?.name || route.params.title;
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.avatar}><Feather name={channel?.is_private ? "lock" : "hash"} color={theme.colors.brassInk} size={31} /></View>
          <Text style={styles.title}>{channelName}</Text>
          <Text style={styles.subtitle}>{channel?.description || channel?.project_name}</Text>
          {channel ? <Text style={styles.meta}>{channel.member_count} members · {channel.is_private ? 'Private channel' : 'Channel'}</Text> : null}
        </View>

        <View style={styles.tabs}>
          {(['overview', 'media', 'files', 'links'] as const).map((item) => (
            <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: tab === item }} onPress={() => setTab(item)} style={[styles.tab, tab === item && styles.activeTab]}>
              <Text style={[styles.tabText, tab === item && styles.activeTabText]}>{item.charAt(0).toUpperCase() + item.slice(1)}</Text>
            </Pressable>
          ))}
        </View>

        {actionError ? <Text accessibilityRole="alert" style={styles.actionError}>{actionError}</Text> : null}
        {tab === 'overview' ? (
          <>
            <InfoRow label="Shared media" value={`${media.length} items`} onPress={() => setTab('media')} />
            <InfoRow label="Files" value={`${files.length} items`} onPress={() => setTab('files')} />
            <InfoRow label="Links" value={`${links.length} items`} onPress={() => setTab('links')} />
            {preference ? <>
              <Text style={styles.sectionTitle}>Notifications</Text>
              <InfoRow disabled={savingPreference} label={preference.is_muted ? 'Unmute channel' : 'Mute channel'}
                value={preference.is_muted ? 'Muted' : 'Sound enabled'} onPress={() => void updatePreference({ is_muted: !preference.is_muted })} />
              {([['ALL', 'All messages'], ['MENTIONS', 'Mentions only'], ['DMS', 'Direct messages only'], ['NOTHING', 'No notifications']] as const).map(([value, label]) => (
                <InfoRow key={value} disabled={savingPreference || preference.notification_level === value}
                  label={label} value={preference.notification_level === value ? 'Selected' : 'Select'}
                  onPress={() => void updatePreference({ notification_level: value })} />
              ))}
            </> : null}
            <Text style={styles.sectionTitle}>Chat actions</Text>
            <InfoRow label="Export chat" value={sharing ? 'Preparing…' : Platform.OS === 'web' ? 'Download a text copy' : 'Share a text copy'} onPress={() => { if (!sharing) void exportChat(); }} />
          </>
        ) : (
          <SharedItems tab={tab} links={links} attachments={tab === 'media' ? media : files} openLink={(url) => void openLink(url)} />
        )}
      </ScrollView>
    </Screen>
  );
}

function InfoRow({ label, value, onPress, disabled }: { label: string; value: string; onPress: () => void; disabled?: boolean }): React.JSX.Element {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}><View style={styles.rowCopy}><Text style={styles.rowLabel}>{label}</Text><Text numberOfLines={2} style={styles.rowValue}>{value}</Text></View><Text style={styles.chevron}>›</Text></Pressable>;
}

function SharedItems({ tab, links, attachments, openLink }: {
  tab: Tab;
  links: string[];
  attachments: Message['attachments'];
  openLink: (url: string) => void;
}): React.JSX.Element {
  if (tab === 'links') {
    return links.length ? (
      <View>{links.map((url) => <InfoRow key={url} label="Open link" value={url} onPress={() => openLink(url)} />)}</View>
    ) : <StateView title="No links shared" />;
  }
  return attachments.length ? (
    <View>{attachments.map((item) => <InfoRow key={item.id} label={item.is_image ? 'Open image' : item.is_video ? 'Open video' : 'Open file'} value={item.url} onPress={() => openLink(item.url)} />)}</View>
  ) : <StateView title={`No ${tab} shared`} />;
}

const styles = StyleSheet.create({
  content: { paddingBottom: theme.spacing.xl },
  hero: { alignItems: 'center', padding: 24, backgroundColor: theme.colors.ink, borderRadius: 22, marginBottom: 12 },
  avatar: { alignItems: 'center', backgroundColor: theme.colors.brass, borderRadius: 20, height: 66, justifyContent: 'center', width: 66 },
  title: { ...theme.typography.heading, color: theme.colors.surface, marginTop: theme.spacing.sm },
  subtitle: { ...theme.typography.caption, color: theme.colors.railText, marginTop: theme.spacing.xs, textAlign: 'center' },
  meta: { ...theme.typography.caption, color: theme.colors.railText, marginTop: theme.spacing.xs },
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
  actionError: { ...theme.typography.caption, color: theme.colors.danger, marginVertical: 8 },
});
