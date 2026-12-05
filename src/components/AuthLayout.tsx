import Feather from '@expo/vector-icons/Feather';
import type { PropsWithChildren } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { theme } from '../theme';
import { BrandMark } from './BrandMark';
import { Screen } from './Screen';

export function AuthLayout({ children }: PropsWithChildren): React.JSX.Element {
  const { width } = useWindowDimensions();
  const wide = width >= 840;

  return (
    <Screen scroll>
      <View style={[styles.layout, wide && styles.wide]}>
        {wide ? (
          <View style={styles.cover} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.orbit} />
            <View style={styles.outerOrbit} />
            <BrandMark light />
            <View style={styles.illustration}>
              <View style={[styles.bubble, styles.received]}>
                <Feather name="message-square" color={theme.colors.primary} size={23} />
                <View style={styles.lines}><View style={styles.line} /><View style={[styles.line, styles.shortLine]} /></View>
              </View>
              <View style={[styles.bubble, styles.sent]}>
                <View style={styles.lines}><View style={[styles.line, styles.sentLine]} /><View style={[styles.line, styles.shortLine, styles.sentLine]} /></View>
                <Feather name="check" color={theme.colors.surface} size={23} />
              </View>
            </View>
            <Text style={styles.coverTitle}>Give teamwork a place to talk.</Text>
            <Text style={styles.coverCopy}>Conversations, projects, and the people behind them.</Text>
          </View>
        ) : null}
        <View style={styles.formPanel}>
          {!wide ? <View style={styles.formBrand}><BrandMark /></View> : null}
          {children}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  layout: { flexGrow: 1, width: '100%', maxWidth: 1160, alignSelf: 'center', justifyContent: 'center' },
  wide: { flexDirection: 'row', alignItems: 'stretch', flexGrow: 0, marginVertical: 'auto' },
  cover: { flex: 1, minHeight: 560, backgroundColor: theme.colors.ink, borderRadius: 28, padding: 34, overflow: 'hidden' },
  orbit: { width: 390, height: 390, borderRadius: 195, position: 'absolute', borderWidth: 1, borderColor: '#405485', top: 38, right: -92 },
  outerOrbit: { width: 490, height: 490, borderRadius: 245, position: 'absolute', borderWidth: 1, borderColor: '#283E70', top: -12, right: -142 },
  illustration: { flex: 1, justifyContent: 'center', gap: 16, marginVertical: 28 },
  bubble: { flexDirection: 'row', alignItems: 'center', width: '76%', padding: 19, gap: 14, borderRadius: 22 },
  received: { alignSelf: 'flex-start', backgroundColor: theme.colors.surface, borderBottomLeftRadius: 5 },
  sent: { alignSelf: 'flex-end', backgroundColor: theme.colors.primary, borderBottomRightRadius: 5 },
  lines: { flex: 1, gap: 9 },
  line: { height: 7, borderRadius: 4, backgroundColor: '#B9C8F1' },
  shortLine: { width: '62%' },
  sentLine: { backgroundColor: '#BEC8FF' },
  coverTitle: { color: theme.colors.surface, fontSize: 34, fontWeight: '800', letterSpacing: -1, lineHeight: 41, maxWidth: 350 },
  coverCopy: { ...theme.typography.body, color: theme.colors.railText, marginTop: 10 },
  formPanel: { flex: 1, width: '100%', maxWidth: 500, alignSelf: 'center', backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, padding: 26, borderRadius: 24, marginHorizontal: 8 },
  formBrand: { marginBottom: 24 },
});
