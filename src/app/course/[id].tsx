import { router, Stack, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { RatingLine, Stars } from '../../components/CourseTile';
import { colors } from '../../components/theme';
import { Badge, Button, Card, Divider, ErrorBox, Field, H2, Loading, notify, P, Row, Screen, Small, Thumb, useLoad } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { date, hours, money } from '../../lib/format';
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
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const { width } = useWindowDimensions();
  const wide = width >= 900;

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
      learners: Number(must(await supabase.rpc('course_learner_count', { p_course: id })) ?? 0),
    };
  }, [id, uid]);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Loading />;

  const { course, sections, lessons, doctor, reviews, names, enrolled, learners } = data;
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

  const total = lessons.reduce((a, l) => a + (l.duration_sec || 0), 0);
  const counts = [5, 4, 3, 2, 1].map((n) => ({ n, c: reviews.filter((r) => r.rating === n).length }));
  const providerName = names.get(course.doctor_id) || 'Provider';

  const buyBox = (
    <Card style={wide ? { width: 340, padding: 0, overflow: 'hidden' } : undefined}>
      {wide ? <Thumb uri={course.thumbnail_url} title={course.title} height={190} /> : null}
      <View style={{ padding: wide ? 16 : 0, gap: 10 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 28, fontWeight: '900', color: colors.text }}>{money(course.price, course.currency)}</Text>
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
          <Button title="Watch free preview" variant="ghost" onPress={() => router.push(`/learn/${course.id}`)} />
        ) : null}
        <Text style={{ fontWeight: '800', color: colors.text, marginTop: 4 }}>This course includes</Text>
        {[
          ['play-circle-outline', `${hours(total) || 'Self-paced'} of on-demand video`],
          ['document-text-outline', `${lessons.length} lessons`],
          ['phone-portrait-outline', 'Watch on mobile and web'],
          ['infinite-outline', 'Lifetime access'],
        ].map(([icon, label]) => (
          <Row key={label} gap={8}>
            <Ionicons name={icon as never} size={16} color={colors.neutralText} />
            <Small style={{ color: colors.neutralText }}>{label}</Small>
          </Row>
        ))}
      </View>
    </Card>
  );

  const header = (
    <View
      style={{
        backgroundColor: '#1F1A1A',
        borderRadius: 14,
        padding: wide ? 32 : 20,
        gap: 10,
      }}
    >
      <Row gap={6}>
        {course.status !== 'published' ? <Badge label={course.status} tone="warn" /> : null}
        <Badge label={course.level} />
        <Badge label={course.language} />
      </Row>
      <Text style={{ color: '#fff', fontSize: wide ? 32 : 24, fontWeight: '900', lineHeight: wide ? 38 : 30 }}>{course.title}</Text>
      {course.subtitle ? <Text style={{ color: '#E8E2DE', fontSize: 16, lineHeight: 23 }}>{course.subtitle}</Text> : null}
      <View style={{ backgroundColor: '#fff', alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
        <RatingLine rating={avg ? Number(avg) : null} count={reviews.length} learners={learners} />
      </View>
      <Text style={{ color: '#E8E2DE', fontSize: 13.5 }}>
        Created by{' '}
        <Text onPress={() => router.push(`/doctor/${course.doctor_id}`)} style={{ color: '#F3C9C9', fontWeight: '700', textDecorationLine: 'underline' }}>
          {providerName}
        </Text>
        {doctor?.specialization ? ` · ${doctor.specialization}` : ''}
        {course.published_at ? `  ·  Published ${date(course.published_at)}` : ''}
      </Text>
    </View>
  );

  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <Stack.Screen options={{ title: course.title }} />
      {!wide ? <Thumb uri={course.thumbnail_url} title={course.title} height={200} /> : null}
      {!wide ? header : null}
      {!wide ? buyBox : null}
      <View style={{ flexDirection: 'row', gap: 24, alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 14 }}>
          {wide ? header : null}
          {course.description ? (
            <Card>
              <H2>About this course</H2>
              <P>{course.description}</P>
            </Card>
          ) : null}

          <View style={{ gap: 4 }}>
            <H2>Course content</H2>
            <Small>
              {sections.length} sections · {lessons.length} lessons{total ? ` · ${hours(total)} total length` : ''}
            </Small>
          </View>
          <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, overflow: 'hidden', backgroundColor: '#fff' }}>
            {sections.map((sec, i) => {
              const items = lessons.filter((l) => l.section_id === sec.id);
              const isOpen = open[sec.id] ?? i === 0;
              const secLen = items.reduce((a, l) => a + (l.duration_sec || 0), 0);
              return (
                <View key={sec.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                  <Pressable
                    onPress={() => setOpen({ ...open, [sec.id]: !isOpen })}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, backgroundColor: colors.bg }}
                  >
                    <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.text} />
                    <Text style={{ flex: 1, fontWeight: '800', color: colors.text }}>{sec.title}</Text>
                    <Small>
                      {items.length} lessons{secLen ? ` · ${hours(secLen)}` : ''}
                    </Small>
                  </Pressable>
                  {isOpen
                    ? items.map((l) => (
                        <Row key={l.id} gap={10} style={{ paddingHorizontal: 16, paddingVertical: 10, flexWrap: 'nowrap' }}>
                          <Ionicons
                            name={l.type === 'video' ? 'play-circle-outline' : l.type === 'pdf' ? 'document-outline' : 'reader-outline'}
                            size={17}
                            color={colors.neutralText}
                          />
                          <Text style={{ flex: 1, color: colors.text, fontSize: 14 }}>{l.title}</Text>
                          {l.is_preview && !canOpen ? (
                            <Text onPress={() => router.push(`/learn/${course.id}`)} style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>
                              Preview
                            </Text>
                          ) : !canOpen ? (
                            <Ionicons name="lock-closed-outline" size={14} color={colors.muted} />
                          ) : null}
                          {l.duration_sec ? <Small>{hours(l.duration_sec)}</Small> : null}
                        </Row>
                      ))
                    : null}
                </View>
              );
            })}
            {!sections.length ? <Small style={{ padding: 14 }}>The provider is still adding lessons.</Small> : null}
          </View>

          <Card onPress={() => router.push(`/doctor/${course.doctor_id}`)}>
            <Small>Your instructor</Small>
            <Row gap={12} style={{ flexWrap: 'nowrap' }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 20, fontWeight: '900', color: colors.primaryDark }}>{providerName.slice(0, 1)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <P style={{ fontWeight: '800', color: colors.primary }}>{providerName}</P>
                {doctor ? (
                  <Small>
                    {doctor.specialization} {doctor.qualifications ? `· ${doctor.qualifications}` : ''} · {doctor.years_experience} yrs
                  </Small>
                ) : null}
              </View>
            </Row>
            {doctor?.bio ? <P numberOfLines={4}>{doctor.bio}</P> : null}
            <Small style={{ color: colors.primary, fontWeight: '700' }}>View profile & book 1:1 →</Small>
          </Card>

          <Divider />
          <H2>Learner reviews</H2>
          {reviews.length ? (
            <Row gap={24} style={{ alignItems: 'center' }}>
              <View style={{ alignItems: 'center', gap: 2 }}>
                <Text style={{ fontSize: 44, fontWeight: '900', color: '#B4690E' }}>{avg}</Text>
                <Stars value={Number(avg)} size={16} />
                <Small>Course rating</Small>
              </View>
              <View style={{ flex: 1, minWidth: 200, gap: 4 }}>
                {counts.map(({ n, c }) => (
                  <Row key={n} gap={8} style={{ flexWrap: 'nowrap' }}>
                    <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.neutralSoft, overflow: 'hidden' }}>
                      <View style={{ width: `${(c / reviews.length) * 100}%`, height: 8, backgroundColor: '#9E9893' }} />
                    </View>
                    <Stars value={n} size={12} />
                    <Small style={{ width: 34 }}>{Math.round((c / reviews.length) * 100)}%</Small>
                  </Row>
                ))}
              </View>
            </Row>
          ) : null}
          {enrolled ? (
            <Card>
              <Small>{myReview ? 'Update your review' : 'Rate this course'}</Small>
              <Row>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Pressable key={n} onPress={() => setRating(n)}>
                    <Ionicons name={rating >= n ? 'star' : 'star-outline'} size={26} color="#B4690E" />
                  </Pressable>
                ))}
              </Row>
              <Field label="Comment" value={comment} onChangeText={setComment} multiline placeholder={myReview?.comment} />
              <Button title="Submit review" small onPress={submitReview} style={{ alignSelf: 'flex-start' }} />
            </Card>
          ) : null}
          {reviews.map((r) => (
            <View key={r.id} style={{ gap: 4, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <Row gap={8}>
                <P style={{ fontWeight: '700' }}>{names.get(r.user_id) || 'Learner'}</P>
                <Stars value={r.rating} />
                <Small>{date(r.created_at)}</Small>
              </Row>
              {r.comment ? <P>{r.comment}</P> : null}
            </View>
          ))}
          {!reviews.length ? <Small>No reviews yet.</Small> : null}
        </View>
        {wide ? <View style={{ position: 'sticky', top: 16 } as object}>{buyBox}</View> : null}
      </View>
    </Screen>
  );
}
