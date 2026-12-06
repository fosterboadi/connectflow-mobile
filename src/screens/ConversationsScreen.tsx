import Feather from '@expo/vector-icons/Feather';
import { useCallback, useMemo, useRef, useState } from 'react';
import { AppState, Platform, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { chatApi } from '../api';
import { useFavoriteChannels } from '../state/FavoriteChannels';
import { RetryState } from '../components/RetryState';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import type { AppStackParamList } from '../navigation/types';
import type { Channel } from '../types/api';
import { theme } from '../theme';

type Props = NativeStackScreenProps<AppStackParamList, 'Conversations'>;

function channelTone(type: string): { background: string; text: string } {
  if (type === 'PROJECT') return { background: theme.colors.brass, text: theme.colors.brassInk };
  if (type === 'DIRECT' || type === 'PRIVATE') return { background: theme.colors.lilac, text: theme.colors.lilacInk };
  if (type === 'OFFICIAL') return { background: theme.colors.rose, text: theme.colors.roseInk };
  return { background: theme.colors.primaryTint, text: theme.colors.primary };
}

function formatMessageTime(value: string | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function ConversationsScreen({ navigation }: Props): React.JSX.Element {
  const { width } = useWindowDimensions();
  const desktop = width >= 1100;
  const openChannel = (channelId: string, title: string) => navigation.navigate('ConversationDetail', { channelId, title });

  const newMessage = () => navigation.navigate('StartDirect');
  if (!desktop) return <ConversationInbox openChannel={openChannel} newMessage={newMessage} />;
  return (
    <View style={styles.split}>
      <View style={styles.inboxPane}><ConversationInbox openChannel={openChannel} newMessage={newMessage} compact /></View>
      <StateView title="Choose a conversation" message="Select a channel to read messages and reply." />
    </View>
  );
}

export function ConversationInbox({ openChannel, selected, compact = false, newMessage }: {
  openChannel: (id: string, title: string) => void;
  selected?: string;
  newMessage?: () => void;
  compact?: boolean;
}): React.JSX.Element {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'favorites'>('all');
  const { favoriteIds, toggleFavorite, ready: favoritesReady } = useFavoriteChannels();

  const loadingChannels = useRef(false);
  const initialLoad = useRef(true);
  const load = useCallback(async (refresh = false) => {
    if (loadingChannels.current) return;
    loadingChannels.current = true;
    setError(null);
    if (refresh) setRefreshing(true);
    else setLoading(true);
    try {
      setChannels(await chatApi.listChannels());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load conversations.');
    } finally {
      loadingChannels.current = false;
      initialLoad.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void load(!initialLoad.current);
    const refresh = () => { void load(true); };
    if (Platform.OS === 'web') {
      window.addEventListener('online', refresh);
      return () => window.removeEventListener('online', refresh);
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    const focusSubscription = Platform.OS === 'android' ? AppState.addEventListener('focus', refresh) : null;
    return () => {
      subscription.remove();
      focusSubscription?.remove();
    };
  }, [load]));
  const filteredChannels = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return channels
      .filter((channel) => filter === 'all' || (filter === 'unread' ? Boolean(channel.unread_count) : favoriteIds.includes(channel.id)))
      .filter((channel) => !normalizedQuery || `${channel.display_name || channel.name} ${channel.description} ${channel.project_name || ''}`.toLowerCase().includes(normalizedQuery))
      .sort((left, right) => Number(favoriteIds.includes(right.id)) - Number(favoriteIds.includes(left.id)));
  }, [channels, favoriteIds, filter, query]);
  if (loading) return <Screen><StateView title="Loading conversations" loading /></Screen>;
  if (error && channels.length === 0) return <Screen><RetryState message={error} onRetry={() => void load()} /></Screen>;

  return (
    <Screen>
      <View style={[styles.header, compact && styles.compactHeader]}>
        <View style={styles.heroCopy}>
          <Text accessibilityRole="header" style={styles.title}>Chats</Text>
          {!compact ? <Text style={styles.heroSubtitle}>Keep up with your team and project channels.</Text> : null}
        </View>
        <View style={[styles.heroIcon, compact && styles.compactIcon]} importantForAccessibility="no"><Feather name="message-circle" color={theme.colors.brassInk} size={compact ? 21 : 28} /></View>
      </View>
      <View style={styles.searchBox}>
        <Feather name="search" color={theme.colors.mutedText} size={19} />
        <TextInput
          accessibilityLabel="Search conversations"
          autoCapitalize="none"
          clearButtonMode="while-editing"
          onChangeText={setQuery}
          placeholder="Search channels"
          placeholderTextColor={theme.colors.mutedText}
          style={styles.searchInput}
          value={query}
        />
      </View>
      <View style={styles.filters}>
        {(['all', 'unread', 'favorites'] as const).map((item) => (
          <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: filter === item }} onPress={() => setFilter(item)} style={[styles.filter, filter === item && styles.activeFilter]}>
            <Text style={[styles.filterText, filter === item && styles.activeFilterText]}>{item === 'all' ? 'All' : item === 'unread' ? 'Unread' : 'Favorites'}</Text>
          </Pressable>
        ))}
      </View>
      {error ? <Text accessibilityRole="alert" style={styles.inlineError}>{error}</Text> : null}
      <FlatList
        data={filteredChannels}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
        contentContainerStyle={filteredChannels.length === 0 ? styles.empty : styles.list}
        ListHeaderComponent={filteredChannels.length > 0 ? <Text style={styles.listLabel}>{filter === 'unread' ? 'UNREAD CHATS' : filter === 'favorites' ? 'FAVORITES' : 'RECENT CHATS'}</Text> : null}
        ListEmptyComponent={<StateView title={query ? 'No matching chats' : filter === 'unread' ? 'All caught up' : filter === 'favorites' ? 'No favorite chats' : 'No chats yet'} message={query ? 'Try another search term.' : 'Your project channels will appear here.'} />}
        renderItem={({ item }) => {
          const tone = channelTone(item.channel_type);
          return (
          <View style={[styles.row, selected === item.id && styles.currentRow]}>
            <Pressable accessibilityRole="button" accessibilityState={{ selected: selected === item.id }} onPress={() => openChannel(item.id, item.display_name || item.name)} style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}>
              <View style={[styles.avatar, { backgroundColor: tone.background }]}><Text style={[styles.avatarText, { color: tone.text }]}>{(item.display_name || item.name).slice(0, 1).toUpperCase()}</Text><View style={styles.avatarMark}><Feather name={item.is_private ? 'lock' : 'hash'} color={theme.colors.surface} size={10} /></View></View>
              <View style={styles.copy}>
                <Text numberOfLines={1} style={styles.name}>{item.display_name || item.name}</Text>
                <Text numberOfLines={1} style={styles.preview}>
                  {item.last_message?.sender_name ? `${item.last_message.sender_name}: ` : ''}{item.last_message?.content || item.description || item.project_name || `${item.member_count} members`}
                </Text>
              </View>
              <View style={styles.trailing}>
                <Text style={styles.time}>{formatMessageTime(item.last_message?.created_at)}</Text>
                {item.unread_count ? <View style={styles.unread}><Text style={styles.unreadText}>{item.unread_count > 99 ? '99+' : item.unread_count}</Text></View> : null}
              </View>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={favoriteIds.includes(item.id) ? 'Remove channel from favorites' : 'Add channel to favorites'} accessibilityState={{ selected: favoriteIds.includes(item.id) }} disabled={!favoritesReady} onPress={() => toggleFavorite(item.id)} style={styles.favoriteButton}>
              <Feather name="star" color={favoriteIds.includes(item.id) ? theme.colors.primary : theme.colors.mutedText} size={18} fill={favoriteIds.includes(item.id) ? theme.colors.brass : 'none'} />
            </Pressable>
          </View>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  split: { flex: 1, flexDirection: 'row', backgroundColor: theme.colors.background },
  inboxPane: { width: 345, borderRightColor: theme.colors.border, borderRightWidth: 1 },
  compactHeader: { padding: 12 },
  compactIcon: { width: 41, height: 41 },
  currentRow: { backgroundColor: theme.colors.primaryTint, borderColor: '#A2C8B8' },
  inlineError: { ...theme.typography.caption, color: theme.colors.danger, marginBottom: 8 },
  header: { backgroundColor: theme.colors.ink, borderRadius: 20, padding: 20, gap: 12, marginBottom: 16, flexDirection: 'row', alignItems: 'center' },
  heroCopy: { flex: 1 },
  heroIcon: { backgroundColor: theme.colors.brass, borderRadius: 15, width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  title: { ...theme.typography.title, color: theme.colors.surface },
  heroSubtitle: { ...theme.typography.caption, color: theme.colors.railText, marginTop: 4 },
  searchBox: { alignItems: 'center', backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 14, borderWidth: 1, flexDirection: 'row', marginBottom: 12, paddingHorizontal: 13, gap: 6 },
  searchInput: { ...theme.typography.body, color: theme.colors.text, flex: 1, height: 46, minWidth: 0 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 16 },
  filter: { alignItems: 'center', justifyContent: 'center', minHeight: 42, paddingHorizontal: 15, borderRadius: 13, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
  activeFilter: { backgroundColor: theme.colors.primaryTint, borderColor: theme.colors.primaryTint },
  filterText: { ...theme.typography.caption, color: theme.colors.mutedText, fontWeight: '600' },
  activeFilterText: { color: theme.colors.primary },
  list: { paddingBottom: theme.spacing.xl },
  listLabel: { ...theme.typography.caption, color: theme.colors.mutedText, fontSize: 11, fontWeight: '700', letterSpacing: 1, paddingBottom: theme.spacing.xs },
  empty: { flex: 1 },
  row: { alignItems: 'center', backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 15, flexDirection: 'row', minHeight: 76, marginBottom: 8, paddingHorizontal: 10 },
  rowMain: { alignItems: 'center', flex: 1, flexDirection: 'row', minHeight: 68 },
  pressed: { opacity: 0.75 },
  avatar: { alignItems: 'center', backgroundColor: theme.colors.primaryTint, borderRadius: 15, height: 46, justifyContent: 'center', position: 'relative', width: 46 },
  avatarText: { color: theme.colors.primary, fontSize: 18, fontWeight: '700' },
  avatarMark: { alignItems: 'center', backgroundColor: theme.colors.primary, borderColor: theme.colors.surface, borderRadius: 9, borderWidth: 2, bottom: -1, height: 18, justifyContent: 'center', position: 'absolute', right: -2, width: 18 },
  copy: { flex: 1, marginLeft: theme.spacing.sm, minWidth: 0 },
  name: { ...theme.typography.body, color: theme.colors.text, flexShrink: 1, fontWeight: '700' },
  preview: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: 2 },
  trailing: { alignItems: 'flex-end', alignSelf: 'stretch', justifyContent: 'center', marginLeft: theme.spacing.xs, minWidth: 34 },
  time: { ...theme.typography.caption, color: theme.colors.mutedText, fontSize: 11 },
  unread: { alignItems: 'center', backgroundColor: theme.colors.primary, borderRadius: 10, marginTop: theme.spacing.xs, minWidth: 20, paddingHorizontal: 5, paddingVertical: 2 },
  unreadText: { color: theme.colors.surface, fontSize: 11, fontWeight: '700' },
  favoriteButton: { alignItems: 'center', height: 42, justifyContent: 'center', marginLeft: theme.spacing.xs, width: 40 },
});
