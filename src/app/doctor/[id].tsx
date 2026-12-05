import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CourseTile } from '../../components/CourseTile';
import { Badge, Card, Chip, Empty, ErrorBox, H1, H2, Loading, P, Row, Screen, Small, useLoad } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { date, dateTime, money, time } from '../../lib/format';
import { buy } from '../../lib/purchase';
import { must, supabase } from '../../lib/supabase';
import type { Batch, CourseCard, DoctorProfile, Profile, Slot } from '../../lib/types';

export default function DoctorPublic() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();

  const { data, error, reload } = useLoad(async () => {
    const [p, d, courses, batches, slots] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', id).single(),
      supabase.from('doctor_profiles').select('*').eq('id', id).maybeSingle(),
      supabase.from('course_cards').select('*').eq('doctor_id', id).eq('status', 'published'),
      supabase.from('offline_batches').select('*').eq('doctor_id', id).eq('status', 'published').gt('starts_at', new Date().toISOString()).order('starts_at'),
      supabase
        .from('availability_slots')
        .select('*')
        .eq('doctor_id', id)
        .eq('is_booked', false)
        .gt('starts_at', new Date().toISOString())
        .order('starts_at')
        .limit(60),
    ]);
    return {
      profile: must(p) as Profile,
      doctor: must(d) as DoctorProfile | null,
      courses: must(courses) as CourseCard[],
      batches: must(batches) as Batch[],
      slots: must(slots) as Slot[],
    };
  }, [id]);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Loading />;
  const { profile, doctor, courses, batches, slots } = data;
  const isSelf = session?.user.id === id;

  // Group free slots by day.
  const days = new Map<string, Slot[]>();
  slots.forEach((s) => {
    const k = date(s.starts_at);
    days.set(k, [...(days.get(k) ?? []), s]);
  });

  async function book(slot: Slot) {
    const order = await buy('consultation', slot.id, `1:1 assessment with Dr. ${profile.full_name}\n${dateTime(slot.starts_at)}`, doctor?.consultation_fee ?? 0);
    if (order?.status === 'paid') router.navigate('/(client)/sessions');
    else reload();
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: `Dr. ${profile.full_name}` }} />
      <H1>Dr. {profile.full_name}</H1>
      {doctor ? (
        <>
          <Row>
            <Badge label={doctor.specialization || 'Doctor'} tone="info" />
            {doctor.verification_status === 'approved' ? <Badge label="Verified" tone="good" /> : null}
            <Small>{doctor.years_experience} yrs experience</Small>
          </Row>
          {doctor.qualifications ? <P muted>{doctor.qualifications}</P> : null}
          {doctor.bio ? <P>{doctor.bio}</P> : null}
        </>
      ) : null}

      <H2>Book a 1:1 video assessment</H2>
      <Card>
        <P style={{ fontWeight: '700' }}>{money(doctor?.consultation_fee ?? 0)} per session</P>
        {isSelf ? <Small>This is your public profile. Clients pick a time from the slots below.</Small> : <Small>Pick a time. You join the video call from the Sessions tab.</Small>}
        {!slots.length ? <Small>No open slots right now. Please check back later.</Small> : null}
        {[...days.entries()].map(([day, list]) => (
          <Row key={day}>
            <Small style={{ width: 100, fontWeight: '700' }}>{day}</Small>
            {list.map((s) => (
              <Chip key={s.id} label={time(s.starts_at)} onPress={isSelf ? undefined : () => book(s)} />
            ))}
          </Row>
        ))}
      </Card>

      {courses.length ? (
        <>
          <H2>Courses</H2>
          <Row gap={12} style={{ alignItems: 'stretch' }}>
            {courses.map((c) => (
              <CourseTile key={c.id} course={c} />
            ))}
          </Row>
        </>
      ) : null}

      {batches.length ? (
        <>
          <H2>Offline classes</H2>
          {batches.map((b) => (
            <Card key={b.id} onPress={() => router.push(`/batch/${b.id}`)}>
              <P style={{ fontWeight: '700' }}>{b.title}</P>
              <Small>
                {dateTime(b.starts_at)} · {b.city} · {money(b.price, b.currency)}
              </Small>
            </Card>
          ))}
        </>
      ) : null}
      {!courses.length && !batches.length && !slots.length ? <Empty title="Nothing published yet" /> : null}
    </Screen>
  );
}
