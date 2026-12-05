import { router } from 'expo-router';
import { Button, ErrorBox, H2, Loading, P, Row, Screen, Small, Stat, useLoad } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { amount } from '../../lib/format';
import { must, supabase } from '../../lib/supabase';

type Stats = {
  clients: number;
  doctors: number;
  pending_doctors: number;
  courses: number;
  pending_courses: number;
  pending_batches: number;
  enrollments: number;
  revenue: number;
  platform_fee: number;
  upcoming_consultations: number;
};

export default function AdminOverview() {
  const { profile, signOut } = useAuth();
  const { data, error, loading, reload } = useLoad(async () => must(await supabase.rpc('admin_stats')) as Stats);
  const pending = data ? data.pending_doctors + data.pending_courses + data.pending_batches : 0;

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <P style={{ fontSize: 22, fontWeight: '800' }}>LivyaSmart console</P>
      <Small>
        Signed in as {profile?.full_name} ({profile?.role})
      </Small>
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}
      {data ? (
        <>
          {pending ? <Button title={`Review ${pending} pending item${pending > 1 ? 's' : ''}`} onPress={() => router.navigate('/(admin)/approvals')} /> : null}
          <H2>Business</H2>
          <Row gap={10} style={{ alignItems: 'stretch' }}>
            <Stat label="Gross revenue" value={amount(data.revenue)} />
            <Stat label="Platform earnings" value={amount(data.platform_fee)} />
            <Stat label="Enrolments" value={data.enrollments} />
            <Stat label="Upcoming 1:1s" value={data.upcoming_consultations} />
          </Row>
          <H2>Community</H2>
          <Row gap={10} style={{ alignItems: 'stretch' }}>
            <Stat label="Clients" value={data.clients} />
            <Stat label="Verified doctors" value={data.doctors} />
            <Stat label="Published courses" value={data.courses} />
          </Row>
          <H2>Waiting for review</H2>
          <Row gap={10} style={{ alignItems: 'stretch' }}>
            <Stat label="Doctors" value={data.pending_doctors} />
            <Stat label="Courses" value={data.pending_courses} />
            <Stat label="Offline classes" value={data.pending_batches} />
          </Row>
        </>
      ) : null}
      <Button title="Browse the client app" variant="secondary" onPress={() => router.navigate('/(client)')} />
      <Button title="Sign out" variant="ghost" onPress={signOut} />
    </Screen>
  );
}
