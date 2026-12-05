import Feather from '@expo/vector-icons/Feather';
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
      <View style={styles.icon}>
        {loading ? <ActivityIndicator color={theme.colors.primary} /> : <Feather name="inbox" size={25} color={theme.colors.primary} />}
      </View>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', flexGrow: 1, gap: theme.spacing.sm, padding: theme.spacing.lg },
  icon: { backgroundColor: theme.colors.primaryTint, borderRadius: 18, width: 54, height: 54, alignItems: 'center', justifyContent: 'center' },
  title: { ...theme.typography.heading, color: theme.colors.text, textAlign: 'center' },
  message: { ...theme.typography.body, color: theme.colors.mutedText, textAlign: 'center' },
});
