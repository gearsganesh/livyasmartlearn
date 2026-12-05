import { Redirect } from 'expo-router';
import { Button, Empty, Loading, Screen } from '../components/ui';
import { homeFor, useAuth } from '../lib/auth';

export default function Index() {
  const { loading, session, profile, signOut, refresh } = useAuth();
  if (loading) return <Loading />;
  if (!session) return <Redirect href="/(auth)/sign-in" />;
  if (!profile)
    return (
      <Screen>
        <Empty
          title="Account not set up"
          text="We could not load your profile. If this is a new installation, run supabase/migrations/0001_init.sql in the Supabase SQL Editor."
          action={
            <>
              <Button title="Try again" onPress={refresh} />
              <Button title="Sign out" variant="ghost" onPress={signOut} />
            </>
          }
        />
      </Screen>
    );
  return <Redirect href={homeFor(profile.role)} />;
}
