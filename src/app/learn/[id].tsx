import { Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LessonVideo } from '../../components/LessonPlayer';
import { colors } from '../../components/theme';
import { Badge, Button, Card, ErrorBox, H2, Loading, P, Row, Screen, Small, useLoad } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { signedMediaUrl } from '../../lib/media';
import { must, supabase } from '../../lib/supabase';
import type { Course, Lesson, Section } from '../../lib/types';

export default function Learn() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, profile } = useAuth();
  const uid = session?.user.id;
  const [current, setCurrent] = useState<Lesson | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [body, setBody] = useState<string | null>(null);
  const [lessonError, setLessonError] = useState<string | null>(null);

  const { data, error, reload, setData } = useLoad(async () => {
    const course = must(await supabase.from('courses').select('*').eq('id', id).single()) as Course;
    const [sections, lessons, enrolled, progress] = await Promise.all([
      supabase.from('course_sections').select('*').eq('course_id', id).order('position'),
      supabase.from('lessons').select('*').eq('course_id', id).order('position'),
      supabase.from('enrollments').select('id').eq('course_id', id).eq('user_id', uid!).maybeSingle(),
      supabase.from('lesson_progress').select('lesson_id, completed_at').eq('course_id', id).eq('user_id', uid!),
    ]);
    const done = new Set((must(progress) as { lesson_id: string; completed_at: string | null }[]).filter((p) => p.completed_at).map((p) => p.lesson_id));
    return { course, sections: must(sections) as Section[], lessons: must(lessons) as Lesson[], enrolled: !!must(enrolled), done };
  }, [id, uid]);

  const fullAccess = !!data && (data.enrolled || data.course.doctor_id === uid || profile?.role === 'staff' || profile?.role === 'admin');
  const canOpen = useCallback((l: Lesson) => fullAccess || l.is_preview, [fullAccess]);

  // Order lessons by section, then position.
  const ordered = data
    ? data.sections.flatMap((s) => data.lessons.filter((l) => l.section_id === s.id))
    : [];

  useEffect(() => {
    if (data && !current) {
      const first = ordered.find((l) => canOpen(l) && !data.done.has(l.id)) ?? ordered.find(canOpen);
      if (first) setCurrent(first);
    }
  }, [data, current, ordered, canOpen]);

  useEffect(() => {
    let cancelled = false;
    setMediaUrl(null);
    setBody(null);
    setLessonError(null);
    if (!current) return;
    (async () => {
      try {
        if (current.type === 'article') {
          const { data: b } = await supabase.from('lesson_bodies').select('body').eq('lesson_id', current.id).maybeSingle();
          if (!cancelled) setBody(b?.body ?? '');
        } else if (current.media_path) {
          const url = await signedMediaUrl(current.media_path);
          if (!cancelled) setMediaUrl(url);
        } else if (!cancelled) {
          setLessonError('This lesson has no file yet.');
        }
      } catch (e) {
        if (!cancelled) setLessonError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [current]);

  const markComplete = useCallback(async () => {
    if (!current || !uid || !data?.enrolled) return;
    await supabase
      .from('lesson_progress')
      .upsert({ user_id: uid, lesson_id: current.id, course_id: current.course_id, completed_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    setData((d) => (d ? { ...d, done: new Set([...d.done, current.id]) } : d));
  }, [current, uid, data?.enrolled, setData]);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Loading />;

  const idx = current ? ordered.findIndex((l) => l.id === current.id) : -1;
  const next = ordered.slice(idx + 1).find(canOpen);
  const pct = ordered.length ? Math.round((data.done.size / ordered.length) * 100) : 0;

  return (
    <Screen>
      <Stack.Screen options={{ title: data.course.title }} />
      {current ? (
        <View style={{ gap: 10 }}>
          {current.type === 'video' && mediaUrl ? <LessonVideo key={current.id} url={mediaUrl} onEnd={markComplete} /> : null}
          {current.type === 'pdf' && mediaUrl ? (
            <Card>
              <P>This lesson is a PDF document.</P>
              <Button title="Open PDF" onPress={() => WebBrowser.openBrowserAsync(mediaUrl)} />
            </Card>
          ) : null}
          {current.type === 'article' && body !== null ? (
            <Card>
              <P>{body || 'No content yet.'}</P>
            </Card>
          ) : null}
          {lessonError ? <ErrorBox message={lessonError} /> : null}
          {!mediaUrl && body === null && !lessonError ? <Loading /> : null}
          <H2>{current.title}</H2>
          <Row>
            {data.enrolled ? (
              data.done.has(current.id) ? (
                <Badge label="Completed" tone="good" />
              ) : (
                <Button title="Mark as complete" small variant="secondary" onPress={markComplete} />
              )
            ) : null}
            {next ? <Button title="Next lesson →" small onPress={() => setCurrent(next)} /> : null}
          </Row>
        </View>
      ) : (
        <Card>
          <P>No lessons available yet.</P>
        </Card>
      )}

      {data.enrolled ? (
        <View style={{ gap: 4 }}>
          <Small>{pct}% complete</Small>
          <View style={{ height: 6, backgroundColor: colors.border, borderRadius: 3, overflow: 'hidden' }}>
            <View style={{ width: `${pct}%`, height: 6, backgroundColor: colors.primary }} />
          </View>
        </View>
      ) : null}

      {data.sections.map((s) => (
        <Card key={s.id}>
          <P style={{ fontWeight: '700' }}>{s.title}</P>
          {data.lessons
            .filter((l) => l.section_id === s.id)
            .map((l) => {
              const open = canOpen(l);
              const active = current?.id === l.id;
              return (
                <Pressable
                  key={l.id}
                  disabled={!open}
                  onPress={() => setCurrent(l)}
                  style={{ paddingVertical: 8, paddingHorizontal: 8, borderRadius: 8, backgroundColor: active ? colors.primarySoft : 'transparent' }}
                >
                  <Text style={{ color: open ? colors.text : colors.muted, fontWeight: active ? '700' : '400' }}>
                    {data.done.has(l.id) ? '✓ ' : open ? '▶ ' : '🔒 '}
                    {l.title}
                  </Text>
                </Pressable>
              );
            })}
        </Card>
      ))}
    </Screen>
  );
}
