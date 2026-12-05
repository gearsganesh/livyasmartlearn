import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Badge, Button, Card, confirm, ErrorBox, Field, H1, Loading, notify, P, Row, Screen, Small, statusTone, useLoad } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { dateTime, time } from '../../lib/format';
import { canJoin, fetchNames } from '../../lib/people';
import { must, supabase } from '../../lib/supabase';
import type { Consultation } from '../../lib/types';

export default function ConsultationDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const uid = session?.user.id;
  const [notes, setNotes] = useState('');

  const { data, error, reload } = useLoad(async () => {
    const c = must(await supabase.from('consultations').select('*').eq('id', id).single()) as Consultation;
    const names = await fetchNames([c.doctor_id, c.client_id]);
    return { c, names };
  }, [id]);

  useEffect(() => {
    if (data) setNotes(data.c.doctor_notes ?? '');
  }, [data]);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Loading />;
  const { c, names } = data;
  const isDoctor = c.doctor_id === uid;
  const isClient = c.client_id === uid;

  async function setStatus(status: Consultation['status']) {
    const { error: e } = await supabase.from('consultations').update({ status, doctor_notes: notes }).eq('id', c.id);
    if (e) return notify('Could not update', e.message);
    reload();
  }

  async function saveNotes() {
    const { error: e } = await supabase.from('consultations').update({ doctor_notes: notes }).eq('id', c.id);
    notify(e ? 'Could not save' : 'Notes saved', e?.message);
  }

  async function cancel() {
    if (!(await confirm('Cancel this booking?', 'Cancellations are allowed up to 12 hours before the start. Our team will process any refund.'))) return;
    const { error: e } = await supabase.rpc('cancel_booking', { p_kind: 'consultation', p_id: c.id });
    if (e) return notify('Could not cancel', e.message);
    reload();
  }

  return (
    <Screen>
      <H1>1:1 assessment</H1>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <P style={{ fontWeight: '700' }}>{isDoctor ? names.get(c.client_id) : `Dr. ${names.get(c.doctor_id)}`}</P>
          <Badge label={c.status} tone={statusTone(c.status)} />
        </Row>
        <Small>
          {dateTime(c.starts_at)} – {time(c.ends_at)}
        </Small>
        {c.meeting_url && c.status === 'confirmed' ? (
          canJoin(c) ? (
            <Button title="Join video call" onPress={() => WebBrowser.openBrowserAsync(c.meeting_url!)} />
          ) : (
            <Small>The call link opens 10 minutes before the start time.</Small>
          )
        ) : null}
      </Card>

      {isDoctor ? (
        <Card>
          <Field label="Assessment notes (shared with the client)" value={notes} onChangeText={setNotes} multiline />
          <Row>
            <Button title="Save notes" small variant="secondary" onPress={saveNotes} />
            {c.status === 'confirmed' ? (
              <>
                <Button title="Mark completed" small onPress={() => setStatus('completed')} />
                <Button title="No-show" small variant="danger" onPress={() => setStatus('no_show')} />
              </>
            ) : null}
          </Row>
        </Card>
      ) : null}

      {isClient && c.doctor_notes ? (
        <Card>
          <Small>Doctor's notes</Small>
          <P>{c.doctor_notes}</P>
        </Card>
      ) : null}

      {isClient && c.status === 'confirmed' ? <Button title="Cancel booking" variant="danger" onPress={cancel} /> : null}
    </Screen>
  );
}
