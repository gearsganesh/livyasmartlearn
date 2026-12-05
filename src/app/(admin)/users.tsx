import { router } from 'expo-router';
import { useState } from 'react';
import { Badge, Card, Chip, ErrorBox, Field, Loading, notify, P, Row, Screen, Small, confirm, useLoad } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { date } from '../../lib/format';
import { must, supabase } from '../../lib/supabase';
import type { Profile, Role } from '../../lib/types';

const ROLES: Role[] = ['client', 'doctor', 'staff', 'admin'];

export default function Users() {
  const { profile: me } = useAuth();
  const isAdmin = me?.role === 'admin';
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<Role | null>(null);

  const { data, error, loading, reload } = useLoad(async () => {
    let q = supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(200);
    if (role) q = q.eq('role', role);
    if (query.trim()) q = q.ilike('full_name', `%${query.trim()}%`);
    return must(await q) as Profile[];
  }, [role, query]);

  async function changeRole(p: Profile, r: Role) {
    if (p.role === r) return;
    if (!(await confirm('Change role?', `${p.full_name || 'This user'}: ${p.role} → ${r}`))) return;
    const { error: e } = await supabase.from('profiles').update({ role: r }).eq('id', p.id);
    if (e) return notify('Could not change role', e.message);
    reload();
  }

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Field label="Search by name" value={query} onChangeText={setQuery} onSubmitEditing={reload} />
      <Row>
        <Chip label="All" active={!role} onPress={() => setRole(null)} />
        {ROLES.map((r) => (
          <Chip key={r} label={r} active={role === r} onPress={() => setRole(r)} />
        ))}
      </Row>
      {!isAdmin ? <Small>Only admins can change roles.</Small> : null}
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}
      {data?.map((p) => (
        <Card key={p.id} onPress={p.role === 'doctor' ? () => router.push(`/admin/doctor/${p.id}`) : undefined}>
          <Row style={{ justifyContent: 'space-between' }}>
            <P style={{ fontWeight: '700' }}>{p.full_name || '(no name)'}</P>
            <Badge label={p.role} tone="info" />
          </Row>
          <Small>Joined {date(p.created_at)}</Small>
          {isAdmin && p.id !== me?.id ? (
            <Row gap={6}>
              <Small>Set role:</Small>
              {ROLES.map((r) => (
                <Chip key={r} label={r} active={p.role === r} onPress={() => changeRole(p, r)} />
              ))}
            </Row>
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}
