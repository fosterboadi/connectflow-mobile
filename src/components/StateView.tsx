import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme';

type StateViewProps = {
  title: string;
  message?: string;
  loading?: boolean;
};

export function StateView({ title, message, loading = false }: StateViewProps): React.JSX.Element {
  return (
    <View style={styles.container}>
      {loading ? <ActivityIndicator color={theme.colors.primary} /> : null}
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', flex: 1, gap: theme.spacing.sm },
  title: { ...theme.typography.heading, color: theme.colors.text, textAlign: 'center' },
  message: { ...theme.typography.body, color: theme.colors.mutedText, textAlign: 'center' },
});
