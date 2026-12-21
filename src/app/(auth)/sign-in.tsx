import { Link } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { AuthShell } from '../../components/AuthShell';
import { colors } from '../../components/theme';
import { Button, Field, notify, P } from '../../components/ui';
import { supabase } from '../../lib/supabase';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function signIn() {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) notify('Could not sign in', error.message);
    // On success the root gate opens the client, provider or admin portal for this account's role.
  }

  async function reset() {
    if (!email.trim()) return notify('Enter your email first');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    notify(error ? 'Could not send reset email' : 'Check your inbox', error?.message ?? 'We sent you a link to reset your password.');
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to continue. Clients, providers and admins all sign in here; you land in your own portal."
      footer={
        <P muted style={{ textAlign: 'center' }}>
          New to LivyaSmart?{' '}
          <Link href="/(auth)/sign-up" style={{ color: colors.primary, fontWeight: '700' }}>
            Create an account
          </Link>
        </P>
      }
    >
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" onSubmitEditing={signIn} />
      <Button title="Sign in" onPress={signIn} disabled={!email || !password} />
      <Text onPress={reset} style={{ color: colors.primary, fontWeight: '700', textAlign: 'center' }}>
        Forgot password?
      </Text>
    </AuthShell>
  );
}
