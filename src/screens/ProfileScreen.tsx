import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Screen } from '../components/Screen';
import { theme } from '../theme';
import { useAuth } from '../state/AuthContext';
import { authService } from '../auth';

export function ProfileScreen(): React.JSX.Element {
  const { user, logout, updateUser } = useAuth();
  const [firstName, setFirstName] = useState(user?.first_name ?? '');
  const [lastName, setLastName] = useState(user?.last_name ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [status, setStatus] = useState<string | null>(null);
  const [isCheckingVerification, setIsCheckingVerification] = useState(false);
  const [isResendingVerification, setIsResendingVerification] = useState(false);

  return (
    <Screen scroll>
      <View style={styles.identity}>
      <Text accessibilityRole="header" style={styles.title}>{user?.full_name || user?.email || 'Profile'}</Text>
      <Text style={styles.email}>{user?.email}</Text>
      <Text style={[styles.verification, user?.email_verified ? styles.verified : styles.unverified]}>
        {user?.email_verified ? 'Email verified' : 'Email verification required'}
      </Text>
      </View>
      {!user?.email_verified ? (
        <>
          <Pressable disabled={isCheckingVerification} onPress={() => void (async () => {
            setIsCheckingVerification(true);
            try {
              const verified = await authService.refreshVerification();
              setStatus(verified ? 'Email verified. Sign in again if prompted.' : 'Email is not verified yet.');
            } catch (error) {
              setStatus(error instanceof Error ? error.message : 'Unable to check verification status.');
            } finally {
              setIsCheckingVerification(false);
            }
          })()}><Text style={styles.link}>{isCheckingVerification ? 'Checking...' : 'I verified my email'}</Text></Pressable>
          <Pressable disabled={isResendingVerification} onPress={() => void (async () => {
            setIsResendingVerification(true);
            try {
              await authService.resendVerification();
              setStatus('Verification email sent.');
            } catch (error) {
              setStatus(error instanceof Error ? error.message : 'Unable to resend verification email.');
            } finally {
              setIsResendingVerification(false);
            }
          })()}><Text style={styles.link}>{isResendingVerification ? 'Sending...' : 'Resend verification email'}</Text></Pressable>
        </>
      ) : null}
      <TextInput accessibilityLabel="First name" placeholder="First name" value={firstName} onChangeText={setFirstName} style={styles.input} />
      <TextInput accessibilityLabel="Last name" placeholder="Last name" value={lastName} onChangeText={setLastName} style={styles.input} />
      <TextInput accessibilityLabel="Bio" multiline placeholder="Bio" value={bio} onChangeText={setBio} style={[styles.input, styles.bio]} />
      {status ? <Text accessibilityLiveRegion="polite" style={styles.status}>{status}</Text> : null}
      <Pressable onPress={() => void updateUser({ first_name: firstName.trim(), last_name: lastName.trim(), bio }).then(() => setStatus('Profile saved.')).catch((error: unknown) => setStatus(error instanceof Error ? error.message : 'Unable to save profile.'))} style={({ pressed }) => [styles.save, pressed && styles.pressed]}>
        <Text style={styles.saveText}>Save profile</Text>
      </Pressable>
      <Pressable onPress={() => void logout().catch(() => setStatus('Unable to sign out. Try again.'))} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Text style={styles.buttonText}>Sign out</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { backgroundColor: theme.colors.surface, borderRadius: 20, borderColor: theme.colors.border, borderWidth: 1, padding: 20 },
  title: { ...theme.typography.title, color: theme.colors.text },
  email: { ...theme.typography.body, color: theme.colors.mutedText, marginTop: theme.spacing.sm },
  verification: { ...theme.typography.caption, marginTop: theme.spacing.sm },
  verified: { color: theme.colors.primary },
  unverified: { color: theme.colors.danger },
  link: { ...theme.typography.caption, color: theme.colors.primary, marginTop: theme.spacing.sm },
  input: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 13, borderWidth: 1, color: theme.colors.text, marginTop: theme.spacing.md, padding: theme.spacing.md },
  bio: { minHeight: 100, textAlignVertical: 'top' },
  status: { ...theme.typography.caption, color: theme.colors.primary, marginTop: theme.spacing.sm },
  save: { alignItems: 'center', backgroundColor: theme.colors.primary, borderRadius: 13, marginTop: theme.spacing.md, padding: theme.spacing.md },
  saveText: { ...theme.typography.body, color: theme.colors.surface, fontWeight: '700' },
  button: { alignItems: 'center', borderColor: theme.colors.danger, borderRadius: 13, borderWidth: 1, marginTop: theme.spacing.xl, padding: theme.spacing.md },
  pressed: { opacity: 0.8 },
  buttonText: { ...theme.typography.body, color: theme.colors.danger, fontWeight: '700' },
});
