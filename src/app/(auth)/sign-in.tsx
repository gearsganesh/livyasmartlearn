import { Link } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Brand } from '../../components/Brand';
import { colors } from '../../components/theme';
import { Button, Card, Field, notify, P, Screen } from '../../components/ui';
import { supabase } from '../../lib/supabase';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function signIn() {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) notify('Could not sign in', error.message);
  }

  async function reset() {
    if (!email.trim()) return notify('Enter your email first');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    notify(error ? 'Could not send reset email' : 'Check your inbox', error?.message ?? 'We sent you a link to reset your password.');
  }

  return (
    <Screen edges={['top']}>
      <View style={{ maxWidth: 440, width: '100%', alignSelf: 'center', gap: 12 }}>
        <Brand />
        <Card>
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" onSubmitEditing={signIn} />
          <Button title="Sign in" onPress={signIn} disabled={!email || !password} />
          <Button title="Forgot password?" variant="ghost" small onPress={reset} style={{ borderWidth: 0 }} />
        </Card>
        <P muted style={{ textAlign: 'center' }}>
          New to LivyaSmart?{' '}
          <Link href="/(auth)/sign-up" style={{ color: colors.primary, fontWeight: '700' }}>
            Create an account
          </Link>
        </P>
      </View>
    </Screen>
  );
}
