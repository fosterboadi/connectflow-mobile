import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { chatApi } from '../api';
import { RetryState } from '../components/RetryState';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import type { AppStackParamList } from '../navigation/types';
import type { Channel } from '../types/api';
import { theme } from '../theme';

type Props = NativeStackScreenProps<AppStackParamList, 'Conversations'>;

function formatMessageTime(value: string | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function ConversationsScreen({ navigation }: Props): React.JSX.Element {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'favorites'>('all');
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);

  const load = useCallback(async (refresh = false) => {
    setError(null);
    if (refresh) setRefreshing(true);
    else setLoading(true);
    try {
      setChannels(await chatApi.listChannels());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load conversations.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  const filteredChannels = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return channels
      .filter((channel) => filter === 'all' || (filter === 'unread' ? Boolean(channel.unread_count) : favoriteIds.includes(channel.id)))
      .filter((channel) => !normalizedQuery || `${channel.display_name || channel.name} ${channel.description}`.toLowerCase().includes(normalizedQuery))
      .sort((left, right) => Number(favoriteIds.includes(right.id)) - Number(favoriteIds.includes(left.id)));
  }, [channels, favoriteIds, filter, query]);
  if (loading) return <Screen><StateView title="Loading conversations" loading /></Screen>;
  if (error) return <Screen><RetryState message={error} onRetry={() => void load()} /></Screen>;

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>CONNECTFLOW</Text>
        <Text style={styles.title}>Chats</Text>
      </View>
      <View style={styles.searchBox}>
        <Text style={styles.searchIcon}>⌕</Text>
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
      <ScrollView contentContainerStyle={styles.filters} horizontal showsHorizontalScrollIndicator={false}>
        {(['all', 'unread', 'favorites'] as const).map((item) => (
          <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: filter === item }} onPress={() => setFilter(item)} style={[styles.filter, filter === item && styles.activeFilter]}>
            <Text style={[styles.filterText, filter === item && styles.activeFilterText]}>{item === 'all' ? 'All' : item === 'unread' ? 'Unread' : 'Favorites'}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <FlatList
        data={filteredChannels}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
        contentContainerStyle={filteredChannels.length === 0 ? styles.empty : styles.list}
        ListHeaderComponent={filteredChannels.length > 0 ? <Text style={styles.listLabel}>{filter === 'unread' ? 'UNREAD CHATS' : filter === 'favorites' ? 'FAVORITES' : 'RECENT CHATS'}</Text> : null}
        ListEmptyComponent={<StateView title={query ? 'No matching chats' : filter === 'unread' ? 'All caught up' : filter === 'favorites' ? 'No favorite chats' : 'No chats yet'} message={query ? 'Try another search term.' : 'Your project channels will appear here.'} />}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate('ConversationDetail', { channelId: item.id, title: item.display_name || item.name })} style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{(item.display_name || item.name).slice(0, 1).toUpperCase()}</Text><View style={styles.avatarMark}><Text style={styles.avatarMarkText}>{item.is_private ? 'P' : '#'}</Text></View></View>
              <View style={styles.copy}>
                <View style={styles.nameLine}>
                  <Text numberOfLines={1} style={styles.name}>{item.display_name || item.name}</Text>
                  {item.project_name ? <Text numberOfLines={1} style={styles.project}>{item.project_name}</Text> : null}
                </View>
                <Text numberOfLines={1} style={styles.preview}>
                  {item.last_message?.sender_name ? `${item.last_message.sender_name}: ` : ''}{item.last_message?.content || item.description || `${item.member_count} members`}
                </Text>
              </View>
              <View style={styles.trailing}>
                <Text style={styles.time}>{formatMessageTime(item.last_message?.created_at)}</Text>
                {item.unread_count ? <View style={styles.unread}><Text style={styles.unreadText}>{item.unread_count > 99 ? '99+' : item.unread_count}</Text></View> : null}
              </View>
            </Pressable>
            <Pressable accessibilityLabel={favoriteIds.includes(item.id) ? 'Remove channel from favorites' : 'Add channel to favorites'} onPress={() => setFavoriteIds((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id])} style={styles.favoriteButton}>
              <Text style={[styles.favorite, favoriteIds.includes(item.id) && styles.favoriteActive]}>{favoriteIds.includes(item.id) ? '★' : '☆'}</Text>
            </Pressable>
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: theme.spacing.sm },
  eyebrow: { ...theme.typography.caption, color: theme.colors.mutedText, fontWeight: '700', letterSpacing: 1 },
  title: { ...theme.typography.title, color: theme.colors.text, marginTop: 2 },
  searchBox: { alignItems: 'center', backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 10, borderWidth: 1, flexDirection: 'row', marginBottom: theme.spacing.sm, paddingHorizontal: theme.spacing.sm },
  searchIcon: { color: theme.colors.mutedText, fontSize: 24 },
  searchInput: { ...theme.typography.body, color: theme.colors.text, flex: 1, height: 42, marginLeft: theme.spacing.xs },
  filters: { borderBottomColor: theme.colors.border, borderBottomWidth: StyleSheet.hairlineWidth, gap: theme.spacing.lg, marginBottom: theme.spacing.sm },
  filter: { borderBottomColor: 'transparent', borderBottomWidth: 2, paddingBottom: theme.spacing.sm, paddingHorizontal: theme.spacing.xs },
  activeFilter: { borderBottomColor: theme.colors.primary },
  filterText: { ...theme.typography.caption, color: theme.colors.mutedText, fontWeight: '600' },
  activeFilterText: { color: theme.colors.surface },
  list: { paddingBottom: theme.spacing.xl },
  listLabel: { ...theme.typography.caption, color: theme.colors.mutedText, fontSize: 11, fontWeight: '700', letterSpacing: 1, paddingBottom: theme.spacing.xs },
  empty: { flex: 1 },
  row: { alignItems: 'center', borderBottomColor: theme.colors.border, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', minHeight: 68 },
  rowMain: { alignItems: 'center', flex: 1, flexDirection: 'row', minHeight: 68 },
  pressed: { opacity: 0.75 },
  avatar: { alignItems: 'center', backgroundColor: '#E7EAF0', borderRadius: 24, height: 46, justifyContent: 'center', position: 'relative', width: 46 },
  avatarText: { color: theme.colors.primary, fontSize: 18, fontWeight: '700' },
  avatarMark: { alignItems: 'center', backgroundColor: theme.colors.primary, borderColor: theme.colors.surface, borderRadius: 9, borderWidth: 2, bottom: -1, height: 18, justifyContent: 'center', position: 'absolute', right: -2, width: 18 },
  avatarMarkText: { color: theme.colors.surface, fontSize: 9, fontWeight: '700' },
  copy: { flex: 1, marginLeft: theme.spacing.sm, minWidth: 0 },
  nameLine: { alignItems: 'center', flexDirection: 'row' },
  name: { ...theme.typography.body, color: theme.colors.text, flexShrink: 1, fontWeight: '700' },
  project: { ...theme.typography.caption, color: theme.colors.mutedText, flexShrink: 1, marginLeft: theme.spacing.xs },
  preview: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: 2 },
  trailing: { alignItems: 'flex-end', alignSelf: 'stretch', justifyContent: 'center', marginLeft: theme.spacing.xs, minWidth: 34 },
  time: { ...theme.typography.caption, color: theme.colors.mutedText, fontSize: 11 },
  unread: { alignItems: 'center', backgroundColor: theme.colors.primary, borderRadius: 10, marginTop: theme.spacing.xs, minWidth: 20, paddingHorizontal: 5, paddingVertical: 2 },
  unreadText: { color: theme.colors.surface, fontSize: 11, fontWeight: '700' },
  favoriteButton: { alignItems: 'center', height: 42, justifyContent: 'center', marginLeft: theme.spacing.xs, width: 30 },
  favorite: { color: theme.colors.mutedText, fontSize: 18 },
  favoriteActive: { color: '#8B6F3D' },
});
