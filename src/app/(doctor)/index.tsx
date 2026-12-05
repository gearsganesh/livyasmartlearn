import { router } from 'expo-router';
import { Card, ErrorBox, H2, Loading, P, Row, Screen, Small, Stat, useLoad } from '../../components/ui';
import { VerificationBanner } from '../../components/VerificationBanner';
import { useAuth } from '../../lib/auth';
import { amount, dateTime } from '../../lib/format';
import { fetchNames } from '../../lib/people';
import { must, supabase } from '../../lib/supabase';
import type { Consultation } from '../../lib/types';

type Earnings = { gross: number; doctor_share: number; paid_out: number; balance: number; orders: number };

export default function DoctorDashboard() {
  const { session, profile, doctor, refresh } = useAuth();
  const uid = session?.user.id;

  const { data, error, loading, reload } = useLoad(async () => {
    refresh();
    const [earn, cons, courses, students] = await Promise.all([
      supabase.rpc('doctor_earnings'),
      supabase.from('consultations').select('*').eq('doctor_id', uid!).eq('status', 'confirmed').gt('ends_at', new Date().toISOString()).order('starts_at').limit(10),
      supabase.from('courses').select('id, status').eq('doctor_id', uid!),
      supabase.from('enrollments').select('id, courses!inner(doctor_id)', { count: 'exact', head: true }).eq('courses.doctor_id', uid!),
    ]);
    const list = must(cons) as Consultation[];
    const names = await fetchNames(list.map((c) => c.client_id));
    const e = (must(earn) as Earnings[])[0];
    const cs = must(courses) as { id: string; status: string }[];
    return {
      earnings: e,
      upcoming: list.map((c) => ({ ...c, clientName: names.get(c.client_id) ?? '' })),
      published: cs.filter((c) => c.status === 'published').length,
      totalCourses: cs.length,
      students: students.count ?? 0,
    };
  }, [uid]);

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <P style={{ fontSize: 22, fontWeight: '800' }}>Hello, Dr. {profile?.full_name?.split(' ')[0]}</P>
      <VerificationBanner />
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}
      {data ? (
        <>
          <Row gap={10} style={{ alignItems: 'stretch' }}>
            <Stat label="Your earnings" value={amount(data.earnings?.doctor_share)} />
            <Stat label="Balance due to you" value={amount(data.earnings?.balance)} />
            <Stat label="Students enrolled" value={data.students} />
            <Stat label="Published courses" value={`${data.published} / ${data.totalCourses}`} />
          </Row>
          <Small>
            Revenue share: {doctor?.revenue_share_pct ?? 70}% of each sale · gross sales {amount(data.earnings?.gross)} · paid out {amount(data.earnings?.paid_out)}
          </Small>

          <H2>Upcoming 1:1 assessments</H2>
          {!data.upcoming.length ? <Small>No upcoming bookings. Add availability slots in the Schedule tab.</Small> : null}
          {data.upcoming.map((c) => (
            <Card key={c.id} onPress={() => router.push(`/consultation/${c.id}`)}>
              <P style={{ fontWeight: '700' }}>{c.clientName}</P>
              <Small>{dateTime(c.starts_at)}</Small>
            </Card>
          ))}
        </>
      ) : null}
    </Screen>
  );
}
