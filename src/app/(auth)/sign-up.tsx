import { Link, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { colors } from '../../components/theme';
import { Button, Card, Chip, Field, notify, P, Row, Screen, Small } from '../../components/ui';
import { supabase } from '../../lib/supabase';
import { Brand } from '../../components/Brand';

export default function SignUp() {
  const [role, setRole] = useState<'client' | 'doctor'>('client');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function signUp() {
    if (password.length < 8) return notify('Password too short', 'Use at least 8 characters.');
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim(), phone: phone.trim(), role } },
    });
    if (error) return notify('Could not sign up', error.message);
    if (!data.session) {
      notify('Confirm your email', 'We sent a confirmation link to your email. Open it, then sign in.');
      router.replace('/(auth)/sign-in');
    }
    // With a session, the root gate sends the user to their home screen.
  }

  return (
    <Screen edges={['top']}>
      <View style={{ maxWidth: 440, width: '100%', alignSelf: 'center', gap: 12 }}>
        <Brand />
        <Card>
          <Small>I am joining as</Small>
          <Row>
            <Chip label="Learner / Client" active={role === 'client'} onPress={() => setRole('client')} />
            <Chip label="Doctor / Educator" active={role === 'doctor'} onPress={() => setRole('doctor')} />
          </Row>
          {role === 'doctor' ? (
            <Small style={{ color: colors.primaryDark }}>
              Doctor accounts are verified by our team before your courses, classes and consultations go live.
            </Small>
          ) : null}
          <View style={{ height: 8 }} />
          <Field label={role === 'doctor' ? 'Full name (as registered)' : 'Full name'} value={fullName} onChangeText={setFullName} autoComplete="name" />
          <Field label="Mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry hint="At least 8 characters" autoComplete="new-password" />
          <Button title="Create account" onPress={signUp} disabled={!fullName || !email || !password} />
        </Card>
        <P muted style={{ textAlign: 'center' }}>
          Already have an account?{' '}
          <Link href="/(auth)/sign-in" style={{ color: colors.primary, fontWeight: '700' }}>
            Sign in
          </Link>
        </P>
      </View>
    </Screen>
  );
}
