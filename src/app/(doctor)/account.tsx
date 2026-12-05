import { router } from 'expo-router';
import { AccountForm } from '../../components/AccountForm';
import { Badge, Button, Card, P, Row, Screen, statusTone } from '../../components/ui';
import { useAuth } from '../../lib/auth';

export default function DoctorAccount() {
  const { session, profile, doctor, signOut } = useAuth();
  return (
    <Screen>
      <Card>
        <P style={{ fontWeight: '800', fontSize: 18 }}>Dr. {profile?.full_name}</P>
        <Row>
          <Badge label="doctor" tone="info" />
          {doctor ? <Badge label={doctor.verification_status} tone={statusTone(doctor.verification_status)} /> : null}
        </Row>
      </Card>
      <Button title="Edit doctor profile" onPress={() => router.push('/studio/profile')} />
      <Button title="View my public page" variant="secondary" onPress={() => router.push(`/doctor/${session?.user.id}`)} />
      <AccountForm />
      <Button title="Sign out" variant="ghost" onPress={signOut} />
    </Screen>
  );
}
