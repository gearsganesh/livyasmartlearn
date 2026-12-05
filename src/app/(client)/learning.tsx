import { router } from 'expo-router';
import { View } from 'react-native';
import { colors } from '../../components/theme';
import { Button, Card, Empty, ErrorBox, Loading, P, Row, Screen, Small, Thumb, useLoad } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { must, supabase } from '../../lib/supabase';
import type { CourseCard } from '../../lib/types';

export default function MyLearning() {
  const { session } = useAuth();
  const uid = session?.user.id;

  const { data, error, loading, reload } = useLoad(async () => {
    const enr = must(await supabase.from('enrollments').select('course_id, enrolled_at').eq('user_id', uid!).order('enrolled_at', { ascending: false }));
    const ids = (enr ?? []).map((e) => e.course_id as string);
    if (!ids.length) return [];
    const [cards, lessons, done] = await Promise.all([
      supabase.from('course_cards').select('*').in('id', ids),
      supabase.from('lessons').select('id, course_id').in('course_id', ids),
      supabase.from('lesson_progress').select('lesson_id, course_id').eq('user_id', uid!).not('completed_at', 'is', null),
    ]);
    const total = new Map<string, number>();
    (must(lessons) ?? []).forEach((l) => total.set(l.course_id, (total.get(l.course_id) ?? 0) + 1));
    const completed = new Map<string, number>();
    (must(done) ?? []).forEach((l) => completed.set(l.course_id, (completed.get(l.course_id) ?? 0) + 1));
    const byId = new Map((must(cards) as CourseCard[]).map((c) => [c.id, c]));
    return ids
      .map((id) => byId.get(id))
      .filter((c): c is CourseCard => !!c)
      .map((c) => ({ course: c, pct: total.get(c.id) ? Math.round(((completed.get(c.id) ?? 0) / total.get(c.id)!) * 100) : 0 }));
  }, [uid]);

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}
      {data && !data.length ? (
        <Empty title="No courses yet" text="Courses you buy will appear here." action={<Button title="Explore courses" onPress={() => router.navigate('/(client)')} />} />
      ) : null}
      <Row gap={12} style={{ alignItems: 'stretch' }}>
        {data?.map(({ course, pct }) => (
          <Card key={course.id} onPress={() => router.push(`/learn/${course.id}`)} style={{ flexGrow: 1, flexBasis: 260, maxWidth: 460 }}>
            <Thumb uri={course.thumbnail_url} title={course.title} height={110} />
            <P style={{ fontWeight: '700' }} numberOfLines={2}>
              {course.title}
            </P>
            <Small>Dr. {course.doctor_name}</Small>
            <View style={{ height: 6, backgroundColor: colors.border, borderRadius: 3, overflow: 'hidden' }}>
              <View style={{ width: `${pct}%`, height: 6, backgroundColor: colors.primary }} />
            </View>
            <Small>{pct === 100 ? 'Completed' : `${pct}% complete`}</Small>
          </Card>
        ))}
      </Row>
    </Screen>
  );
}
