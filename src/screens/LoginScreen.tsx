import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Screen } from '../components/Screen';
import { theme } from '../theme';
import { useAuth } from '../state/AuthContext';
import { authService } from '../auth';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../navigation/types';

export function LoginScreen(): React.JSX.Element {
  const { login } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList>>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(): Promise<void> {
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setError(null);
    setNotice(null);
    setIsSubmitting(true);
    try {
      await login(email, password);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to sign in.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function resetPassword(): Promise<void> {
    if (!email.trim()) {
      setError('Enter your email first.');
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await authService.sendPasswordReset(email.trim());
      setNotice('Password reset instructions were sent to your email.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to send password reset instructions.');
    }
  }

  return (
    <Screen scroll>
      <View style={styles.container}>
        <Text style={styles.title}>Sign in to ConnectFlow</Text>
        <TextInput accessibilityLabel="Email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="Email" value={email} onChangeText={setEmail} style={styles.input} />
        <TextInput accessibilityLabel="Password" autoCapitalize="none" autoComplete="password" placeholder="Password" secureTextEntry value={password} onChangeText={setPassword} style={styles.input} />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {notice ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text> : null}
        <Pressable disabled={isSubmitting} onPress={() => void submit()} style={({ pressed }) => [styles.button, pressed && styles.pressed, isSubmitting && styles.disabled]}>
          <Text style={styles.buttonText}>{isSubmitting ? 'Signing in...' : 'Sign in'}</Text>
        </Pressable>
        <Pressable onPress={() => void resetPassword()} accessibilityRole="button">
          <Text style={styles.link}>Forgot password?</Text>
        </Pressable>
        <Pressable onPress={() => navigation.navigate('Register')} accessibilityRole="button">
          <Text style={styles.link}>Create an account</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', gap: theme.spacing.md },
  title: { ...theme.typography.title, color: theme.colors.text, marginBottom: theme.spacing.md },
  input: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 8, borderWidth: 1, color: theme.colors.text, padding: theme.spacing.md },
  error: { ...theme.typography.caption, color: theme.colors.danger },
  notice: { ...theme.typography.caption, color: theme.colors.primary },
  button: { alignItems: 'center', backgroundColor: theme.colors.primary, borderRadius: 8, padding: theme.spacing.md },
  pressed: { opacity: 0.8 },
  disabled: { backgroundColor: theme.colors.disabled },
  buttonText: { ...theme.typography.body, color: theme.colors.surface, fontWeight: '700' },
  link: { ...theme.typography.caption, color: theme.colors.primary, textAlign: 'center' },
});
