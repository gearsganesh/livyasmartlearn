import { router } from 'expo-router';
import { AccountForm } from '../../components/AccountForm';
import { Badge, Button, Card, P, Screen } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { ROLE_LABEL } from '../../lib/types';

export default function Account() {
  const { profile, signOut } = useAuth();
  const isStaff = profile?.role === 'staff' || profile?.role === 'admin';
  return (
    <Screen>
      <Card>
        <P style={{ fontWeight: '800', fontSize: 18 }}>{profile?.full_name || 'Your account'}</P>
        <Badge label={profile ? ROLE_LABEL[profile.role] : ''} tone="info" />
      </Card>
      {isStaff ? <Button title="Open admin console" onPress={() => router.navigate('/(admin)')} /> : null}
      {profile?.role === 'doctor' ? <Button title="Back to provider dashboard" onPress={() => router.navigate('/(doctor)')} /> : null}
      <AccountForm />
      <Button title="My orders" variant="secondary" onPress={() => router.push('/orders')} />
      <Button title="Sign out" variant="ghost" onPress={signOut} />
    </Screen>
  );
}
