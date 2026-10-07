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

export function ConversationsScreen({ navigation }: Props): React.JSX.Element {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'team' | 'private'>('all');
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
      .filter((channel) => filter === 'all' || (filter === 'private' ? channel.is_private : !channel.is_private))
      .filter((channel) => !normalizedQuery || `${channel.display_name || channel.name} ${channel.description}`.toLowerCase().includes(normalizedQuery))
      .sort((left, right) => Number(favoriteIds.includes(right.id)) - Number(favoriteIds.includes(left.id)));
  }, [channels, favoriteIds, filter, query]);
  if (loading) return <Screen><StateView title="Loading conversations" loading /></Screen>;
  if (error) return <Screen><RetryState message={error} onRetry={() => void load()} /></Screen>;

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>TEAM COMMUNICATION</Text>
        <Text style={styles.title}>Conversations</Text>
        <Text style={styles.subtitle}>Stay aligned with the people moving work forward.</Text>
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
        {(['all', 'team', 'private'] as const).map((item) => (
          <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: filter === item }} onPress={() => setFilter(item)} style={[styles.filter, filter === item && styles.activeFilter]}>
            <Text style={[styles.filterText, filter === item && styles.activeFilterText]}>{item === 'all' ? 'All channels' : item === 'team' ? 'Team' : 'Private'}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <FlatList
        data={filteredChannels}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
        contentContainerStyle={filteredChannels.length === 0 ? styles.empty : styles.list}
        ListEmptyComponent={<StateView title={query ? 'No matching channels' : 'No conversations yet'} message={query ? 'Try another search term.' : 'Your available channels will appear here.'} />}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate('ConversationDetail', { channelId: item.id, title: item.display_name || item.name })} style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}>
              <View style={styles.avatar}><Text style={styles.avatarText}>#</Text></View>
              <View style={styles.copy}><Text style={styles.name}>{item.display_name || item.name}</Text><Text numberOfLines={1} style={styles.preview}>{item.description || `${item.member_count} members`}</Text></View>
              <Text style={styles.arrow}>›</Text>
            </Pressable>
            <View style={styles.meta}>
              <Pressable accessibilityLabel={favoriteIds.includes(item.id) ? 'Remove channel from favorites' : 'Add channel to favorites'} onPress={() => setFavoriteIds((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id])}>
                <Text style={styles.favorite}>{favoriteIds.includes(item.id) ? '★' : '☆'}</Text>
              </Pressable>
              <Text style={styles.type}>{item.is_private ? 'Private' : 'Team'}</Text>
            </View>
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: theme.spacing.md },
  eyebrow: { ...theme.typography.caption, color: theme.colors.primary, fontWeight: '700', letterSpacing: 1 },
  title: { ...theme.typography.title, color: theme.colors.text, marginTop: theme.spacing.xs },
  subtitle: { ...theme.typography.body, color: theme.colors.mutedText, marginTop: theme.spacing.xs },
  searchBox: { alignItems: 'center', backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 12, borderWidth: 1, flexDirection: 'row', marginBottom: theme.spacing.md, paddingHorizontal: theme.spacing.md },
  searchIcon: { color: theme.colors.mutedText, fontSize: 24 },
  searchInput: { ...theme.typography.body, color: theme.colors.text, flex: 1, height: 48, marginLeft: theme.spacing.sm },
  filters: { gap: theme.spacing.sm, paddingBottom: theme.spacing.sm },
  filter: { borderColor: theme.colors.border, borderRadius: 16, borderWidth: 1, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.xs },
  activeFilter: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  filterText: { ...theme.typography.caption, color: theme.colors.mutedText, fontWeight: '600' },
  activeFilterText: { color: theme.colors.surface },
  list: { paddingBottom: theme.spacing.xl },
  empty: { flex: 1 },
  row: { alignItems: 'center', backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 14, borderWidth: 1, flexDirection: 'row', marginBottom: theme.spacing.sm, padding: theme.spacing.sm },
  rowMain: { alignItems: 'center', flex: 1, flexDirection: 'row', minHeight: 58, paddingLeft: theme.spacing.xs },
  pressed: { opacity: 0.75 },
  avatar: { alignItems: 'center', backgroundColor: '#E8F0FF', borderRadius: 22, height: 44, justifyContent: 'center', width: 44 },
  avatarText: { color: theme.colors.primary, fontSize: 20, fontWeight: '700' },
  copy: { flex: 1, marginLeft: theme.spacing.md },
  name: { ...theme.typography.body, color: theme.colors.text, fontWeight: '700' },
  preview: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: 2 },
  meta: { alignItems: 'flex-end' },
  favorite: { color: '#F79009', fontSize: 20, marginBottom: 2 },
  type: { ...theme.typography.caption, color: theme.colors.mutedText },
  arrow: { color: theme.colors.primary, fontSize: 24, marginTop: 2 },
});
