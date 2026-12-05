import Feather from '@expo/vector-icons/Feather';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { notificationApi } from '../api';
import { RetryState } from '../components/RetryState';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import type { Notification } from '../types/api';
import { theme } from '../theme';

export function NotificationsScreen(): React.JSX.Element {
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async (refresh = false) => {
    setError(null);
    if (refresh) setRefreshing(true);
    else setLoading(true);
    try { setItems(await notificationApi.list()); }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Unable to load notifications.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  if (loading) return <Screen><StateView title="Loading notifications" loading /></Screen>;
  if (error) return <Screen><RetryState message={error} onRetry={() => void load()} /></Screen>;
  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
        ListEmptyComponent={<StateView title="You're all caught up" message="New notifications will appear here." />}
        renderItem={({ item }) => (
          <View style={[styles.row, !item.is_read && styles.unread]}>
            <View style={styles.icon}><Feather name="bell" color={theme.colors.primary} size={19} /></View>
            <View style={styles.copy}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.content}>{item.content}</Text>
              <Text style={styles.date}>{new Date(item.created_at).toLocaleString()}</Text>
            </View>
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 15, marginBottom: 8, padding: theme.spacing.md, flexDirection: 'row', gap: 12 },
  icon: { backgroundColor: theme.colors.primaryTint, borderRadius: 12, height: 38, width: 38, justifyContent: 'center', alignItems: 'center' },
  copy: { flex: 1, minWidth: 0 },
  unread: { borderLeftColor: theme.colors.primary, borderLeftWidth: 3 },
  title: { ...theme.typography.body, color: theme.colors.text, fontWeight: '700' },
  content: { ...theme.typography.body, color: theme.colors.mutedText, marginTop: theme.spacing.xs },
  date: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: theme.spacing.xs },
});
