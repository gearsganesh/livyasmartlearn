import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Badge, Button, Card, Field, notify, P, Row, Screen, Small, statusTone } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { supabase } from '../../lib/supabase';

export default function DoctorProfileEdit() {
  const { doctor, session, refresh } = useAuth();
  const [specialization, setSpecialization] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [registrationNo, setRegistrationNo] = useState('');
  const [years, setYears] = useState('0');
  const [fee, setFee] = useState('0');
  const [bio, setBio] = useState('');

  useEffect(() => {
    if (!doctor) return;
    setSpecialization(doctor.specialization);
    setQualifications(doctor.qualifications);
    setRegistrationNo(doctor.registration_no);
    setYears(String(doctor.years_experience));
    setFee(String(doctor.consultation_fee));
    setBio(doctor.bio);
  }, [doctor]);

  if (!doctor) return <Screen><P>Doctor profile not found.</P></Screen>;

  async function save() {
    const yearsN = parseInt(years, 10);
    const feeN = Number(fee);
    if (isNaN(yearsN) || yearsN < 0 || isNaN(feeN) || feeN < 0) return notify('Check the numbers', 'Experience and fee must be 0 or more.');
    const update: Record<string, unknown> = {
      specialization: specialization.trim(),
      qualifications: qualifications.trim(),
      registration_no: registrationNo.trim(),
      years_experience: yearsN,
      consultation_fee: feeN,
      bio: bio.trim(),
    };
    // Resubmit after a rejection.
    if (doctor!.verification_status === 'rejected') update.verification_status = 'pending';
    const { error } = await supabase.from('doctor_profiles').update(update).eq('id', session!.user.id);
    if (error) return notify('Could not save', error.message);
    await refresh();
    notify('Profile saved', doctor!.verification_status === 'approved' ? undefined : 'Our team will review your details.');
    router.back();
  }

  return (
    <Screen>
      <Card>
        <Row>
          <Small>Verification</Small>
          <Badge label={doctor.verification_status} tone={statusTone(doctor.verification_status)} />
        </Row>
        {doctor.verification_note ? <Small>Note from our team: {doctor.verification_note}</Small> : null}
        <Small>Revenue share: {doctor.revenue_share_pct}% of every sale</Small>
      </Card>
      <Card>
        <Field label="Specialisation" value={specialization} onChangeText={setSpecialization} placeholder="e.g. Endocrinology, Gynaecology, Physiotherapy" />
        <Field label="Qualifications" value={qualifications} onChangeText={setQualifications} placeholder="e.g. MBBS, MD (Medicine)" />
        <Field label="Medical registration number" value={registrationNo} onChangeText={setRegistrationNo} hint="State Medical Council / NMC registration, used for verification" />
        <Field label="Years of experience" value={years} onChangeText={setYears} keyboardType="number-pad" />
        <Field label="1:1 consultation fee (INR)" value={fee} onChangeText={setFee} keyboardType="decimal-pad" />
        <Field label="About you" value={bio} onChangeText={setBio} multiline />
        <Button title={doctor.verification_status === 'rejected' ? 'Save & resubmit' : 'Save'} onPress={save} />
      </Card>
    </Screen>
  );
}
