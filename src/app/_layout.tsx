import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '../components/theme';
import { Loading } from '../components/ui';
import { AuthProvider, homeFor, useAuth } from '../lib/auth';

const ROLE_GROUPS = { '(client)': ['client', 'doctor', 'staff', 'admin'], '(doctor)': ['doctor'], '(admin)': ['staff', 'admin'] } as const;

function Gate() {
  const { loading, session, profile } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const top = segments[0] as string | undefined;
    const inAuth = top === '(auth)';
    if (!session) {
      if (!inAuth) router.replace('/(auth)/sign-in');
      return;
    }
    if (!profile) return;
    const home = homeFor(profile.role);
    if (inAuth || !top) {
      router.replace(home);
      return;
    }
    const allowed = ROLE_GROUPS[top as keyof typeof ROLE_GROUPS] as readonly string[] | undefined;
    if (allowed && !allowed.includes(profile.role)) router.replace(home);
  }, [loading, session, profile, segments, router]);

  if (loading) return <Loading />;

  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primaryDark,
        headerStyle: { backgroundColor: '#fff' },
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(client)" options={{ headerShown: false }} />
      <Stack.Screen name="(doctor)" options={{ headerShown: false }} />
      <Stack.Screen name="(admin)" options={{ headerShown: false }} />
      <Stack.Screen name="course/[id]" options={{ title: 'Course' }} />
      <Stack.Screen name="learn/[id]" options={{ title: 'Learn' }} />
      <Stack.Screen name="batch/[id]" options={{ title: 'Offline class' }} />
      <Stack.Screen name="doctor/[id]" options={{ title: 'Provider' }} />
      <Stack.Screen name="consultation/[id]" options={{ title: '1:1 assessment' }} />
      <Stack.Screen name="orders" options={{ title: 'My orders' }} />
      <Stack.Screen name="studio/profile" options={{ title: 'Provider profile' }} />
      <Stack.Screen name="studio/course/[id]" options={{ title: 'Course builder' }} />
      <Stack.Screen name="studio/batch/[id]" options={{ title: 'Offline class' }} />
      <Stack.Screen name="admin/doctor/[id]" options={{ title: 'Review provider' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Gate />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
