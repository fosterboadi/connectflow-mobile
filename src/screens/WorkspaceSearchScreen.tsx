import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiClient } from '../api';
import { Screen } from '../components/Screen';
import { RetryState } from '../components/RetryState';
import { StateView } from '../components/StateView';
import type { AppStackParamList } from '../navigation/types';
import { theme } from '../theme';

type SearchResult = { kind: 'person' | 'channel' | 'project'; id: string; title: string; subtitle: string };
type MemberProfile = { username: string; full_name: string; professional_role: string; bio: string };

export function WorkspaceSearchScreen({ navigation }: NativeStackScreenProps<AppStackParamList, 'WorkspaceSearch'>) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latestRequest = useRef(0);
  useEffect(() => () => { latestRequest.current += 1; }, []);

  async function search() {
    const term = query.trim();
    if (!term || loading) return;
    const request = ++latestRequest.current;
    setLoading(true);
    setError(null);
    setResults(null);
    try {
      const data = await apiClient.get<{ results: SearchResult[] }>(`users/workspace-search/?q=${encodeURIComponent(term)}`);
      if (request === latestRequest.current) setResults(data.results);
    } catch (requestError) {
      if (request === latestRequest.current) setError(requestError instanceof Error ? requestError.message : 'Unable to search.');
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }

  return <Screen>
    <TextInput accessibilityLabel="Workspace search" placeholder="Search people, channels, and projects" maxLength={120}
      value={query} onChangeText={(value) => {
        latestRequest.current += 1;
        setQuery(value);
        setResults(null);
        setLoading(false);
        setError(null);
      }} style={styles.input} returnKeyType="search" onSubmitEditing={() => void search()} />
    <Pressable accessibilityRole="button" disabled={!query.trim() || loading} onPress={() => void search()} style={styles.card}>
      <Text style={styles.title}>{loading ? 'Searching…' : 'Search'}</Text>
    </Pressable>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {results ? <FlatList
      data={results}
      keyExtractor={(item) => `${item.kind}:${item.id}`}
      ListEmptyComponent={<StateView title="No results" />}
      renderItem={({ item }) => <Pressable accessibilityRole="button" style={styles.card} onPress={() => {
        if (item.kind === 'channel') navigation.navigate('ConversationDetail', { channelId: item.id, title: item.title });
        else if (item.kind === 'project') navigation.navigate('ProjectDetail', { projectId: item.id, title: item.title });
        else navigation.navigate('MemberProfile', { memberId: item.id });
      }}>
        <Text style={styles.caption}>{item.kind === 'person' ? 'Person' : item.kind === 'channel' ? 'Channel' : 'Project'}</Text>
        <Text style={styles.title}>{item.title}</Text>
        {item.subtitle ? <Text numberOfLines={2} style={styles.caption}>{item.subtitle}</Text> : null}
      </Pressable>}
    /> : null}
  </Screen>;
}

export function MemberProfileScreen({ route }: NativeStackScreenProps<AppStackParamList, 'MemberProfile'>) {
  const [member, setMember] = useState<MemberProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const load = useCallback(() => {
    let active = true;
    setMember(null);
    setError(null);
    void apiClient.get<MemberProfile>(`users/${encodeURIComponent(route.params.memberId)}/directory-profile/`).then((profile) => {
      if (active) setMember(profile);
    }).catch((requestError: unknown) => {
      if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to load the member profile.');
    });
    return () => { active = false; };
  }, [route.params.memberId]);
  useEffect(load, [load, attempt]);
  return <Screen>
    {error ? <RetryState message={error} onRetry={() => setAttempt((count) => count + 1)} /> : member ? <>
      <Text accessibilityRole="header" style={styles.title}>{member.full_name || member.username}</Text>
      {member.professional_role ? <Text style={styles.caption}>{member.professional_role}</Text> : null}
      {member.bio ? <Text style={styles.caption}>{member.bio}</Text> : null}
    </> : <StateView title="Loading member profile" loading />}
  </Screen>;
}

const styles = StyleSheet.create({
  input: { padding: 12, borderWidth: 1, borderRadius: 10, borderColor: theme.colors.border, color: theme.colors.text },
  card: { marginVertical: 4, padding: 12, borderRadius: 10, backgroundColor: theme.colors.primaryTint },
  title: { color: theme.colors.text, ...theme.typography.heading },
  caption: { color: theme.colors.mutedText },
  error: { color: theme.colors.danger, marginVertical: 8 },
});
