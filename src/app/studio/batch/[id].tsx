import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Badge, Button, Card, confirm, ErrorBox, Field, H2, Loading, notify, P, Row, Screen, Small, statusTone, useLoad } from '../../../components/ui';
import { colors } from '../../../components/theme';
import { useAuth } from '../../../lib/auth';
import { parseLocal, statusLabel, toLocalInput } from '../../../lib/format';
import { fetchNames } from '../../../lib/people';
import { must, supabase } from '../../../lib/supabase';
import type { Batch } from '../../../lib/types';

type Reg = { id: string; user_id: string; status: string; created_at: string };

export default function BatchEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const { session, doctor } = useAuth();
  const uid = session?.user.id;

  const { data, error, reload } = useLoad(async () => {
    if (isNew) return { batch: null as Batch | null, regs: [] as (Reg & { name: string })[] };
    const batch = must(await supabase.from('offline_batches').select('*').eq('id', id).single()) as Batch;
    const regs = must(await supabase.from('batch_registrations').select('id, user_id, status, created_at').eq('batch_id', id).order('created_at')) as Reg[];
    const names = await fetchNames(regs.map((r) => r.user_id));
    return { batch, regs: regs.map((r) => ({ ...r, name: names.get(r.user_id) ?? '' })) };
  }, [id]);

  const [f, setF] = useState({ title: '', description: '', venue: '', address: '', city: '', starts: '', ends: '', capacity: '20', price: '0' });

  useEffect(() => {
    const b = data?.batch;
    if (!b) return;
    setF({
      title: b.title,
      description: b.description,
      venue: b.venue,
      address: b.address,
      city: b.city,
      starts: toLocalInput(b.starts_at),
      ends: toLocalInput(b.ends_at),
      capacity: String(b.capacity),
      price: String(b.price),
    });
  }, [data]);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Loading />;
  const batch = data.batch;

  async function save() {
    const starts = parseLocal(f.starts);
    const ends = parseLocal(f.ends);
    if (!f.title.trim()) return notify('Enter a title');
    if (!starts || !ends) return notify('Check the dates', 'Use the format YYYY-MM-DD HH:MM, e.g. 2027-01-15 10:00');
    if (ends <= starts) return notify('The end must be after the start');
    const capacity = parseInt(f.capacity, 10);
    const price = Number(f.price);
    if (!(capacity > 0) || isNaN(price) || price < 0) return notify('Check seats and price');
    const row = {
      title: f.title.trim(),
      description: f.description.trim(),
      venue: f.venue.trim(),
      address: f.address.trim(),
      city: f.city.trim(),
      starts_at: starts,
      ends_at: ends,
      capacity,
      price,
    };
    if (isNew) {
      const { data: b, error: e } = await supabase.from('offline_batches').insert({ ...row, doctor_id: uid! }).select('id').single();
      if (e) return notify('Could not save', e.message);
      router.replace(`/studio/batch/${b.id}`);
    } else {
      const { error: e } = await supabase.from('offline_batches').update(row).eq('id', id);
      if (e) return notify('Could not save', e.message);
      notify('Saved');
      reload();
    }
  }

  async function setStatus(status: Batch['status']) {
    const { error: e } = await supabase.from('offline_batches').update({ status }).eq('id', id);
    if (e) return notify('Could not update', e.message);
    reload();
  }

  async function remove() {
    if (!(await confirm('Delete this draft?', f.title))) return;
    const { error: e } = await supabase.from('offline_batches').delete().eq('id', id);
    if (e) return notify('Could not delete', e.message);
    router.back();
  }

  async function mark(reg: Reg, status: string) {
    const { error: e } = await supabase.from('batch_registrations').update({ status }).eq('id', reg.id);
    if (e) return notify('Could not update', e.message);
    reload();
  }

  const active = data.regs.filter((r) => r.status !== 'cancelled');

  return (
    <Screen>
      <Stack.Screen options={{ title: isNew ? 'New offline class' : f.title || 'Offline class' }} />
      {batch ? (
        <Card>
          <Row>
            <Badge label={statusLabel[batch.status]} tone={statusTone(batch.status)} />
            <Small>
              {active.length} / {batch.capacity} seats taken
            </Small>
          </Row>
          {batch.review_note ? <Small style={{ color: colors.danger }}>Reviewer note: {batch.review_note}</Small> : null}
          <Row>
            {(batch.status === 'draft' || batch.status === 'rejected') && (
              <Button title="Submit for review" onPress={() => setStatus('pending_review')} disabled={doctor?.verification_status !== 'approved'} />
            )}
            {batch.status === 'pending_review' && <Button title="Withdraw to draft" variant="secondary" onPress={() => setStatus('draft')} />}
            {batch.status === 'published' && <Button title="Close (archive)" variant="danger" onPress={() => setStatus('archived')} />}
            {batch.status === 'draft' && <Button title="Delete draft" variant="danger" onPress={remove} />}
          </Row>
        </Card>
      ) : null}

      <Card>
        <Field label="Title" value={f.title} onChangeText={(t) => setF({ ...f, title: t })} placeholder="e.g. Hands-on diabetic foot care workshop" />
        <Field label="Description" value={f.description} onChangeText={(t) => setF({ ...f, description: t })} multiline />
        <Field label="Venue" value={f.venue} onChangeText={(t) => setF({ ...f, venue: t })} placeholder="Clinic / hall name" />
        <Field label="Address" value={f.address} onChangeText={(t) => setF({ ...f, address: t })} />
        <Field label="City" value={f.city} onChangeText={(t) => setF({ ...f, city: t })} />
        <Field label="Starts (YYYY-MM-DD HH:MM)" value={f.starts} onChangeText={(t) => setF({ ...f, starts: t })} placeholder="2027-01-15 10:00" />
        <Field label="Ends (YYYY-MM-DD HH:MM)" value={f.ends} onChangeText={(t) => setF({ ...f, ends: t })} placeholder="2027-01-15 13:00" />
        <Row>
          <Field label="Seats" value={f.capacity} onChangeText={(t) => setF({ ...f, capacity: t })} keyboardType="number-pad" style={{ width: 110 }} />
          <Field label="Price (INR)" value={f.price} onChangeText={(t) => setF({ ...f, price: t })} keyboardType="decimal-pad" style={{ width: 140 }} />
        </Row>
        <Button title={isNew ? 'Create class' : 'Save changes'} onPress={save} />
      </Card>

      {!isNew ? (
        <>
          <H2>Registrations ({active.length})</H2>
          {!data.regs.length ? <Small>No registrations yet.</Small> : null}
          {data.regs.map((r) => (
            <Card key={r.id}>
              <Row style={{ justifyContent: 'space-between' }}>
                <P style={{ fontWeight: '700' }}>{r.name || 'Client'}</P>
                <Badge label={r.status} tone={statusTone(r.status)} />
              </Row>
              {r.status !== 'cancelled' ? (
                <Row>
                  <Button title="Attended" small variant="secondary" onPress={() => mark(r, 'attended')} />
                  <Button title="No-show" small variant="ghost" onPress={() => mark(r, 'no_show')} />
                </Row>
              ) : null}
            </Card>
          ))}
        </>
      ) : null}
    </Screen>
  );
}
