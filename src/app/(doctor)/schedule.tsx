import { router } from 'expo-router';
import { useState } from 'react';
import { Badge, Button, Card, Chip, ErrorBox, Field, H2, Loading, notify, P, Row, Screen, Small, statusTone, useLoad } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { date, dateTime, parseLocal, statusLabel, time } from '../../lib/format';
import { must, supabase } from '../../lib/supabase';
import type { Batch, Slot } from '../../lib/types';

function todayStr() {
  const d = new Date(Date.now() + 86_400_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function DoctorSchedule() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [day, setDay] = useState(todayStr());
  const [from, setFrom] = useState('10:00');
  const [to, setTo] = useState('13:00');
  const [minutes, setMinutes] = useState(30);

  const { data, error, loading, reload } = useLoad(async () => {
    const [batches, slots] = await Promise.all([
      supabase.from('offline_batches').select('*').eq('doctor_id', uid!).order('starts_at', { ascending: false }),
      supabase.from('availability_slots').select('*').eq('doctor_id', uid!).gt('starts_at', new Date().toISOString()).order('starts_at'),
    ]);
    return { batches: must(batches) as Batch[], slots: must(slots) as Slot[] };
  }, [uid]);

  async function addSlots() {
    const start = parseLocal(`${day} ${from}`);
    const end = parseLocal(`${day} ${to}`);
    if (!start || !end || end <= start) return notify('Check the date and times', 'Use YYYY-MM-DD for the date and HH:MM (24h) for times.');
    if (new Date(start).getTime() < Date.now()) return notify('Pick a future time');
    const rows = [];
    for (let t = new Date(start).getTime(); t + minutes * 60_000 <= new Date(end).getTime(); t += minutes * 60_000) {
      rows.push({ doctor_id: uid!, starts_at: new Date(t).toISOString(), ends_at: new Date(t + minutes * 60_000).toISOString() });
    }
    if (!rows.length) return notify('The time range is shorter than one slot');
    const { error: e } = await supabase.from('availability_slots').upsert(rows, { onConflict: 'doctor_id,starts_at', ignoreDuplicates: true });
    if (e) return notify('Could not add slots', e.message);
    reload();
  }

  async function removeSlot(s: Slot) {
    const { error: e } = await supabase.from('availability_slots').delete().eq('id', s.id);
    if (e) return notify('Could not remove', e.message);
    reload();
  }

  const days = new Map<string, Slot[]>();
  data?.slots.forEach((s) => days.set(date(s.starts_at), [...(days.get(date(s.starts_at)) ?? []), s]));

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}

      <H2>1:1 availability</H2>
      <Card>
        <Small>Add bookable slots for one-to-one video assessments. Clients pay your consultation fee when booking.</Small>
        <Field label="Date (YYYY-MM-DD)" value={day} onChangeText={setDay} />
        <Row>
          <Field label="From (HH:MM)" value={from} onChangeText={setFrom} style={{ width: 110 }} />
          <Field label="To (HH:MM)" value={to} onChangeText={setTo} style={{ width: 110 }} />
        </Row>
        <Row>
          <Small>Slot length</Small>
          {[15, 30, 45, 60].map((m) => (
            <Chip key={m} label={`${m} min`} active={minutes === m} onPress={() => setMinutes(m)} />
          ))}
        </Row>
        <Button title="Add slots" onPress={addSlots} style={{ marginTop: 8 }} />
      </Card>
      {[...days.entries()].map(([d, list]) => (
        <Card key={d}>
          <P style={{ fontWeight: '700' }}>{d}</P>
          <Row>
            {list.map((s) =>
              s.is_booked ? (
                <Badge key={s.id} label={`${time(s.starts_at)} booked`} tone="good" />
              ) : (
                <Chip key={s.id} label={`${time(s.starts_at)} ✕`} onPress={() => removeSlot(s)} />
              ),
            )}
          </Row>
        </Card>
      ))}
      {data && !data.slots.length ? <Small>No upcoming slots.</Small> : null}

      <H2 style={{ marginTop: 12 }}>Offline classes</H2>
      <Button title="+ New offline class" variant="secondary" onPress={() => router.push('/studio/batch/new')} />
      {data?.batches.map((b) => (
        <Card key={b.id} onPress={() => router.push(`/studio/batch/${b.id}`)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <P style={{ fontWeight: '700', flexShrink: 1 }}>{b.title}</P>
            <Badge label={statusLabel[b.status]} tone={statusTone(b.status)} />
          </Row>
          <Small>
            {dateTime(b.starts_at)} · {b.city}
          </Small>
        </Card>
      ))}
    </Screen>
  );
}
