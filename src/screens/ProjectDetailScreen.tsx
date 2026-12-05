import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { projectApi } from '../api';
import { RetryState } from '../components/RetryState';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import type { AppStackParamList } from '../navigation/types';
import type { Project, ProjectTask } from '../types/api';
import { theme } from '../theme';

type Props = NativeStackScreenProps<AppStackParamList, 'ProjectDetail'>;

export function ProjectDetailScreen({ route }: Props): React.JSX.Element {
  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    setError(null);
    if (refresh) setRefreshing(true); else setLoading(true);
    try {
      const [projectResult, taskResult] = await Promise.all([projectApi.get(route.params.projectId), projectApi.listTasks(route.params.projectId)]);
      setProject(projectResult);
      setTasks(taskResult.filter((task) => task.project === route.params.projectId));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load this project.');
    } finally { setLoading(false); setRefreshing(false); }
  }, [route.params.projectId]);

  useEffect(() => { void load(); }, [load]);

  async function createTask(): Promise<void> {
    if (!title.trim() || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const task = await projectApi.createTask({
        project: route.params.projectId,
        title: title.trim(),
        description: description.trim(),
        status: 'TODO',
        due_date: dueDate.trim() || null,
      });
      setTasks((current) => [task, ...current]);
      setTitle('');
      setDescription('');
      setDueDate('');
      setNotice('Task created.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to create task.');
    } finally { setSaving(false); }
  }

  if (loading) return <Screen><StateView title="Loading project" loading /></Screen>;
  if (error && !project) return <Screen><RetryState message={error} onRetry={() => void load()} /></Screen>;
  if (!project) return <Screen><StateView title="Project unavailable" /></Screen>;

  return (
    <Screen>
      <FlatList
        data={tasks}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
        ListHeaderComponent={
          <View>
            <View style={styles.projectHero}>
              <Text accessibilityRole="header" style={styles.title}>{project.name}</Text>
            <Text style={styles.description}>{project.description || 'No project description.'}</Text>
              <Text style={styles.meta}>Created {new Date(project.created_at).toLocaleDateString()}</Text>
            </View>
            <Text style={styles.sectionTitle}>Milestones</Text>
            {project.milestones.length === 0 ? <Text style={styles.muted}>No milestones yet.</Text> : project.milestones.map((milestone) => <View key={milestone.id} style={styles.milestone}><Text style={styles.itemTitle}>{milestone.is_completed ? '✓ ' : ''}{milestone.title}</Text><Text style={styles.muted}>{milestone.target_date || 'No target date'}</Text></View>)}
            <Text style={styles.sectionTitle}>Add task</Text>
            <TextInput accessibilityLabel="Task title" placeholder="Task title" value={title} onChangeText={setTitle} style={styles.input} />
            <TextInput accessibilityLabel="Task description" multiline placeholder="Description" value={description} onChangeText={setDescription} style={[styles.input, styles.multiline]} />
            <TextInput accessibilityLabel="Task due date" placeholder="Due date (YYYY-MM-DD)" value={dueDate} onChangeText={setDueDate} style={styles.input} />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {notice ? <Text style={styles.notice}>{notice}</Text> : null}
            <Pressable disabled={saving || !title.trim()} onPress={() => void createTask()} style={({ pressed }) => [styles.button, pressed && styles.pressed, (saving || !title.trim()) && styles.disabled]}><Text style={styles.buttonText}>{saving ? 'Creating...' : 'Create task'}</Text></Pressable>
            <Text style={styles.sectionTitle}>Tasks</Text>
          </View>
        }
        ListEmptyComponent={<Text style={styles.muted}>No tasks in this project.</Text>}
        renderItem={({ item }) => <View style={styles.task}><View style={styles.taskHeader}><Text style={styles.itemTitle}>{item.title}</Text><Text style={styles.status}>{item.status}</Text></View><Text style={styles.description}>{item.description || 'No description.'}</Text><Text style={styles.muted}>{item.due_date ? `Due ${item.due_date}` : 'No due date'}</Text></View>}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  projectHero: { backgroundColor: theme.colors.surface, borderRadius: 20, borderColor: theme.colors.border, borderWidth: 1, padding: 20 },
  title: { ...theme.typography.title, color: theme.colors.text },
  description: { ...theme.typography.body, color: theme.colors.text, marginTop: theme.spacing.sm },
  meta: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: theme.spacing.xs },
  sectionTitle: { ...theme.typography.heading, color: theme.colors.text, marginBottom: theme.spacing.sm, marginTop: theme.spacing.lg },
  muted: { ...theme.typography.caption, color: theme.colors.mutedText },
  milestone: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 13, borderWidth: 1, marginBottom: theme.spacing.xs, padding: theme.spacing.sm },
  itemTitle: { ...theme.typography.body, color: theme.colors.text, fontWeight: '700' },
  input: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 13, borderWidth: 1, color: theme.colors.text, marginBottom: theme.spacing.sm, padding: theme.spacing.sm },
  multiline: { minHeight: 70, textAlignVertical: 'top' },
  button: { alignItems: 'center', backgroundColor: theme.colors.primary, borderRadius: 13, padding: theme.spacing.sm },
  pressed: { opacity: 0.8 },
  disabled: { backgroundColor: theme.colors.disabled },
  buttonText: { color: theme.colors.surface, fontWeight: '700' },
  error: { ...theme.typography.caption, color: theme.colors.danger, marginBottom: theme.spacing.sm },
  notice: { ...theme.typography.caption, color: theme.colors.primary, marginBottom: theme.spacing.sm },
  task: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 15, borderWidth: 1, marginBottom: theme.spacing.sm, padding: theme.spacing.md },
  taskHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  status: { ...theme.typography.caption, color: theme.colors.primary, fontWeight: '700' },
});
