import { router } from 'expo-router';
import { Badge, Button, Card, Empty, ErrorBox, Loading, notify, P, Row, Screen, Small, statusTone, useLoad } from '../../components/ui';
import { VerificationBanner } from '../../components/VerificationBanner';
import { colors } from '../../components/theme';
import { useAuth } from '../../lib/auth';
import { money, statusLabel } from '../../lib/format';
import { must, supabase } from '../../lib/supabase';
import type { Course } from '../../lib/types';

export default function DoctorCourses() {
  const { session } = useAuth();
  const uid = session?.user.id;

  const { data, error, loading, reload } = useLoad(
    async () => must(await supabase.from('courses').select('*').eq('doctor_id', uid!).order('updated_at', { ascending: false })) as Course[],
    [uid],
  );

  async function create() {
    const { data: c, error: e } = await supabase.from('courses').insert({ doctor_id: uid!, title: 'Untitled course' }).select('id').single();
    if (e) return notify('Could not create course', e.message);
    router.push(`/studio/course/${c.id}`);
  }

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <VerificationBanner />
      <Button title="+ New course" onPress={create} />
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}
      {data && !data.length ? <Empty title="No courses yet" text="Create your first course: add sections, upload videos, then submit it for review." /> : null}
      {data?.map((c) => (
        <Card key={c.id} onPress={() => router.push(`/studio/course/${c.id}`)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <P style={{ fontWeight: '700', flexShrink: 1 }}>{c.title}</P>
            <Badge label={statusLabel[c.status]} tone={statusTone(c.status)} />
          </Row>
          <Small>{money(c.price, c.currency)}</Small>
          {c.status === 'rejected' && c.review_note ? <Small style={{ color: colors.danger }}>Reviewer: {c.review_note}</Small> : null}
        </Card>
      ))}
    </Screen>
  );
}
