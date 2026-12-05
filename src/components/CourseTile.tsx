import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { money } from '../lib/format';
import type { CourseCard } from '../lib/types';
import { colors } from './theme';
import { Card, P, Small, Thumb } from './ui';

export function CourseTile({ course, href }: { course: CourseCard; href?: string }) {
  return (
    <Card onPress={() => router.push((href ?? `/course/${course.id}`) as never)} style={{ flexGrow: 1, flexBasis: 260, maxWidth: 460 }}>
      <Thumb uri={course.thumbnail_url} title={course.title} />
      <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }} numberOfLines={2}>
        {course.title}
      </Text>
      <Small>
        Dr. {course.doctor_name}
        {course.specialization ? ` · ${course.specialization}` : ''}
      </Small>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Small>
          {course.rating ? `★ ${course.rating} (${course.rating_count})  ·  ` : ''}
          {course.lesson_count} lessons
        </Small>
        <P style={{ fontWeight: '800' }}>{money(course.price, course.currency)}</P>
      </View>
    </Card>
  );
}
