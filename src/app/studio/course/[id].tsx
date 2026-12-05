import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { colors } from '../../../components/theme';
import {
  Badge,
  Button,
  Card,
  Chip,
  confirm,
  Divider,
  ErrorBox,
  Field,
  H2,
  Loading,
  notify,
  P,
  Row,
  Screen,
  Small,
  statusTone,
  Thumb,
  useLoad,
} from '../../../components/ui';
import { useAuth } from '../../../lib/auth';
import { statusLabel } from '../../../lib/format';
import { pickFile, uploadCourseMedia, uploadPublicImage } from '../../../lib/media';
import { must, supabase } from '../../../lib/supabase';
import type { Category, Course, Lesson, LessonType, Section } from '../../../lib/types';

const LEVELS = ['All levels', 'Beginner', 'Intermediate', 'Advanced', 'Professional'];

export default function CourseBuilder() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, doctor } = useAuth();

  const { data, error, reload } = useLoad(async () => {
    const [course, cats, sections, lessons] = await Promise.all([
      supabase.from('courses').select('*').eq('id', id).single(),
      supabase.from('categories').select('*').order('name'),
      supabase.from('course_sections').select('*').eq('course_id', id).order('position'),
      supabase.from('lessons').select('*').eq('course_id', id).order('position'),
    ]);
    return {
      course: must(course) as Course,
      categories: must(cats) as Category[],
      sections: must(sections) as Section[],
      lessons: must(lessons) as Lesson[],
    };
  }, [id]);

  const [form, setForm] = useState<Partial<Course>>({});
  const [price, setPrice] = useState('0');
  const [newSection, setNewSection] = useState('');

  useEffect(() => {
    if (!data) return;
    setForm(data.course);
    setPrice(String(data.course.price));
  }, [data]);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Loading />;
  const { course, categories, sections, lessons } = data;
  const editable = course.status !== 'archived';

  async function saveDetails() {
    const p = Number(price);
    if (isNaN(p) || p < 0) return notify('Enter a valid price');
    const { error: e } = await supabase
      .from('courses')
      .update({
        title: (form.title ?? '').trim() || 'Untitled course',
        subtitle: (form.subtitle ?? '').trim(),
        description: (form.description ?? '').trim(),
        category_id: form.category_id ?? null,
        level: form.level,
        language: (form.language ?? 'English').trim(),
        price: p,
      })
      .eq('id', course.id);
    if (e) return notify('Could not save', e.message);
    notify('Saved');
    reload();
  }

  async function uploadThumb() {
    const f = await pickFile('image/*');
    if (!f) return;
    try {
      const url = await uploadPublicImage(session!.user.id, `course-${course.id}`, f);
      must(await supabase.from('courses').update({ thumbnail_url: url }).eq('id', course.id));
      reload();
    } catch (e) {
      notify('Upload failed', e instanceof Error ? e.message : String(e));
    }
  }

  async function setStatus(status: Course['status']) {
    if (status === 'pending_review') {
      if (!lessons.length) return notify('Add lessons first', 'A course needs at least one lesson before review.');
      const missing = lessons.filter((l) => l.type !== 'article' && !l.media_path);
      if (missing.length) return notify('Some lessons have no file', missing.map((l) => `• ${l.title}`).join('\n'));
    }
    const { error: e } = await supabase.from('courses').update({ status }).eq('id', course.id);
    if (e) return notify('Could not update', e.message);
    reload();
  }

  async function remove() {
    if (!(await confirm('Delete this draft?', 'The course and its lessons will be deleted.'))) return;
    const { error: e } = await supabase.from('courses').delete().eq('id', course.id);
    if (e) return notify('Could not delete', e.message);
    router.back();
  }

  async function addSection() {
    if (!newSection.trim()) return;
    const { error: e } = await supabase.from('course_sections').insert({ course_id: course.id, title: newSection.trim(), position: sections.length });
    if (e) return notify('Could not add section', e.message);
    setNewSection('');
    reload();
  }

  return (
    <Screen>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Badge label={statusLabel[course.status]} tone={statusTone(course.status)} />
          <Button title="Preview" small variant="ghost" onPress={() => router.push(`/course/${course.id}`)} />
        </Row>
        {course.review_note ? <Small style={{ color: colors.danger }}>Reviewer note: {course.review_note}</Small> : null}
        {doctor?.verification_status !== 'approved' ? <Small>You can submit for review once your doctor profile is verified.</Small> : null}
        <Row>
          {(course.status === 'draft' || course.status === 'rejected') && (
            <Button title="Submit for review" onPress={() => setStatus('pending_review')} disabled={doctor?.verification_status !== 'approved'} />
          )}
          {course.status === 'pending_review' && <Button title="Withdraw to draft" variant="secondary" onPress={() => setStatus('draft')} />}
          {course.status === 'published' && <Button title="Unpublish (archive)" variant="danger" onPress={() => setStatus('archived')} />}
          {course.status === 'archived' && <Button title="Restore to draft" variant="secondary" onPress={() => setStatus('draft')} />}
          {course.status === 'draft' && <Button title="Delete draft" variant="danger" onPress={remove} />}
        </Row>
        {course.status === 'published' ? <Small>Changes to a published course are live immediately.</Small> : null}
      </Card>

      <H2>Details</H2>
      <Card>
        <Thumb uri={course.thumbnail_url} title={course.title} height={160} />
        <Button title={course.thumbnail_url ? 'Change cover image' : 'Upload cover image'} small variant="secondary" onPress={uploadThumb} style={{ alignSelf: 'flex-start' }} />
        <Field label="Title" value={form.title ?? ''} onChangeText={(t) => setForm({ ...form, title: t })} />
        <Field label="Subtitle" value={form.subtitle ?? ''} onChangeText={(t) => setForm({ ...form, subtitle: t })} />
        <Field label="Description" value={form.description ?? ''} onChangeText={(t) => setForm({ ...form, description: t })} multiline />
        <Small>Category</Small>
        <Row>
          {categories.map((c) => (
            <Chip key={c.id} label={c.name} active={form.category_id === c.id} onPress={() => setForm({ ...form, category_id: c.id })} />
          ))}
        </Row>
        <Small>Level</Small>
        <Row>
          {LEVELS.map((l) => (
            <Chip key={l} label={l} active={form.level === l} onPress={() => setForm({ ...form, level: l })} />
          ))}
        </Row>
        <View style={{ height: 8 }} />
        <Field label="Language" value={form.language ?? ''} onChangeText={(t) => setForm({ ...form, language: t })} />
        <Field label="Price (INR, 0 = free)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
        <Button title="Save details" onPress={saveDetails} disabled={!editable} />
      </Card>

      <H2>Curriculum</H2>
      {sections.map((s) => (
        <SectionEditor key={s.id} section={s} lessons={lessons.filter((l) => l.section_id === s.id)} onChange={reload} />
      ))}
      <Card>
        <Field label="New section" value={newSection} onChangeText={setNewSection} placeholder="e.g. Week 1: Understanding diabetes" />
        <Button title="Add section" variant="secondary" onPress={addSection} />
      </Card>
    </Screen>
  );
}

function SectionEditor({ section, lessons, onChange }: { section: Section; lessons: Lesson[]; onChange: () => void }) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<LessonType>('video');

  async function addLesson() {
    if (!title.trim()) return;
    const { error } = await supabase
      .from('lessons')
      .insert({ course_id: section.course_id, section_id: section.id, title: title.trim(), type, position: lessons.length });
    if (error) return notify('Could not add lesson', error.message);
    setTitle('');
    onChange();
  }

  async function removeSection() {
    if (!(await confirm('Delete section?', `"${section.title}" and its ${lessons.length} lessons will be deleted.`))) return;
    const { error } = await supabase.from('course_sections').delete().eq('id', section.id);
    if (error) return notify('Could not delete', error.message);
    onChange();
  }

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <P style={{ fontWeight: '800', flexShrink: 1 }}>{section.title}</P>
        <Button title="Delete" small variant="ghost" onPress={removeSection} />
      </Row>
      {lessons.map((l) => (
        <LessonEditor key={l.id} lesson={l} onChange={onChange} />
      ))}
      <Divider />
      <Row>
        <Chip label="Video" active={type === 'video'} onPress={() => setType('video')} />
        <Chip label="Article" active={type === 'article'} onPress={() => setType('article')} />
        <Chip label="PDF" active={type === 'pdf'} onPress={() => setType('pdf')} />
      </Row>
      <View style={{ height: 6 }} />
      <Field label="Lesson title" value={title} onChangeText={setTitle} />
      <Button title="Add lesson" small variant="secondary" onPress={addLesson} style={{ alignSelf: 'flex-start' }} />
    </Card>
  );
}

function LessonEditor({ lesson, onChange }: { lesson: Lesson; onChange: () => void }) {
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState('');

  async function upload() {
    const f = await pickFile(lesson.type === 'pdf' ? 'application/pdf' : 'video/*');
    if (!f) return;
    setUploading(true);
    try {
      const path = await uploadCourseMedia(lesson.course_id, lesson.id, f);
      const old = lesson.media_path;
      must(await supabase.from('lessons').update({ media_path: path }).eq('id', lesson.id));
      if (old) await supabase.storage.from('course-media').remove([old]);
      onChange();
    } catch (e) {
      notify('Upload failed', e instanceof Error ? e.message : String(e));
    } finally {
      setUploading(false);
    }
  }

  async function openArticle() {
    const { data } = await supabase.from('lesson_bodies').select('body').eq('lesson_id', lesson.id).maybeSingle();
    setBody(data?.body ?? '');
    setEditing(true);
  }

  async function saveArticle() {
    const { error } = await supabase.from('lesson_bodies').upsert({ lesson_id: lesson.id, body });
    if (error) return notify('Could not save', error.message);
    setEditing(false);
  }

  async function togglePreview() {
    const { error } = await supabase.from('lessons').update({ is_preview: !lesson.is_preview }).eq('id', lesson.id);
    if (error) return notify('Could not update', error.message);
    onChange();
  }

  async function remove() {
    if (!(await confirm('Delete lesson?', lesson.title))) return;
    if (lesson.media_path) await supabase.storage.from('course-media').remove([lesson.media_path]);
    const { error } = await supabase.from('lessons').delete().eq('id', lesson.id);
    if (error) return notify('Could not delete', error.message);
    onChange();
  }

  const hasContent = lesson.type === 'article' || !!lesson.media_path;
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8, gap: 6 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <P style={{ flexShrink: 1 }}>
          {lesson.type === 'video' ? '▶' : lesson.type === 'pdf' ? '📄' : '📝'} {lesson.title}
        </P>
        <Row gap={6}>
          {lesson.is_preview ? <Badge label="Free preview" tone="info" /> : null}
          {hasContent ? <Badge label="Ready" tone="good" /> : <Badge label="No file" tone="warn" />}
        </Row>
      </Row>
      <Row gap={6}>
        {lesson.type === 'article' ? (
          <Button title="Edit text" small variant="secondary" onPress={openArticle} />
        ) : uploading ? (
          <Row>
            <ActivityIndicator color={colors.primary} />
            <Small>Uploading…</Small>
          </Row>
        ) : (
          <Button title={lesson.media_path ? 'Replace file' : `Upload ${lesson.type}`} small variant="secondary" onPress={upload} />
        )}
        <Button title={lesson.is_preview ? 'Make paid-only' : 'Make free preview'} small variant="ghost" onPress={togglePreview} />
        <Button title="Delete" small variant="danger" onPress={remove} />
      </Row>
      {editing ? (
        <View>
          <Field label="Lesson text" value={body} onChangeText={setBody} multiline style={{ minHeight: 180 }} />
          <Row>
            <Button title="Save text" small onPress={saveArticle} />
            <Button title="Cancel" small variant="ghost" onPress={() => setEditing(false)} />
          </Row>
        </View>
      ) : null}
    </View>
  );
}
