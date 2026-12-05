import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { theme } from '../theme';

export function Screen({ children, scroll = false }: PropsWithChildren<{ scroll?: boolean }>): React.JSX.Element {
  return (
    <SafeAreaView style={styles.safeArea}>
      {scroll ? (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      ) : <View style={styles.content}>{children}</View>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: theme.colors.background },
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1, padding: theme.spacing.md },
  content: { flex: 1, width: '100%', maxWidth: 1080, alignSelf: 'center', padding: theme.spacing.md },
});
