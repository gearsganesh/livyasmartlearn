import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Badge, Button, Card, Empty, ErrorBox, H2, Loading, P, Row, Screen, Small, statusTone, useLoad } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { dateTime } from '../../lib/format';
import { must, supabase } from '../../lib/supabase';
import { canJoin, fetchNames } from '../../lib/people';
import type { Batch, Consultation } from '../../lib/types';

type Reg = { id: string; status: string; offline_batches: Batch | null };
type Cons = Consultation & { doctorName: string };

export default function Sessions() {
  const { session } = useAuth();
  const uid = session?.user.id;

  const { data, error, loading, reload } = useLoad(async () => {
    const [cons, regs] = await Promise.all([
      supabase.from('consultations').select('*').eq('client_id', uid!).order('starts_at', { ascending: false }),
      supabase.from('batch_registrations').select('id, status, offline_batches(*)').eq('user_id', uid!).order('created_at', { ascending: false }),
    ]);
    const list = must(cons) as Consultation[];
    const names = await fetchNames(list.map((c) => c.doctor_id));
    return { cons: list.map((c) => ({ ...c, doctorName: names.get(c.doctor_id) ?? '' })) as Cons[], regs: must(regs) as unknown as Reg[] };
  }, [uid]);

  const now = Date.now();
  const upcomingCons = data?.cons.filter((c) => new Date(c.ends_at).getTime() > now && c.status === 'confirmed') ?? [];
  const pastCons = data?.cons.filter((c) => !upcomingCons.includes(c)) ?? [];

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}
      {data ? (
        <>
          <H2>1:1 assessments</H2>
          {!data.cons.length ? (
            <Empty title="No assessments booked" text="Book a one-to-one video assessment from a doctor's profile." />
          ) : null}
          {[...upcomingCons, ...pastCons].map((c) => (
            <Card key={c.id} onPress={() => router.push(`/consultation/${c.id}`)}>
              <Row style={{ justifyContent: 'space-between' }}>
                <P style={{ fontWeight: '700' }}>Dr. {c.doctorName}</P>
                <Badge label={c.status} tone={statusTone(c.status)} />
              </Row>
              <Small>{dateTime(c.starts_at)}</Small>
              {canJoin(c) && c.meeting_url ? (
                <Button title="Join video call" small onPress={() => WebBrowser.openBrowserAsync(c.meeting_url!)} style={{ alignSelf: 'flex-start' }} />
              ) : null}
            </Card>
          ))}

          <H2 style={{ marginTop: 8 }}>Offline classes</H2>
          {!data.regs.length ? <Empty title="No classes yet" text="Register for in-person classes from the Explore tab." /> : null}
          {data.regs.map((r) =>
            r.offline_batches ? (
              <Card key={r.id} onPress={() => router.push(`/batch/${r.offline_batches!.id}`)}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <P style={{ fontWeight: '700' }}>{r.offline_batches.title}</P>
                  <Badge label={r.status} tone={statusTone(r.status)} />
                </Row>
                <Small>
                  {dateTime(r.offline_batches.starts_at)} · {r.offline_batches.venue}, {r.offline_batches.city}
                </Small>
              </Card>
            ) : null,
          )}
        </>
      ) : null}
    </Screen>
  );
}
