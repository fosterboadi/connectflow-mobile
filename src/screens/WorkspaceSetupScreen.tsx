import { useState, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { projectApi } from '../api';
import { authService } from '../auth';
import { AuthLayout } from '../components/AuthLayout';
import { Screen } from '../components/Screen';
import type { AppStackParamList } from '../navigation/types';
import { useAuth } from '../state/AuthContext';
import { theme } from '../theme';

function Action({ label, onPress, disabled }: { label: string; onPress: () => void; disabled: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.action, disabled && styles.disabled]}>
    <Text style={styles.actionText}>{label}</Text>
  </Pressable>;
}

function SetupForm({ label, submitLabel, onSubmit, children }: PropsWithChildren<{
  label: string;
  submitLabel: string;
  onSubmit: (value: string) => Promise<void>;
}>) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy || !value.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(value.trim());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to continue. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return <View style={styles.form}>
    <Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} autoCorrect={false} editable={!busy} onChangeText={setValue} style={styles.input} value={value} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <Action label={busy ? 'Please wait…' : submitLabel} onPress={() => void submit()} disabled={busy || !value.trim()} />
    {children}
  </View>;
}

export function WorkspaceSetupScreen() {
  const { user, reloadUser, setupWorkspace, logout } = useAuth();
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to continue. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return <AuthLayout>
    <View style={styles.form}>
      <Text accessibilityRole="header" style={styles.title}>Set up your workspace</Text>
      {user?.email_verified ? <>
        <SetupForm key={String(creating)} label={creating ? 'Workspace name' : 'Organization code'}
          submitLabel={creating ? 'Create workspace' : 'Join workspace'}
          onSubmit={(value) => setupWorkspace(creating ? { name: value } : { code: value })} />
        <Action label={creating ? 'Join with a code' : 'Create a workspace instead'} onPress={() => setCreating(!creating)} disabled={busy} />
      </> : <>
        <Text style={styles.label}>Verify your email before joining or creating a workspace.</Text>
        <Action label="I verified my email" disabled={busy} onPress={() => void run(async () => {
          if (!(await reloadUser()).email_verified) setMessage('Your email is still unverified.');
        })} />
        <Action label="Resend verification email" disabled={busy} onPress={() => void run(async () => {
          await authService.resendVerification();
          setMessage('Verification email sent.');
        })} />
      </>}
      {message ? <Text accessibilityLiveRegion="polite" style={styles.label}>{message}</Text> : null}
      <Action label="Sign out" disabled={busy} onPress={() => void run(logout)} />
    </View>
  </AuthLayout>;
}

export function JoinProjectScreen({ navigation }: NativeStackScreenProps<AppStackParamList, 'JoinProject'>) {
  return <Screen scroll>
    <SetupForm label="Project access code" submitLabel="Join project" onSubmit={async (code) => {
      const project = await projectApi.join(code);
      navigation.replace('ProjectDetail', { projectId: project.id, title: project.name });
    }} />
  </Screen>;
}

const styles = StyleSheet.create({
  form: { gap: theme.spacing.md },
  title: { ...theme.typography.title, color: theme.colors.text },
  label: { ...theme.typography.body, color: theme.colors.text },
  input: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 13, borderWidth: 1, color: theme.colors.text, padding: theme.spacing.md },
  action: { alignItems: 'center', backgroundColor: theme.colors.primary, borderRadius: 13, padding: theme.spacing.md },
  actionText: { ...theme.typography.body, color: theme.colors.surface, fontWeight: '700' },
  disabled: { backgroundColor: theme.colors.disabled },
  error: { ...theme.typography.body, color: theme.colors.danger },
});
