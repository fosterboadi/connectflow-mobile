import Feather from '@expo/vector-icons/Feather';
import { StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme';

export function BrandMark({ light = false }: { light?: boolean }): React.JSX.Element {
  return (
    <View style={styles.brand}>
      <View style={styles.mark} importantForAccessibility="no">
        <Feather name="message-circle" color={theme.colors.surface} size={21} />
      </View>
      <Text style={[styles.name, light && styles.light]}>ConnectFlow</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  mark: { alignItems: 'center', backgroundColor: theme.colors.primary, borderRadius: 12, height: 38, justifyContent: 'center', width: 38 },
  name: { color: theme.colors.ink, fontSize: 19, fontWeight: '800', letterSpacing: -0.5 },
  light: { color: theme.colors.surface },
});
