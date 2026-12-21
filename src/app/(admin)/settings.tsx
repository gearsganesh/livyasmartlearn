import { useState } from 'react';
import { Badge, Button, Card, Chip, confirm, ErrorBox, Field, H2, Loading, notify, Row, Screen, Small, useLoad } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { must, supabase } from '../../lib/supabase';
import type { Category } from '../../lib/types';

export default function Settings() {
  const { profile, signOut } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const [share, setShare] = useState('');
  const [cat, setCat] = useState('');

  const { data, error, loading, reload } = useLoad(async () => {
    const [settings, cats] = await Promise.all([supabase.from('app_settings').select('*'), supabase.from('categories').select('*').order('name')]);
    const map = Object.fromEntries((must(settings) as { key: string; value: string }[]).map((s) => [s.key, s.value]));
    setShare(map.default_revenue_share_pct ?? '70');
    return { settings: map, categories: must(cats) as Category[] };
  });

  async function setSetting(key: string, value: string) {
    const { error: e } = await supabase.from('app_settings').update({ value }).eq('key', key);
    if (e) return notify('Could not save', e.message);
    reload();
  }

  async function setMode(mode: 'test' | 'live') {
    if (mode === 'live' && !(await confirm('Switch to live payments?', 'Only do this after the Razorpay payment function is deployed. Until then, purchases stay "pending".'))) return;
    setSetting('payments_mode', mode);
  }

  async function addCategory() {
    const name = cat.trim();
    if (!name) return;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const { error: e } = await supabase.from('categories').insert({ name, slug });
    if (e) return notify('Could not add', e.message);
    setCat('');
    reload();
  }

  async function removeCategory(c: Category) {
    if (!(await confirm('Delete category?', `${c.name}. Courses in it become uncategorised.`))) return;
    const { error: e } = await supabase.from('categories').delete().eq('id', c.id);
    if (e) return notify('Could not delete', e.message);
    reload();
  }

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}
      {data ? (
        <>
          <H2>Payments</H2>
          <Card>
            <Row>
              <Small>Mode</Small>
              <Badge label={data.settings.payments_mode ?? 'test'} tone={data.settings.payments_mode === 'live' ? 'good' : 'warn'} />
            </Row>
            <Small>Test: purchases are approved at once, without payment (for trying the app). Live: orders wait for the payment gateway.</Small>
            {isAdmin ? (
              <Row>
                <Chip label="Test" active={data.settings.payments_mode !== 'live'} onPress={() => setMode('test')} />
                <Chip label="Live" active={data.settings.payments_mode === 'live'} onPress={() => setMode('live')} />
              </Row>
            ) : null}
          </Card>

          <H2>Default doctor revenue share</H2>
          <Card>
            <Small>Applied to new doctors. Change one doctor's share from their review page.</Small>
            <Field label="Provider share (%)" value={share} onChangeText={setShare} keyboardType="decimal-pad" editable={isAdmin} />
            {isAdmin ? <Button title="Save" small onPress={() => setSetting('default_revenue_share_pct', share)} style={{ alignSelf: 'flex-start' }} /> : null}
          </Card>

          <H2>Categories</H2>
          <Card>
            <Row>
              {data.categories.map((c) => (
                <Chip key={c.id} label={`${c.name}  ✕`} onPress={() => removeCategory(c)} />
              ))}
            </Row>
            <Field label="New category" value={cat} onChangeText={setCat} />
            <Button title="Add category" small variant="secondary" onPress={addCategory} style={{ alignSelf: 'flex-start' }} />
          </Card>
        </>
      ) : null}
      <Button title="Sign out" variant="ghost" onPress={signOut} />
    </Screen>
  );
}
