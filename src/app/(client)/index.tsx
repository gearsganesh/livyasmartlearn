import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { CourseRail, CourseTile } from '../../components/CourseTile';
import { colors } from '../../components/theme';
import { Card, Chip, Empty, ErrorBox, Loading, P, Row, Screen, Small, useLoad } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { dateTime, money } from '../../lib/format';
import { must, supabase } from '../../lib/supabase';
import type { Batch, Category, CourseCard } from '../../lib/types';

type ProviderCard = { id: string; specialization: string; years_experience: number; consultation_fee: number; profiles: { full_name: string } | null };

function SectionTitle({ children, sub }: { children: string; sub?: string }) {
  return (
    <View>
      <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text }}>{children}</Text>
      {sub ? <Small>{sub}</Small> : null}
    </View>
  );
}

export default function Explore() {
  const { profile } = useAuth();
  const { width } = useWindowDimensions();
  const wide = width >= 760;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);

  const { data, error, loading, reload } = useLoad(async () => {
    const [cats, courses, batches, providers] = await Promise.all([
      supabase.from('categories').select('*').order('name'),
      supabase.from('course_cards').select('*').eq('status', 'published').order('published_at', { ascending: false }).limit(200),
      supabase.from('offline_batches').select('*').eq('status', 'published').gt('starts_at', new Date().toISOString()).order('starts_at').limit(10),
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
      providers: must(providers) as unknown as ProviderCard[],
    };
  });

  const q = query.trim().toLowerCase();
  const filtering = !!q || !!category;
  const all = data?.courses ?? [];
  const results = all.filter(
    (c) =>
      (!category || c.category_id === category) &&
      (!q || c.title.toLowerCase().includes(q) || c.doctor_name.toLowerCase().includes(q) || (c.specialization ?? '').toLowerCase().includes(q)),
  );

  const rails = (() => {
    const byRating = [...all].filter((c) => c.rating).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.rating_count - a.rating_count);
    const byLearners = [...all].filter((c) => c.learner_count).sort((a, b) => (b.learner_count ?? 0) - (a.learner_count ?? 0));
    const perCategory = (data?.categories ?? [])
      .map((cat) => ({ cat, courses: all.filter((c) => c.category_id === cat.id) }))
      .filter((x) => x.courses.length);
    return { latest: all.slice(0, 12), byRating: byRating.slice(0, 12), byLearners: byLearners.slice(0, 12), perCategory };
  })();

  const first = profile?.full_name?.split(' ')[0];

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {/* Hero with search */}
      <View
        style={{
          borderRadius: 16,
          padding: wide ? 36 : 22,
          gap: 14,
          backgroundColor: colors.primaryDark,
          experimental_backgroundImage: `linear-gradient(120deg, ${colors.primary} 0%, ${colors.primaryDark} 60%, #3D0A0B 100%)`,
        }}
      >
        <Text style={{ color: '#F3DADA', fontSize: 14, fontWeight: '600' }}>{first ? `Welcome back, ${first}` : 'Welcome'}</Text>
        <Text style={{ color: '#fff', fontSize: wide ? 34 : 26, fontWeight: '900', lineHeight: wide ? 40 : 32, maxWidth: 560 }}>
          Learn health from experts you can trust
        </Text>
        <Text style={{ color: '#F3DADA', fontSize: 15, maxWidth: 520, lineHeight: 22 }}>
          Video courses from verified providers. Watch anywhere, at your pace.
        </Text>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: '#fff',
            borderRadius: 999,
            paddingHorizontal: 16,
            gap: 8,
            maxWidth: 560,
            marginTop: 4,
          }}
        >
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search courses, providers, topics"
            placeholderTextColor={colors.placeholder}
            style={{ flex: 1, paddingVertical: 13, fontSize: 15, color: colors.text, outlineStyle: 'none' } as object}
          />
          {query ? <Ionicons name="close-circle" size={18} color={colors.muted} onPress={() => setQuery('')} /> : null}
        </View>
      </View>

      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}
      {data ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label="All" active={!category} onPress={() => setCategory(null)} />
            {data.categories.map((c) => (
              <Chip key={c.id} label={c.name} active={category === c.id} onPress={() => setCategory(category === c.id ? null : c.id)} />
            ))}
          </ScrollView>

          {filtering ? (
            <>
              <SectionTitle sub={q ? `for “${query.trim()}”` : undefined}>{`${results.length} ${results.length === 1 ? 'course' : 'courses'}`}</SectionTitle>
              {results.length ? (
                <Row gap={18} style={{ alignItems: 'flex-start' }}>
                  {results.map((c) => (
                    <CourseTile key={c.id} course={c} />
                  ))}
                </Row>
              ) : (
                <Empty title="No matching courses" text="Try another search or category." />
              )}
            </>
          ) : all.length ? (
            <View style={{ gap: 28 }}>
              <CourseRail title="New & noteworthy" subtitle="The latest courses from our providers" courses={rails.latest} />
              <CourseRail title="Top rated" subtitle="Loved by learners" courses={rails.byRating} />
              <CourseRail title="Most popular" subtitle="What other learners are taking" courses={rails.byLearners} />
              {rails.perCategory.map(({ cat, courses }) => (
                <CourseRail
                  key={cat.id}
                  title={cat.name}
                  courses={courses.slice(0, 12)}
                  action={
                    <Pressable onPress={() => setCategory(cat.id)}>
                      <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13.5 }}>See all →</Text>
                    </Pressable>
                  }
                />
              ))}
            </View>
          ) : (
            <Empty title="No courses yet" text="New courses from our providers will appear here." />
          )}

          {!filtering && data.batches.length ? (
            <>
              <SectionTitle sub="Learn in person">Upcoming offline classes</SectionTitle>
              <Row gap={12} style={{ alignItems: 'stretch' }}>
                {data.batches.map((b) => (
                  <Card key={b.id} onPress={() => router.push(`/batch/${b.id}`)} style={{ flexGrow: 1, flexBasis: 260 }}>
                    <Row gap={6}>
                      <Ionicons name="calendar-outline" size={15} color={colors.primary} />
                      <Small style={{ color: colors.primary, fontWeight: '700' }}>{dateTime(b.starts_at)}</Small>
                    </Row>
                    <P style={{ fontWeight: '800' }}>{b.title}</P>
                    <Small>{b.city || b.venue}</Small>
                    <P style={{ fontWeight: '900' }}>{money(b.price, b.currency)}</P>
                  </Card>
                ))}
              </Row>
            </>
          ) : null}

          {!filtering && data.providers.length ? (
            <>
              <SectionTitle sub="Book a private 1:1 assessment">Meet our providers</SectionTitle>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                {data.providers.map((d) => {
                  const name = d.profiles?.full_name ?? '';
                  return (
                    <Card key={d.id} onPress={() => router.push(`/doctor/${d.id}`)} style={{ width: 210, alignItems: 'center' }}>
                      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ fontSize: 22, fontWeight: '900', color: colors.primaryDark }}>
                          {name
                            .split(' ')
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join('')}
                        </Text>
                      </View>
                      <P style={{ fontWeight: '800', textAlign: 'center' }} numberOfLines={1}>
                        {name}
                      </P>
                      <Small style={{ textAlign: 'center' }}>{d.specialization || 'Provider'}</Small>
                      <Small>{d.years_experience} yrs experience</Small>
                      <P style={{ fontWeight: '800', color: colors.primaryDark }}>{money(d.consultation_fee)} / session</P>
                    </Card>
                  );
                })}
              </ScrollView>
            </>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
