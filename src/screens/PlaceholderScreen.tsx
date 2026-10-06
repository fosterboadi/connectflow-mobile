import { Text, StyleSheet } from 'react-native';

import { Screen } from '../components/Screen';
import { theme } from '../theme';

type PlaceholderScreenProps = { title: string };

export function PlaceholderScreen({ title }: PlaceholderScreenProps): React.JSX.Element {
  return (
    <Screen>
      <Text style={styles.title}>{title}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...theme.typography.title, color: theme.colors.text },
});
