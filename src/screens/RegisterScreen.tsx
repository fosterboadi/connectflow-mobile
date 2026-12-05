import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { AuthLayout } from '../components/AuthLayout';
import { theme } from '../theme';
import { useAuth } from '../state/AuthContext';
import type { AuthStackParamList } from '../navigation/types';

export function RegisterScreen(): React.JSX.Element {
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList>>();
  const { register } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(): Promise<void> {
    if (!email.trim() || password.length < 6) {
      setError('Enter an email and a password with at least 6 characters.');
      return;
    }
    if (password !== confirmation) {
      setError('Passwords do not match.');
      return;
    }
    setError(null);
    setNotice(null);
    setIsSubmitting(true);
    try {
      await register(email, password);
      setNotice('Account created. Check your email to verify it, then sign in.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to create your account.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <View style={styles.container}>
        <Text style={styles.title}>Create your ConnectFlow account</Text>
        <Text style={styles.subtitle}>A verification email will be sent after registration.</Text>
        <Text style={styles.fieldLabel}>Email address</Text>
        <TextInput accessibilityLabel="Email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="Email" value={email} onChangeText={setEmail} style={styles.input} />
        <Text style={styles.fieldLabel}>Password</Text>
        <TextInput accessibilityLabel="Password" autoCapitalize="none" autoComplete="new-password" placeholder="Password" secureTextEntry value={password} onChangeText={setPassword} style={styles.input} />
        <Text style={styles.fieldLabel}>Confirm password</Text>
        <TextInput accessibilityLabel="Confirm password" autoCapitalize="none" autoComplete="new-password" placeholder="Confirm password" secureTextEntry value={confirmation} onChangeText={setConfirmation} style={styles.input} />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {notice ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text> : null}
        <Pressable accessibilityRole="button" disabled={isSubmitting} onPress={() => void submit()} style={({ pressed }) => [styles.button, pressed && styles.pressed, isSubmitting && styles.disabled]}>
          <Text style={styles.buttonText}>{isSubmitting ? 'Creating account...' : 'Create account'}</Text>
        </Pressable>
        <Pressable onPress={() => navigation.navigate('Login')} accessibilityRole="button">
          <Text style={styles.link}>Back to sign in</Text>
        </Pressable>
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  container: { justifyContent: 'center', gap: theme.spacing.md },
  title: { ...theme.typography.title, color: theme.colors.text },
  subtitle: { ...theme.typography.body, color: theme.colors.mutedText },
  fieldLabel: { ...theme.typography.caption, color: theme.colors.ink, fontWeight: '700', marginBottom: -10 },
  input: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 13, borderWidth: 1, color: theme.colors.text, padding: theme.spacing.md },
  error: { ...theme.typography.caption, color: theme.colors.danger },
  notice: { ...theme.typography.caption, color: theme.colors.primary },
  button: { alignItems: 'center', backgroundColor: theme.colors.primary, borderRadius: 13, padding: theme.spacing.md },
  pressed: { opacity: 0.8 },
  disabled: { backgroundColor: theme.colors.disabled },
  buttonText: { ...theme.typography.body, color: theme.colors.surface, fontWeight: '700' },
  link: { ...theme.typography.caption, color: theme.colors.primary, textAlign: 'center' },
});
