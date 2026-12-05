import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiClient } from '../api';
import { RetryState } from '../components/RetryState';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import { featureCatalog } from '../features/catalog';
import type { AppStackParamList } from '../navigation/types';
import { theme } from '../theme';

type Props = NativeStackScreenProps<AppStackParamList, 'FeatureList'>;
type Row = Record<string, unknown>;
type Collection = Row[] | { results: Row[] };

function valueAt(row: Row, path: string): string {
  const value = path.split('.').reduce<unknown>((current, key) => current && typeof current === 'object' ? (current as Row)[key] : undefined, row);
  if (value === null || value === undefined) return '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function FeatureListScreen({ route, navigation }: Props): React.JSX.Element {
  const feature = useMemo(() => featureCatalog.find((item) => item.key === route.params.featureKey), [route.params.featureKey]);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    if (!feature) return;
    setError(null);
    if (refresh) setRefreshing(true); else setLoading(true);
    try {
      const response = await apiClient.get<Collection>(feature.endpoint);
      setRows(Array.isArray(response) ? response : response.results);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : `Unable to load ${feature.title.toLowerCase()}.`);
    } finally { setLoading(false); setRefreshing(false); }
  }, [feature]);

  useEffect(() => { void load(); }, [load]);
  if (!feature) return <Screen><StateView title="Module unavailable" message="This workspace module is not configured." /></Screen>;
  if (loading) return <Screen><StateView title={`Loading ${feature.title.toLowerCase()}`} loading /></Screen>;
  if (error) return <Screen><RetryState message={error} onRetry={() => void load()} /></Screen>;
  return (
    <Screen>
      <Text style={styles.description}>{feature.description}</Text>
      <FlatList
        data={rows}
        keyExtractor={(item, index) => String(item.id ?? index)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
        ListEmptyComponent={<StateView title={`No ${feature.title.toLowerCase()} found`} message="Records will appear here when they are available to your account." />}
        renderItem={({ item }) => {
          const content = <View style={styles.row}>{feature.fields.map((field) => <View key={field} style={styles.field}><Text style={styles.label}>{field.replaceAll('_', ' ')}</Text><Text style={styles.value}>{valueAt(item, field)}</Text></View>)}</View>;
          return feature.key === 'projects' && typeof item.id === 'string'
            ? <Pressable accessibilityRole="button" onPress={() => navigation.navigate('ProjectDetail', { projectId: item.id as string, title: String(item.name ?? 'Project') })}>{content}</Pressable>
            : content;
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  description: { ...theme.typography.body, color: theme.colors.mutedText, marginBottom: theme.spacing.md },
  row: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 15, borderWidth: 1, marginBottom: theme.spacing.sm, padding: theme.spacing.md },
  field: { marginBottom: theme.spacing.sm },
  label: { ...theme.typography.caption, color: theme.colors.mutedText, textTransform: 'capitalize' },
  value: { ...theme.typography.body, color: theme.colors.text, marginTop: 2 },
});
