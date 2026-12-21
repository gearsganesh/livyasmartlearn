import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { compact, hours, money } from '../lib/format';
import type { CourseCard } from '../lib/types';
import { colors } from './theme';
import { Thumb } from './ui';

const STAR = '#B4690E';

export function Stars({ value, size = 13 }: { value: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Ionicons key={n} size={size} color={STAR} name={value >= n ? 'star' : value >= n - 0.5 ? 'star-half' : 'star-outline'} />
      ))}
    </View>
  );
}

export function RatingLine({ rating, count, learners }: { rating: number | null; count: number; learners?: number }) {
  if (!rating && !learners) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
      {rating ? (
        <>
          <Text style={{ color: STAR, fontWeight: '800', fontSize: 13.5 }}>{Number(rating).toFixed(1)}</Text>
          <Stars value={Number(rating)} />
          <Text style={{ color: colors.muted, fontSize: 12 }}>({compact(count)})</Text>
        </>
      ) : null}
      {learners ? <Text style={{ color: colors.muted, fontSize: 12 }}>{rating ? ' · ' : ''}{compact(learners)} learners</Text> : null}
    </View>
  );
}

const DAY = 86_400_000;

function tag(c: CourseCard): { label: string; bg: string; fg: string } | null {
  if (c.rating && c.rating >= 4.5 && c.rating_count >= 3) return { label: 'Highest rated', bg: '#F9E6C5', fg: '#7A4A06' };
  if (c.published_at && Date.now() - new Date(c.published_at).getTime() < 30 * DAY) return { label: 'New', bg: '#D7F2E3', fg: '#14613B' };
  return null;
}

/** Course card in the style of large course marketplaces: thumbnail, title, provider, rating, meta, price. */
export function CourseTile({ course, href, width }: { course: CourseCard; href?: string; width?: number }) {
  const t = tag(course);
  const meta = [`${course.lesson_count} lessons`, hours(course.duration_sec), course.level].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={() => router.push((href ?? `/course/${course.id}`) as never)}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        {
          gap: 6,
          opacity: pressed ? 0.85 : 1,
          transform: [{ translateY: hovered ? -2 : 0 }],
        },
        width ? { width } : { flexGrow: 1, flexBasis: 230, maxWidth: 320 },
      ]}
    >
      <View style={{ borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
        <Thumb uri={course.thumbnail_url} title={course.title} height={width ? Math.round((width * 9) / 16) : 140} />
      </View>
      <Text style={{ fontSize: 15.5, fontWeight: '800', color: colors.text, lineHeight: 20 }} numberOfLines={2}>
        {course.title}
      </Text>
      <Text style={{ fontSize: 12.5, color: colors.muted }} numberOfLines={1}>
        {course.doctor_name}
        {course.specialization ? ` · ${course.specialization}` : ''}
      </Text>
      <RatingLine rating={course.rating} count={course.rating_count} learners={course.learner_count} />
      <Text style={{ fontSize: 12, color: colors.muted }}>{meta}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontSize: 16.5, fontWeight: '900', color: colors.text }}>{money(course.price, course.currency)}</Text>
        {t ? (
          <View style={{ backgroundColor: t.bg, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 }}>
            <Text style={{ color: t.fg, fontSize: 11.5, fontWeight: '800' }}>{t.label}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/** A titled horizontal row of course cards. */
export function CourseRail({ title, subtitle, courses, action }: { title: string; subtitle?: string; courses: CourseCard[]; action?: ReactNode }) {
  if (!courses.length) return null;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexShrink: 1 }}>
          <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text }}>{title}</Text>
          {subtitle ? <Text style={{ fontSize: 13, color: colors.muted }}>{subtitle}</Text> : null}
        </View>
        {action}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 16, paddingBottom: 4 }}>
        {courses.map((c) => (
          <CourseTile key={c.id} course={c} width={240} />
        ))}
      </ScrollView>
    </View>
  );
}
