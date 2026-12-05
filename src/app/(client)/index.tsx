import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { CourseTile } from '../../components/CourseTile';
import { colors } from '../../components/theme';
import { Card, Chip, Empty, ErrorBox, Field, H2, Loading, P, Row, Screen, Small, useLoad } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { dateTime, money } from '../../lib/format';
import { must, supabase } from '../../lib/supabase';
import type { Batch, Category, CourseCard } from '../../lib/types';

type DoctorCard = { id: string; specialization: string; years_experience: number; consultation_fee: number; profiles: { full_name: string } | null };

export default function Explore() {
  const { profile } = useAuth();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);

  const { data, error, loading, reload } = useLoad(async () => {
    const [cats, courses, batches, doctors] = await Promise.all([
      supabase.from('categories').select('*').order('name'),
      supabase.from('course_cards').select('*').eq('status', 'published').order('published_at', { ascending: false }).limit(100),
      supabase
        .from('offline_batches')
        .select('*')
        .eq('status', 'published')
        .gt('starts_at', new Date().toISOString())
        .order('starts_at')
        .limit(10),
      supabase
        .from('doctor_profiles')
        .select('id, specialization, years_experience, consultation_fee, profiles(full_name)')
        .eq('verification_status', 'approved')
        .limit(20),
    ]);
    return {
      categories: must(cats) as Category[],
      courses: must(courses) as CourseCard[],
      batches: must(batches) as Batch[],
      doctors: must(doctors) as unknown as DoctorCard[],
    };
  });

  const q = query.trim().toLowerCase();
  const courses = (data?.courses ?? []).filter(
    (c) =>
      (!category || c.category_id === category) &&
      (!q || c.title.toLowerCase().includes(q) || c.doctor_name.toLowerCase().includes(q) || (c.specialization ?? '').toLowerCase().includes(q)),
  );

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <View>
        <Small>Welcome{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}</Small>
        <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text }}>What do you want to learn today?</Text>
      </View>
      <Field label="Search" placeholder="Courses, doctors, topics…" value={query} onChangeText={setQuery} />
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}
      {data ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label="All" active={!category} onPress={() => setCategory(null)} />
            {data.categories.map((c) => (
              <Chip key={c.id} label={c.name} active={category === c.id} onPress={() => setCategory(c.id)} />
            ))}
          </ScrollView>

          <H2>Courses</H2>
          {courses.length ? (
            <Row gap={12} style={{ alignItems: 'stretch' }}>
              {courses.map((c) => (
                <CourseTile key={c.id} course={c} />
              ))}
            </Row>
          ) : (
            <Empty title="No courses yet" text={q || category ? 'Try another search or category.' : 'New courses from our doctors will appear here.'} />
          )}

          {data.batches.length ? (
            <>
              <H2 style={{ marginTop: 8 }}>Upcoming offline classes</H2>
              {data.batches.map((b) => (
                <Card key={b.id} onPress={() => router.push(`/batch/${b.id}`)}>
                  <P style={{ fontWeight: '700' }}>{b.title}</P>
                  <Small>
                    {dateTime(b.starts_at)} · {b.city || b.venue}
                  </Small>
                  <P style={{ fontWeight: '700', color: colors.primaryDark }}>{money(b.price, b.currency)}</P>
                </Card>
              ))}
            </>
          ) : null}

          {data.doctors.length ? (
            <>
              <H2 style={{ marginTop: 8 }}>Book a 1:1 assessment</H2>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {data.doctors.map((d) => (
                  <Card key={d.id} onPress={() => router.push(`/doctor/${d.id}`)} style={{ width: 200 }}>
                    <P style={{ fontWeight: '700' }} numberOfLines={1}>
                      Dr. {d.profiles?.full_name}
                    </P>
                    <Small>{d.specialization || 'Doctor'}</Small>
                    <Small>{d.years_experience} yrs experience</Small>
                    <P style={{ fontWeight: '700', color: colors.primaryDark }}>{money(d.consultation_fee)}</P>
                  </Card>
                ))}
              </ScrollView>
            </>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
