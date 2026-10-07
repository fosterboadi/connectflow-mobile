import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { Screen } from '../components/Screen';
import { featureCatalog, type FeatureDefinition } from '../features/catalog';
import type { AppStackParamList } from '../navigation/types';
import { theme } from '../theme';
import { useAuth } from '../state/AuthContext';

type Props = NativeStackScreenProps<AppStackParamList, 'Home'>;
const groups: FeatureDefinition['group'][] = ['People', 'Work', 'Operations', 'Resources'];

export function HomeScreen({ navigation }: Props): React.JSX.Element {
  const { user } = useAuth();
  const [openGroup, setOpenGroup] = useState<FeatureDefinition['group'] | null>('Work');
  const grouped = useMemo(() => groups.map((group) => ({ group, features: featureCatalog.filter((feature) => feature.group === group) })), []);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>CONNECTFLOW WORKSPACE</Text>
        <Text style={styles.title}>Good to see you{user?.first_name ? `, ${user.first_name}` : ''}</Text>
        <Text style={styles.subtitle}>Jump back into your work or explore a workspace area.</Text>

        <View style={styles.quickActions}>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Conversations')} style={({ pressed }) => [styles.quickAction, styles.messagesAction, pressed && styles.pressed]}>
            <Text style={styles.quickIcon}>✦</Text>
            <Text style={styles.quickTitle}>Messages</Text>
            <Text style={styles.quickCopy}>Chat with your team</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Notifications')} style={({ pressed }) => [styles.quickAction, pressed && styles.pressed]}>
            <Text style={styles.quickIcon}>◷</Text>
            <Text style={styles.quickTitleDark}>Notifications</Text>
            <Text style={styles.quickCopyDark}>Recent activity</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Workspace areas</Text>
        <Text style={styles.sectionCopy}>Choose an area to see its tools.</Text>
        {grouped.map(({ group, features }) => {
          const isOpen = openGroup === group;
          return (
            <View key={group} style={styles.group}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => setOpenGroup(isOpen ? null : group)} style={({ pressed }) => [styles.groupHeader, pressed && styles.pressed]}>
                <View style={styles.groupHeading}>
                  <Text style={styles.groupTitle}>{group}</Text>
                  <Text style={styles.groupCount}>{features.length} {features.length === 1 ? 'area' : 'areas'}</Text>
                </View>
                <Text style={styles.chevron}>{isOpen ? '⌃' : '⌄'}</Text>
              </Pressable>
              {isOpen ? (
                <View style={styles.groupBody}>
                  {features.map((feature) => (
                    <Pressable key={feature.key} accessibilityRole="button" onPress={() => navigation.navigate('FeatureList', { featureKey: feature.key })} style={({ pressed }) => [styles.featureRow, pressed && styles.pressed]}>
                      <View style={styles.featureText}>
                        <Text style={styles.featureTitle}>{feature.title}</Text>
                        <Text numberOfLines={1} style={styles.featureDescription}>{feature.description}</Text>
                      </View>
                      <Text style={styles.arrow}>›</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: theme.spacing.xl },
  eyebrow: { ...theme.typography.caption, color: theme.colors.primary, fontWeight: '700', letterSpacing: 1 },
  title: { ...theme.typography.title, color: theme.colors.text, marginTop: theme.spacing.sm },
  subtitle: { ...theme.typography.body, color: theme.colors.mutedText, marginTop: theme.spacing.sm },
  quickActions: { flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.lg },
  quickAction: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 14, borderWidth: 1, flex: 1, minHeight: 132, padding: theme.spacing.md },
  messagesAction: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  quickIcon: { color: theme.colors.surface, fontSize: 22, fontWeight: '700' },
  quickTitle: { ...theme.typography.heading, color: theme.colors.surface, marginTop: theme.spacing.sm },
  quickCopy: { ...theme.typography.caption, color: '#DDE3EE', marginTop: theme.spacing.xs },
  quickTitleDark: { ...theme.typography.heading, color: theme.colors.text, marginTop: theme.spacing.sm },
  quickCopyDark: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: theme.spacing.xs },
  sectionTitle: { ...theme.typography.heading, color: theme.colors.text, marginTop: theme.spacing.xl },
  sectionCopy: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: theme.spacing.xs },
  group: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: 12, borderWidth: 1, marginTop: theme.spacing.sm, overflow: 'hidden' },
  groupHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', minHeight: 62, paddingHorizontal: theme.spacing.md },
  groupHeading: { flex: 1 },
  groupTitle: { ...theme.typography.body, color: theme.colors.text, fontWeight: '700' },
  groupCount: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: 2 },
  chevron: { color: theme.colors.primary, fontSize: 23, fontWeight: '700', paddingLeft: theme.spacing.md },
  groupBody: { borderTopColor: theme.colors.border, borderTopWidth: 1 },
  featureRow: { alignItems: 'center', borderBottomColor: theme.colors.border, borderBottomWidth: 1, flexDirection: 'row', minHeight: 62, paddingHorizontal: theme.spacing.md },
  featureText: { flex: 1 },
  featureTitle: { ...theme.typography.body, color: theme.colors.text, fontWeight: '600' },
  featureDescription: { ...theme.typography.caption, color: theme.colors.mutedText, marginTop: 2 },
  arrow: { color: theme.colors.mutedText, fontSize: 24, paddingLeft: theme.spacing.sm },
  pressed: { opacity: 0.75 },
});
