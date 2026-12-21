import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { colors } from '../../components/theme';
import { Badge, Card, Chip, confirm, Empty, ErrorBox, Field, Loading, notify, P, Row, Screen, Small, useLoad } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { date } from '../../lib/format';
import { must, supabase } from '../../lib/supabase';
import { ROLE_LABEL, type AdminUser, type Role } from '../../lib/types';

/** The roles an admin hands out. 'doctor' is the database name for a provider. */
const ASSIGNABLE: Role[] = ['client', 'doctor', 'admin'];
const TONE: Record<Role, 'neutral' | 'good' | 'info' | 'warn'> = { client: 'neutral', doctor: 'good', staff: 'info', admin: 'warn' };

function initials(name: string, email: string) {
  const src = name.trim() || email;
  return src
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

function RoleSwitch({ value, onChange }: { value: Role; onChange: (r: Role) => void }) {
  return (
    <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: colors.border, borderRadius: 8, overflow: 'hidden', alignSelf: 'flex-start' }}>
      {ASSIGNABLE.map((r, i) => {
        const active = value === r;
        return (
          <Pressable
            key={r}
            onPress={() => onChange(r)}
            style={{
              paddingVertical: 7,
              paddingHorizontal: 14,
              backgroundColor: active ? colors.primary : '#fff',
              borderLeftWidth: i ? 1 : 0,
              borderLeftColor: colors.border,
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: '700', color: active ? '#fff' : colors.text }}>{ROLE_LABEL[r]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function Users() {
  const { profile: me } = useAuth();
  const isAdmin = me?.role === 'admin';
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<Role | null>(null);

  const { data, error, loading, reload } = useLoad(async () => {
    const [users, counts] = await Promise.all([
      supabase.rpc('admin_users', { p_search: query.trim() || null, p_role: role }),
      supabase.rpc('role_counts'),
    ]);
    return { users: must(users) as AdminUser[], counts: (must(counts) ?? {}) as Partial<Record<Role, number>> };
  }, [role, query]);

  async function changeRole(u: AdminUser, r: Role) {
    if (u.role === r) return;
    const who = u.full_name || u.email;
    const extra =
      r === 'doctor'
        ? '\n\nThey will get the provider portal and can publish courses, classes and 1:1 sessions.'
        : r === 'admin'
          ? '\n\nThey will get full admin rights, including changing other users’ roles.'
          : '';
    if (!(await confirm('Change access?', `${who}: ${ROLE_LABEL[u.role]} → ${ROLE_LABEL[r]}${extra}`))) return;
    const { error: e } = await supabase.from('profiles').update({ role: r }).eq('id', u.id);
    if (e) return notify('Could not change role', e.message);
    reload();
  }

  const counts = data?.counts ?? {};
  const total = Object.values(counts).reduce((a, n) => a + (n ?? 0), 0);

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <View style={{ gap: 2 }}>
        <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text }}>Users & access</Text>
        <Small>Everyone who signs up starts as a client. Upgrade people to provider or admin here.</Small>
      </View>
      <Field label="Search" placeholder="Name or email" value={query} onChangeText={setQuery} autoCapitalize="none" />
      <Row>
        <Chip label={`All (${total})`} active={!role} onPress={() => setRole(null)} />
        {(['client', 'doctor', 'admin', ...(counts.staff ? (['staff'] as Role[]) : [])] as Role[]).map((r) => (
          <Chip key={r} label={`${ROLE_LABEL[r]}s (${counts[r] ?? 0})`} active={role === r} onPress={() => setRole(r)} />
        ))}
      </Row>
      {!isAdmin ? <Small>Only admins can change access. You can view the list.</Small> : null}
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}
      {data && !data.users.length ? <Empty title="No users found" text="Try another search or filter." /> : null}
      {data?.users.map((u) => {
        const self = u.id === me?.id;
        const locked = u.is_owner || self;
        return (
          <Card key={u.id}>
            <Row style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }} gap={12}>
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: colors.primaryDark, fontWeight: '800' }}>{initials(u.full_name, u.email)}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Row gap={6}>
                  <P style={{ fontWeight: '700' }}>{u.full_name || '(no name)'}</P>
                  <Badge label={ROLE_LABEL[u.role]} tone={TONE[u.role]} />
                  {u.is_owner ? <Badge label="Owner" tone="info" /> : null}
                  {self ? <Badge label="You" /> : null}
                </Row>
                <Small>
                  {u.email}
                  {u.phone ? ` · ${u.phone}` : ''}
                </Small>
                <Small>
                  Joined {date(u.created_at)}
                  {u.last_sign_in_at ? ` · last sign-in ${date(u.last_sign_in_at)}` : ''}
                </Small>
              </View>
            </Row>
            {isAdmin && !locked ? (
              <Row style={{ justifyContent: 'space-between' }}>
                <RoleSwitch value={u.role} onChange={(r) => changeRole(u, r)} />
                {u.role === 'doctor' ? (
                  <Text onPress={() => router.push(`/admin/doctor/${u.id}`)} style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>
                    Provider profile & revenue share →
                  </Text>
                ) : null}
              </Row>
            ) : isAdmin && locked ? (
              <Small>{u.is_owner ? 'The owner account always stays admin.' : 'You cannot change your own access.'}</Small>
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}
