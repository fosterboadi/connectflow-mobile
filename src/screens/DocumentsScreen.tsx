import { useCallback, useState } from 'react';
import { Button, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { apiClient } from '../api';
import { listApiRecords } from '../api/resources';
import { authStorage } from '../auth/storage';
import { Screen } from '../components/Screen';
import { env } from '../config';
import type { AppStackParamList } from '../navigation/types';
import { theme } from '../theme';

type Folder = { id: string; name: string };
type DocumentRecord = { id: string; title: string; description: string; can_manage: boolean };
type Version = { id: string; version_number: number; file_name: string; change_log: string };

async function selectFile() {
  const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
  return result.canceled ? null : result.assets[0];
}

function fileBody(file: DocumentPicker.DocumentPickerAsset) {
  const body = new FormData();
  if (Platform.OS === 'web') {
    if (!file.file) throw new Error('The browser did not provide the selected file.');
    body.append('file', file.file, file.name);
  } else {
    body.append('file', { uri: file.uri, name: file.name, type: file.mimeType ?? 'application/octet-stream' } as unknown as Blob);
  }
  return body;
}

async function downloadVersion(version: Version) {
  const path = 'document-versions/' + encodeURIComponent(version.id) + '/';
  await apiClient.get<Version>(path);
  const token = await authStorage.getToken();
  if (!token) throw new Error('Sign in again to download this document.');
  const headers = { Authorization: 'Bearer ' + token };
  const url = env.apiUrl + env.apiPrefix + '/' + path + 'download/';
  const filename = version.file_name.replace(/[^\p{L}\p{N}._ -]/gu, '_').replace(/^\.+/, '_') || 'document';
  if (Platform.OS === 'web') {
    const response = await fetch(url, { headers });
    if (!response.ok) throw new Error('Unable to download this version.');
    const objectUrl = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return;
  }
  if (!FileSystem.cacheDirectory || !await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device.');
  const uri = FileSystem.cacheDirectory + version.id + '-' + encodeURIComponent(filename);
  try {
    const result = await FileSystem.downloadAsync(url, uri, { headers });
    if (result.status !== 200) throw new Error('Unable to download this version.');
    await Sharing.shareAsync(result.uri);
  } finally {
    await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
  }
}

function useDocumentActions() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (action: () => Promise<void>) => {
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to complete the document action.');
    } finally {
      setBusy(false);
    }
  }, []);
  return { error, busy, run };
}

export function DocumentsScreen({ route, navigation }: NativeStackScreenProps<AppStackParamList, 'Documents'>) {
  const folder = route.params?.folderId;
  const [contents, setContents] = useState<{ folders: Folder[]; documents: DocumentRecord[] }>();
  const [folderName, setFolderName] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const { error, busy, run } = useDocumentActions();
  const reload = useCallback(async () => {
    const scope = encodeURIComponent(folder ?? 'root');
    const [folders, documents] = await Promise.all([
      listApiRecords<Folder>('folders/?parent=' + scope),
      listApiRecords<DocumentRecord>('documents/?folder=' + scope),
    ]);
    setContents({ folders, documents });
  }, [folder]);
  useFocusEffect(useCallback(() => { void run(reload); }, [run, reload]));

  return <Screen scroll>
    <View style={styles.section}>
      {error ? <Text accessibilityRole="alert">{error}</Text> : null}
      <Button title="Refresh" disabled={busy} onPress={() => void run(reload)} />
      {contents?.folders.map((entry) => <Button key={entry.id} title={'Folder · ' + entry.name} disabled={busy} onPress={() => navigation.push('Documents', { folderId: entry.id, title: entry.name })} />)}
      {contents?.documents.map((entry) => <Button key={entry.id} title={entry.title} disabled={busy} onPress={() => navigation.navigate('DocumentDetails', { id: entry.id, title: entry.title })} />)}
      {!contents && busy ? <Text>Loading documents…</Text> : null}
      {contents && !contents.folders.length && !contents.documents.length ? <Text>This folder is empty.</Text> : null}
      <TextInput style={styles.input} accessibilityLabel="Folder name" placeholder="Folder name" value={folderName} onChangeText={setFolderName} maxLength={100} />
      <Button title="Create folder" disabled={busy || !folderName.trim()} onPress={() => void run(async () => {
        await apiClient.post('folders/', { name: folderName.trim(), parent: folder ?? null });
        setFolderName('');
        await reload();
      })} />
      <Button title={file ? 'Change file' : 'Choose document'} disabled={busy} onPress={() => void run(async () => {
        const selected = await selectFile();
        if (selected) {
          setFile(selected);
          setTitle(selected.name.slice(0, 255));
        }
      })} />
      {file ? <>
        <Text>{file.name}</Text>
        <TextInput style={styles.input} accessibilityLabel="Document title" placeholder="Document title" value={title} onChangeText={setTitle} maxLength={255} />
        <TextInput style={styles.input} accessibilityLabel="Description" placeholder="Description" value={description} onChangeText={setDescription} />
        <Button title="Upload document" disabled={busy || !title.trim()} onPress={() => void run(async () => {
          const body = fileBody(file);
          body.append('title', title.trim());
          body.append('description', description.trim());
          if (folder) body.append('folder', folder);
          await apiClient.post('documents/upload/', body, { timeoutMs: 120000 });
          setFile(null);
          setTitle('');
          setDescription('');
          await reload();
        })} />
      </> : null}
    </View>
  </Screen>;
}

export function DocumentDetailsScreen({ route, navigation }: NativeStackScreenProps<AppStackParamList, 'DocumentDetails'>) {
  const id = encodeURIComponent(route.params.id);
  const path = 'documents/' + id + '/';
  const [details, setDetails] = useState<{ record: DocumentRecord; versions: Version[] }>();
  const [file, setFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [notes, setNotes] = useState('');
  const [confirm, setConfirm] = useState(false);
  const { error, busy, run } = useDocumentActions();
  const reload = useCallback(async () => {
    const [record, versions] = await Promise.all([
      apiClient.get<DocumentRecord>(path),
      listApiRecords<Version>('document-versions/?document=' + id),
    ]);
    setDetails({ record, versions });
  }, [id, path]);
  useFocusEffect(useCallback(() => { void run(reload); }, [run, reload]));

  return <Screen scroll>
    <View style={styles.section}>
      {error ? <Text accessibilityRole="alert">{error}</Text> : null}
      <Button title="Refresh" disabled={busy} onPress={() => void run(reload)} />
      {!details && busy ? <Text>Loading versions…</Text> : null}
      {details?.record.description ? <Text>{details.record.description}</Text> : null}
      {details?.versions.length === 0 ? <Text>No versions have been uploaded.</Text> : null}
      {details?.versions.map((version) => <View key={version.id} style={styles.section}>
        <Button title={'Download v' + version.version_number + ' · ' + version.file_name} disabled={busy} onPress={() => void run(() => downloadVersion(version))} />
        {version.change_log ? <Text>{version.change_log}</Text> : null}
      </View>)}
      {details?.record.can_manage ? <>
        <Button title={file ? 'Change version file' : 'Choose new version'} disabled={busy} onPress={() => void run(async () => {
          const selected = await selectFile();
          if (selected) setFile(selected);
        })} />
        {file ? <>
          <Text>{file.name}</Text>
          <TextInput style={styles.input} accessibilityLabel="Change notes" placeholder="Change notes" value={notes} onChangeText={setNotes} maxLength={1000} />
          <Button title="Upload version" disabled={busy} onPress={() => void run(async () => {
            const body = fileBody(file);
            body.append('change_log', notes.trim());
            await apiClient.post(path + 'upload-version/', body, { timeoutMs: 120000 });
            setFile(null);
            setNotes('');
            await reload();
          })} />
        </> : null}
        {confirm ? <>
          <Text>Delete this document and its version history?</Text>
          <Button title="Confirm delete" disabled={busy} onPress={() => void run(async () => {
            await apiClient.delete(path);
            navigation.goBack();
          })} />
          <Button title="Cancel" disabled={busy} onPress={() => setConfirm(false)} />
        </> : <Button title="Delete document" disabled={busy} onPress={() => setConfirm(true)} />}
      </> : null}
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  section: { gap: theme.spacing.sm },
  input: { borderWidth: 1, borderColor: theme.colors.mutedText, padding: theme.spacing.sm, color: theme.colors.text },
});
