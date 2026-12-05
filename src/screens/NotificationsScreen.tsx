import Feather from '@expo/vector-icons/Feather';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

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
  const [markingRead, setMarkingRead] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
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
  async function markAllRead(): Promise<void> {
    setActionError(null);
    setMarkingRead(true);
    try {
      await notificationApi.markAllRead();
      await load(true);
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : 'Unable to mark notifications as read.');
    } finally {
      setMarkingRead(false);
    }
  }

  if (loading) return <Screen><StateView title="Loading notifications" loading /></Screen>;
  if (error && items.length === 0) return <Screen><RetryState message={error} onRetry={() => void load()} /></Screen>;
  return (
    <Screen>
      {items.some((item) => !item.is_read) ? (
        <Pressable accessibilityRole="button" disabled={markingRead} onPress={() => void markAllRead()} style={styles.markRead}>
          <Feather name="check-circle" color={theme.colors.primary} size={17} />
          <Text style={styles.markReadText}>{markingRead ? 'Updating…' : 'Mark all as read'}</Text>
        </Pressable>
      ) : null}
      {error || actionError ? <Text accessibilityRole="alert" style={styles.error}>{actionError || error}</Text> : null}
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
  markRead: { alignSelf: 'flex-start', backgroundColor: theme.colors.primaryTint, borderRadius: 13, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, marginBottom: 14 },
  markReadText: { color: theme.colors.primary, fontWeight: '700' },
  error: { ...theme.typography.caption, color: theme.colors.danger, marginBottom: 8 },
  row: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 15, marginBottom: 8, padding: theme.spacing.md, flexDirection: 'row', gap: 12 },
  icon: { backgroundColor: theme.colors.primaryTint, borderRadius: 12, height: 38, width: 38, justifyContent: 'center', alignItems: 'center' },
  copy: { flex: 1, minWidth: 0 },
  unread: { borderLeftColor: theme.colors.primary, borderLeftWidth: 3 },
  title: { ...theme.typography.body, color: theme.colors.text, fontWeight: '700' },
  content: { ...theme.typography.body, color: theme.colors.mutedText, marginTop: theme.spacing.xs },
  date: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: theme.spacing.xs },
});
