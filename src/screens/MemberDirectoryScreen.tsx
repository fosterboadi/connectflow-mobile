import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiClient } from '../api';
import { listApiRecords } from '../api/resources';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import { theme } from '../theme';
import { useAuth } from '../state/AuthContext';
import type { AppStackParamList } from '../navigation/types';

type Member = { id: string | number; full_name: string; username: string; role: string; can_manage: boolean };
const roles = [
  ['TEAM_MEMBER', 'Team member'], ['TEAM_MANAGER', 'Team manager'],
  ['DEPT_HEAD', 'Department head'], ['ORG_ADMIN', 'Workspace administrator'],
  ['AUDITOR', 'Auditor'], ['COMPLIANCE_OFFICER', 'Compliance officer'],
] as const;

export function MemberDirectoryScreen({ navigation }: NativeStackScreenProps<AppStackParamList, 'MemberDirectory'>) {
  const { user } = useAuth();
  const canInvite = ['ORG_ADMIN', 'SUPER_ADMIN', 'TEAM_MANAGER', 'DEPT_HEAD'].includes(user?.role ?? '');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [members, setMembers] = useState<Member[] | null>(null);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<string | number | null>(null);
  const [removing, setRemoving] = useState<string | number | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setMembers(await listApiRecords<Member>('users/directory/'));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load the member directory.');
    }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function changeMember(member: Member, role?: string) {
    if (pending) return;
    setPending(true);
    setError(null);
    const path = `users/${encodeURIComponent(member.id)}/membership/`;
    try {
      if (role) {
        const updated = await apiClient.patch<{ role: string }>(path, { role });
        setMembers((current) => current?.map((item) => item.id === member.id ? { ...item, role: updated.role } : item) ?? null);
      } else {
        await apiClient.delete(path);
        setMembers((current) => current?.filter((item) => item.id !== member.id) ?? null);
      }
      setEditing(null);
      setRemoving(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to change the membership.');
    } finally {
      setPending(false);
    }
  }

  async function sendInvite() {
    if (pending || !inviteEmail.trim()) return;
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      await apiClient.post('users/invite-member/', { email: inviteEmail.trim() });
      setNotice('Invitation sent.');
      setInviteEmail('');
      setInviteOpen(false);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to send the invitation.');
    } finally {
      setPending(false);
    }
  }

  return <Screen>
    {canInvite ? <Action label={inviteOpen ? 'Close invitation' : 'Invite member'} disabled={pending} onPress={() => setInviteOpen(!inviteOpen)} /> : null}
    {inviteOpen ? <View style={styles.card}>
      <TextInput accessibilityLabel="Invitee email" placeholder="Email address" keyboardType="email-address" autoCapitalize="none"
        editable={!pending} style={styles.input} value={inviteEmail} onChangeText={setInviteEmail} />
      <Action label="Send invitation" disabled={pending || !inviteEmail.trim()} onPress={() => void sendInvite()} />
    </View> : null}
    {notice ? <Text accessibilityLiveRegion="polite">{notice}</Text> : null}
    <TextInput accessibilityLabel="Filter members" placeholder="Filter members" style={styles.input} value={query} onChangeText={setQuery} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {!members ? error ? <Action label="Retry" onPress={() => void load()} /> : <StateView title="Loading members" loading /> : <FlatList
      data={members.filter((member) => `${member.full_name} ${member.username}`.toLowerCase().includes(query.trim().toLowerCase()))}
      ListEmptyComponent={<StateView title="No matching members" />}
      keyExtractor={(member) => String(member.id)}
      renderItem={({ item }) => <View style={styles.card}>
        <Action label={item.full_name || item.username} onPress={() => navigation.navigate('MemberProfile', { memberId: String(item.id) })} />
        <Text>{roles.find(([id]) => id === item.role)?.[1] ?? 'Platform administrator'}</Text>
        {item.can_manage ? <>
          <Action label="Change role" disabled={pending} onPress={() => { setEditing(editing === item.id ? null : item.id); setRemoving(null); }} />
          <Action label="Remove member" disabled={pending} onPress={() => { setRemoving(item.id); setEditing(null); }} />
        </> : null}
        {editing === item.id ? roles.map(([role, label]) => <Action key={role} label={label} disabled={pending || role === item.role}
          onPress={() => void changeMember(item, role)} />) : null}
        {removing === item.id ? <>
          <Text>Remove this member from the workspace, its chats, and projects?</Text>
          <Action label="Confirm removal" disabled={pending} onPress={() => void changeMember(item)} />
          <Action label="Keep member" disabled={pending} onPress={() => setRemoving(null)} />
        </> : null}
      </View>}
    />}
  </Screen>;
}

function Action({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={styles.action}>
    <Text style={disabled ? styles.muted : styles.label}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: theme.colors.surface, borderRadius: 12, marginVertical: 5, padding: 10, gap: 4 },
  input: { padding: 10, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 10, color: theme.colors.text },
  action: { padding: 8, backgroundColor: theme.colors.primaryTint, borderRadius: 8 },
  label: { color: theme.colors.primary, fontWeight: '700' },
  muted: { color: theme.colors.mutedText },
  error: { color: theme.colors.danger, marginVertical: 8 },
});
