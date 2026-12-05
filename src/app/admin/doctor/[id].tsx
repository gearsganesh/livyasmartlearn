import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Badge, Button, Card, ErrorBox, Field, H1, Loading, notify, P, Row, Screen, Small, statusTone, useLoad } from '../../../components/ui';
import { must, supabase } from '../../../lib/supabase';
import type { DoctorProfile, Profile } from '../../../lib/types';

export default function ReviewDoctor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [note, setNote] = useState('');
  const [share, setShare] = useState('70');

  const { data, error, reload } = useLoad(async () => {
    const [p, d, priv] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', id).single(),
      supabase.from('doctor_profiles').select('*').eq('id', id).single(),
      supabase.from('profile_private').select('phone, city').eq('id', id).maybeSingle(),
    ]);
    return { profile: must(p) as Profile, doctor: must(d) as DoctorProfile, priv: must(priv) as { phone: string | null; city: string | null } | null };
  }, [id]);

  useEffect(() => {
    if (!data) return;
    setNote(data.doctor.verification_note ?? '');
    setShare(String(data.doctor.revenue_share_pct));
  }, [data]);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Loading />;
  const { profile, doctor, priv } = data;

  async function decide(status: 'approved' | 'rejected' | 'pending') {
    if (status === 'rejected' && !note.trim()) return notify('Add a note', 'Tell the doctor what is missing.');
    const pct = Number(share);
    if (isNaN(pct) || pct < 0 || pct > 100) return notify('Revenue share must be between 0 and 100');
    const { error: e } = await supabase
      .from('doctor_profiles')
      .update({ verification_status: status, verification_note: note.trim() || null, revenue_share_pct: pct })
      .eq('id', id);
    if (e) return notify('Could not update', e.message);
    notify('Saved');
    router.back();
  }

  return (
    <Screen>
      <H1>Dr. {profile.full_name}</H1>
      <Badge label={doctor.verification_status} tone={statusTone(doctor.verification_status)} />
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Small>Specialisation</Small>
          <P>{doctor.specialization || '—'}</P>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Small>Qualifications</Small>
          <P>{doctor.qualifications || '—'}</P>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Small>Registration no.</Small>
          <P style={{ fontWeight: '700' }}>{doctor.registration_no || '—'}</P>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Small>Experience</Small>
          <P>{doctor.years_experience} years</P>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Small>Phone / city</Small>
          <P>
            {priv?.phone || '—'} / {priv?.city || '—'}
          </P>
        </Row>
        {doctor.bio ? <P muted>{doctor.bio}</P> : null}
      </Card>
      <Small>Check the registration number with the State Medical Council / NMC register before approving.</Small>
      <Card>
        <Field label="Revenue share for this doctor (%)" value={share} onChangeText={setShare} keyboardType="decimal-pad" />
        <Field label="Note to doctor" value={note} onChangeText={setNote} multiline />
        <Row>
          <Button title="Approve" onPress={() => decide('approved')} />
          <Button title="Reject" variant="danger" onPress={() => decide('rejected')} />
          {doctor.verification_status !== 'pending' ? <Button title="Back to pending" variant="ghost" onPress={() => decide('pending')} /> : null}
        </Row>
      </Card>
    </Screen>
  );
}
