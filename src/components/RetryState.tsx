import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme';
import { StateView } from './StateView';

type RetryStateProps = { message: string; onRetry: () => void };

export function RetryState({ message, onRetry }: RetryStateProps): React.JSX.Element {
  return (
    <View style={styles.container}>
      <StateView title="Something went wrong" message={message} />
      <Pressable onPress={onRetry} style={styles.button}>
        <Text style={styles.buttonText}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  button: { alignSelf: 'center', backgroundColor: theme.colors.primary, borderRadius: 8, paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.sm },
  buttonText: { ...theme.typography.body, color: theme.colors.surface, fontWeight: '700' },
});
