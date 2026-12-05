import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { colors } from '../../components/theme';
import { Badge, Button, Card, Chip, Divider, ErrorBox, Field, H1, H2, Loading, notify, P, Row, Screen, Small, Thumb, useLoad } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { money } from '../../lib/format';
import { fetchNames } from '../../lib/people';
import { buy } from '../../lib/purchase';
import { must, supabase } from '../../lib/supabase';
import type { Course, DoctorProfile, Lesson, Review, Section } from '../../lib/types';

export default function CourseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, profile } = useAuth();
  const uid = session?.user.id;
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const { data, error, loading, reload } = useLoad(async () => {
    const course = must(await supabase.from('courses').select('*').eq('id', id).single()) as Course;
    const [sections, lessons, doctor, reviews, enrolled] = await Promise.all([
      supabase.from('course_sections').select('*').eq('course_id', id).order('position'),
      supabase.from('lessons').select('*').eq('course_id', id).order('position'),
      supabase.from('doctor_profiles').select('*').eq('id', course.doctor_id).maybeSingle(),
      supabase.from('reviews').select('*').eq('course_id', id).order('created_at', { ascending: false }).limit(20),
      supabase.from('enrollments').select('id').eq('course_id', id).eq('user_id', uid!).maybeSingle(),
    ]);
    const revs = must(reviews) as Review[];
    const names = await fetchNames([course.doctor_id, ...revs.map((r) => r.user_id)]);
    return {
      course,
      sections: must(sections) as Section[],
      lessons: must(lessons) as Lesson[],
      doctor: must(doctor) as DoctorProfile | null,
      reviews: revs,
      names,
      enrolled: !!must(enrolled),
    };
  }, [id, uid]);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Loading />;

  const { course, sections, lessons, doctor, reviews, names, enrolled } = data;
  const isOwner = course.doctor_id === uid;
  const isStaff = profile?.role === 'staff' || profile?.role === 'admin';
  const canOpen = enrolled || isOwner || isStaff;
  const myReview = reviews.find((r) => r.user_id === uid);
  const avg = reviews.length ? (reviews.reduce((a, r) => a + r.rating, 0) / reviews.length).toFixed(1) : null;

  async function purchase() {
    const order = await buy('course', course.id, course.title, course.price, course.currency);
    if (order?.status === 'paid') {
      await reload();
      router.push(`/learn/${course.id}`);
    }
  }

  async function submitReview() {
    const { error: e } = await supabase.from('reviews').upsert({ course_id: course.id, user_id: uid!, rating, comment: comment.trim() }, { onConflict: 'course_id,user_id' });
    if (e) return notify('Could not save review', e.message);
    setComment('');
    reload();
  }

  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <Stack.Screen options={{ title: course.title }} />
      <Thumb uri={course.thumbnail_url} title={course.title} height={200} />
      <H1>{course.title}</H1>
      {course.subtitle ? <P muted>{course.subtitle}</P> : null}
      <Row>
        {course.status !== 'published' ? <Badge label={course.status} tone="warn" /> : null}
        <Badge label={course.level} />
        <Badge label={course.language} />
        <Small>
          {lessons.length} lessons{avg ? ` · ★ ${avg} (${reviews.length})` : ''}
        </Small>
      </Row>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <P style={{ fontSize: 24, fontWeight: '800' }}>{money(course.price, course.currency)}</P>
          {enrolled ? <Badge label="Enrolled" tone="good" /> : null}
        </Row>
        {canOpen ? (
          <Button title={enrolled ? 'Continue learning' : 'Open course'} onPress={() => router.push(`/learn/${course.id}`)} />
        ) : course.status === 'published' ? (
          <Button title={course.price > 0 ? 'Buy now' : 'Enrol for free'} onPress={purchase} />
        ) : (
          <Small>This course is not available yet.</Small>
        )}
        {!canOpen && lessons.some((l) => l.is_preview) ? (
          <Button title="Watch free preview" variant="secondary" onPress={() => router.push(`/learn/${course.id}`)} />
        ) : null}
      </Card>

      <Card onPress={() => router.push(`/doctor/${course.doctor_id}`)}>
        <Small>Your instructor</Small>
        <P style={{ fontWeight: '700' }}>Dr. {names.get(course.doctor_id)}</P>
        {doctor ? (
          <Small>
            {doctor.specialization} {doctor.qualifications ? `· ${doctor.qualifications}` : ''} · {doctor.years_experience} yrs
          </Small>
        ) : null}
        <Small style={{ color: colors.primary, fontWeight: '700' }}>View profile & book 1:1 →</Small>
      </Card>

      {course.description ? (
        <>
          <H2>About this course</H2>
          <P>{course.description}</P>
        </>
      ) : null}

      <H2>Course content</H2>
      {sections.map((s) => (
        <Card key={s.id}>
          <P style={{ fontWeight: '700' }}>{s.title}</P>
          {lessons
            .filter((l) => l.section_id === s.id)
            .map((l) => (
              <Row key={l.id} style={{ justifyContent: 'space-between' }}>
                <Small style={{ flexShrink: 1 }}>
                  {l.type === 'video' ? '▶' : l.type === 'pdf' ? '📄' : '📝'}  {l.title}
                </Small>
                {l.is_preview ? <Badge label="Preview" tone="info" /> : canOpen ? null : <Small>🔒</Small>}
              </Row>
            ))}
        </Card>
      ))}
      {!sections.length ? <Small>The doctor is still adding lessons.</Small> : null}

      <Divider />
      <H2>Reviews</H2>
      {enrolled ? (
        <Card>
          <Small>{myReview ? 'Update your review' : 'Rate this course'}</Small>
          <Row>
            {[1, 2, 3, 4, 5].map((n) => (
              <Chip key={n} label={'★'.repeat(n)} active={rating === n} onPress={() => setRating(n)} />
            ))}
          </Row>
          <Field label="Comment" value={comment} onChangeText={setComment} multiline placeholder={myReview?.comment} />
          <Button title="Submit review" small onPress={submitReview} style={{ alignSelf: 'flex-start' }} />
        </Card>
      ) : null}
      {reviews.map((r) => (
        <View key={r.id} style={{ gap: 2 }}>
          <Small>
            {'★'.repeat(r.rating)} · {names.get(r.user_id) || 'Learner'}
          </Small>
          {r.comment ? <P>{r.comment}</P> : null}
        </View>
      ))}
      {!reviews.length ? <Small>No reviews yet.</Small> : null}
    </Screen>
  );
}
