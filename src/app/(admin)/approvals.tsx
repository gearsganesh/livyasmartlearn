import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Card, Chip, Empty, ErrorBox, Field, Loading, notify, P, Row, Screen, Small, useLoad } from '../../components/ui';
import { dateTime, money } from '../../lib/format';
import { fetchNames } from '../../lib/people';
import { must, supabase } from '../../lib/supabase';
import type { Batch, Course, DoctorProfile } from '../../lib/types';

type Tab = 'doctors' | 'courses' | 'batches';

export default function Approvals() {
  const [tab, setTab] = useState<Tab>('doctors');

  const { data, error, loading, reload } = useLoad(async () => {
    const [docs, courses, batches] = await Promise.all([
      supabase.from('doctor_profiles').select('*').eq('verification_status', 'pending').order('created_at'),
      supabase.from('courses').select('*').eq('status', 'pending_review').order('updated_at'),
      supabase.from('offline_batches').select('*').eq('status', 'pending_review').order('created_at'),
    ]);
    const d = must(docs) as DoctorProfile[];
    const c = must(courses) as Course[];
    const b = must(batches) as Batch[];
    const names = await fetchNames([...d.map((x) => x.id), ...c.map((x) => x.doctor_id), ...b.map((x) => x.doctor_id)]);
    return { doctors: d, courses: c, batches: b, names };
  });

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Row>
        <Chip label={`Providers (${data?.doctors.length ?? 0})`} active={tab === 'doctors'} onPress={() => setTab('doctors')} />
        <Chip label={`Courses (${data?.courses.length ?? 0})`} active={tab === 'courses'} onPress={() => setTab('courses')} />
        <Chip label={`Offline classes (${data?.batches.length ?? 0})`} active={tab === 'batches'} onPress={() => setTab('batches')} />
      </Row>
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}

      {data && tab === 'doctors' ? (
        <>
          {!data.doctors.length ? <Empty title="No doctors waiting" /> : null}
          {data.doctors.map((d) => (
            <Card key={d.id} onPress={() => router.push(`/admin/doctor/${d.id}`)}>
              <P style={{ fontWeight: '700' }}>Dr. {data.names.get(d.id)}</P>
              <Small>
                {d.specialization || '—'} · {d.qualifications || '—'} · Reg. no. {d.registration_no || 'not given'}
              </Small>
              <Small>Tap to review</Small>
            </Card>
          ))}
        </>
      ) : null}

      {data && tab === 'courses' ? (
        <>
          {!data.courses.length ? <Empty title="No courses waiting" /> : null}
          {data.courses.map((c) => (
            <ReviewCard
              key={c.id}
              table="courses"
              id={c.id}
              title={c.title}
              meta={`Dr. ${data.names.get(c.doctor_id)} · ${money(c.price, c.currency)}`}
              onOpen={() => router.push(`/course/${c.id}`)}
              onDone={reload}
            />
          ))}
        </>
      ) : null}

      {data && tab === 'batches' ? (
        <>
          {!data.batches.length ? <Empty title="No offline classes waiting" /> : null}
          {data.batches.map((b) => (
            <ReviewCard
              key={b.id}
              table="offline_batches"
              id={b.id}
              title={b.title}
              meta={`Dr. ${data.names.get(b.doctor_id)} · ${dateTime(b.starts_at)} · ${b.venue}, ${b.city} · ${b.capacity} seats · ${money(b.price, b.currency)}`}
              onOpen={() => router.push(`/batch/${b.id}`)}
              onDone={reload}
            />
          ))}
        </>
      ) : null}
    </Screen>
  );
}

function ReviewCard({ table, id, title, meta, onOpen, onDone }: { table: 'courses' | 'offline_batches'; id: string; title: string; meta: string; onOpen: () => void; onDone: () => void }) {
  const [note, setNote] = useState('');
  async function decide(status: 'published' | 'rejected') {
    if (status === 'rejected' && !note.trim()) return notify('Add a note', 'Tell the doctor what to change.');
    const { error } = await supabase.from(table).update({ status, review_note: status === 'rejected' ? note.trim() : null }).eq('id', id);
    if (error) return notify('Could not update', error.message);
    onDone();
  }
  return (
    <Card>
      <P style={{ fontWeight: '700' }}>{title}</P>
      <Small>{meta}</Small>
      <Button title="Open & check content" small variant="ghost" onPress={onOpen} style={{ alignSelf: 'flex-start' }} />
      <Field label="Note to doctor (required to reject)" value={note} onChangeText={setNote} />
      <Row>
        <Button title="Approve & publish" small onPress={() => decide('published')} />
        <Button title="Request changes" small variant="danger" onPress={() => decide('rejected')} />
      </Row>
    </Card>
  );
}
