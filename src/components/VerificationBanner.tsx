import { router } from 'expo-router';
import { useAuth } from '../lib/auth';
import { colors } from './theme';
import { Button, Card, P, Small } from './ui';

export function VerificationBanner() {
  const { doctor } = useAuth();
  if (!doctor || doctor.verification_status === 'approved') return null;
  const rejected = doctor.verification_status === 'rejected';
  const incomplete = !doctor.registration_no || !doctor.specialization;
  return (
    <Card style={{ backgroundColor: rejected ? colors.dangerSoft : colors.warnSoft, borderColor: 'transparent' }}>
      <P style={{ fontWeight: '800' }}>{rejected ? 'Verification needs changes' : 'Verification pending'}</P>
      <Small>
        {rejected
          ? doctor.verification_note || 'Please update your details and resubmit.'
          : incomplete
            ? 'Complete your doctor profile (specialisation and medical registration number) so our team can verify you.'
            : 'Our team is reviewing your profile. You can build courses meanwhile; publishing opens after approval.'}
      </Small>
      <Button title={incomplete || rejected ? 'Complete profile' : 'View profile'} small onPress={() => router.push('/studio/profile')} style={{ alignSelf: 'flex-start' }} />
    </Card>
  );
}
