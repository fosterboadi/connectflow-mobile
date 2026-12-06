import { useCallback, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as DocumentPicker from 'expo-document-picker';

import { apiClient } from '../api';
import { listApiRecords } from '../api/resources';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import type { AppStackParamList } from '../navigation/types';
import { theme } from '../theme';

type ProjectFile = { id: string; name: string; file_url: string | null; description: string; can_remove: boolean };

export function ProjectFilesScreen({ route }: NativeStackScreenProps<AppStackParamList, 'ProjectFiles'>) {
  const { projectId } = route.params;
  const [files, setFiles] = useState<ProjectFile[] | null>(null);
  const [selection, setSelection] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setFiles(await listApiRecords<ProjectFile>(`project-files/?project=${encodeURIComponent(projectId)}`));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load project files.');
    }
  }, [projectId]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function pick() {
    setError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (result.canceled || !result.assets[0]) return;
      setSelection(result.assets[0]);
      setName(result.assets[0].name.slice(0, 255));
    } catch {
      setError('Unable to open the file picker.');
    }
  }

  async function upload() {
    if (!selection || !name.trim() || busy || !files) return;
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.append('project', projectId);
      body.append('name', name.trim());
      body.append('description', description.trim());
      if (Platform.OS === 'web') {
        const file = selection.file;
        if (!file) throw new Error('The browser did not provide the selected file.');
        body.append('file', file, selection.name);
      } else {
        const file = { uri: selection.uri, type: selection.mimeType || 'application/octet-stream', name: selection.name };
        body.append('file', file as unknown as Blob);
      }
      const uploaded = await apiClient.post<ProjectFile>('project-files/', body);
      setFiles((current) => current ? [uploaded, ...current] : [uploaded]);
      setSelection(null);
      setName('');
      setDescription('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to upload this file.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await apiClient.delete(`project-files/${encodeURIComponent(id)}/`);
      setFiles((current) => current?.filter((file) => file.id !== id) ?? null);
      setRemoving(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to remove this file.');
    } finally {
      setBusy(false);
    }
  }

  async function open(url: string) {
    try {
      const target = new URL(url);
      if (target.protocol !== 'https:') throw new Error('Unsupported download URL.');
      await Linking.openURL(target.href);
    } catch {
      setError('Unable to open the file.');
    }
  }

  return <Screen scroll>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {!files ? error ? <Action label="Retry" onPress={() => void load()} /> : <StateView title="Loading project files" loading /> : <>
      <Action label="Choose file" disabled={busy} onPress={() => void pick()} />
      {selection ? <View style={styles.card}>
        <Text>{selection.name}</Text>
        <TextInput accessibilityLabel="File display name" style={styles.input} value={name} onChangeText={setName} maxLength={255} editable={!busy} />
        <TextInput accessibilityLabel="Description" placeholder="Description" style={styles.input} value={description} onChangeText={setDescription} editable={!busy} />
        <Action label={busy ? 'Uploading…' : 'Upload file'} disabled={busy || !name.trim()} onPress={() => void upload()} />
        <Action label="Clear selection" disabled={busy} onPress={() => setSelection(null)} />
      </View> : null}
      {files.length === 0 ? <StateView title="No project files yet" /> : null}
      {files.map((file) => <View key={file.id} style={styles.card}>
        <Text style={styles.title}>{file.name}</Text>
        {file.description ? <Text>{file.description}</Text> : null}
        {file.file_url ? <Action label="Open file" onPress={() => void open(file.file_url!)} /> : null}
        {file.can_remove ? removing === file.id ? <>
          <Text>Remove this file from the project?</Text>
          <Action label="Confirm removal" disabled={busy} onPress={() => void remove(file.id)} />
          <Action label="Keep file" disabled={busy} onPress={() => setRemoving(null)} />
        </> : <Action label="Remove file" disabled={busy} onPress={() => setRemoving(file.id)} /> : null}
      </View>)}
    </>}
  </Screen>;
}

function Action({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={styles.action}>
    <Text style={styles.actionText}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  card: { padding: 12, marginVertical: 5, borderRadius: 12, backgroundColor: theme.colors.surface, gap: 6 },
  title: { ...theme.typography.heading, color: theme.colors.text },
  input: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 8, padding: 8, color: theme.colors.text },
  action: { padding: 8, backgroundColor: theme.colors.primaryTint, borderRadius: 8, marginVertical: 3 },
  actionText: { color: theme.colors.primary, fontWeight: '700' },
  error: { color: theme.colors.danger, marginVertical: 8 },
});
