import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { chatApi } from '../api';
import { listApiRecords } from '../api/resources';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import type { AppStackParamList } from '../navigation/types';
import { useAuth } from '../state/AuthContext';
import { theme } from '../theme';
import type { User } from '../types/api';

export function StartDirectScreen({ navigation }: NativeStackScreenProps<AppStackParamList, 'StartDirect'>) {
  const { user } = useAuth();
  const [members, setMembers] = useState<User[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setError(null);
    setLoading(true);
    void listApiRecords<User>('users/').then((records) => {
      if (active) setMembers(records);
    }).catch((requestError: unknown) => {
      if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to load the member directory.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadAttempt]);

  async function open(member: User) {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const channel = await chatApi.startDirect(member.id);
      navigation.replace('ConversationDetail', { channelId: channel.id, title: member.full_name || member.username });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to open a direct message.');
    } finally {
      setPending(false);
    }
  }

  const matching = members.filter((member) => String(member.id) !== String(user?.id)
    && (member.full_name + ' ' + member.username).toLowerCase().includes(query.trim().toLowerCase()));

  return <Screen>
    <TextInput accessibilityLabel="Search members" placeholder="Search members" value={query} onChangeText={setQuery} style={styles.row} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {error && members.length === 0 ? <Pressable accessibilityRole="button" onPress={() => setLoadAttempt((count) => count + 1)} style={styles.row}><Text>Retry</Text></Pressable> : null}
    {loading ? <StateView title="Loading members" loading /> : <FlatList
      data={matching}
      keyExtractor={(member) => String(member.id)}
      ListEmptyComponent={error ? null : <StateView title="No matching members" />}
      renderItem={({ item }) => <Pressable accessibilityRole="button" disabled={pending} onPress={() => void open(item)} style={styles.row}>
        <Text style={styles.name}>{item.full_name || item.username}</Text>
      </Pressable>}
    />}
  </Screen>;
}

const styles = StyleSheet.create({
  row: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 13, borderWidth: 1, padding: theme.spacing.md, marginBottom: theme.spacing.sm },
  name: { color: theme.colors.text, fontWeight: '700' },
  error: { color: theme.colors.danger, marginBottom: theme.spacing.sm },
});
