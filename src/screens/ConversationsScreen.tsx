import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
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
  if (loading) return <Screen><StateView title="Loading conversations" loading /></Screen>;
  if (error) return <Screen><RetryState message={error} onRetry={() => void load()} /></Screen>;

  return (
    <Screen>
      <FlatList
        data={channels}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
        ListEmptyComponent={<StateView title="No conversations yet" message="Your available channels will appear here." />}
        renderItem={({ item }) => (
          <Pressable onPress={() => navigation.navigate('ConversationDetail', { channelId: item.id, title: item.display_name || item.name })} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{(item.display_name || item.name).slice(0, 1).toUpperCase()}</Text></View>
            <View style={styles.copy}><Text style={styles.name}>{item.display_name || item.name}</Text><Text numberOfLines={1} style={styles.preview}>{item.description || `${item.member_count} members`}</Text></View>
            <Text style={styles.type}>{item.channel_type.toLowerCase()}</Text>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border, borderBottomWidth: 1, flexDirection: 'row', padding: theme.spacing.md },
  pressed: { opacity: 0.75 },
  avatar: { alignItems: 'center', backgroundColor: theme.colors.primary, borderRadius: 22, height: 44, justifyContent: 'center', width: 44 },
  avatarText: { color: theme.colors.surface, fontWeight: '700' },
  copy: { flex: 1, marginLeft: theme.spacing.md },
  name: { ...theme.typography.body, color: theme.colors.text, fontWeight: '700' },
  preview: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: 2 },
  type: { ...theme.typography.caption, color: theme.colors.mutedText },
});
