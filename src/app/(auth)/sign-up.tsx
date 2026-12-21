import { Link, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AuthShell } from '../../components/AuthShell';
import { colors } from '../../components/theme';
import { Button, Field, notify, P, Small } from '../../components/ui';
import { supabase } from '../../lib/supabase';

export default function SignUp() {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function signUp() {
    if (password.length < 8) return notify('Password too short', 'Use at least 8 characters.');
    // Every new account is a client. An admin upgrades it to provider or admin later (Admin → Users).
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim(), phone: phone.trim() } },
    });
    if (error) return notify('Could not sign up', error.message);
    if (!data.session) {
      notify('Confirm your email', 'We sent a confirmation link to your email. Open it, then sign in.');
      router.replace('/(auth)/sign-in');
    }
    // With a session, the root gate sends the user to their portal.
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start learning from verified health experts in minutes."
      footer={
        <P muted style={{ textAlign: 'center' }}>
          Already have an account?{' '}
          <Link href="/(auth)/sign-in" style={{ color: colors.primary, fontWeight: '700' }}>
            Sign in
          </Link>
        </P>
      }
    >
      <View>
        <Field label="Full name" value={fullName} onChangeText={setFullName} autoComplete="name" />
        <Field label="Mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry hint="At least 8 characters" autoComplete="new-password" />
      </View>
      <Button title="Create account" onPress={signUp} disabled={!fullName || !email || !password} />
      <View style={{ backgroundColor: colors.primarySoft, borderRadius: 10, padding: 12 }}>
        <Small style={{ color: colors.primaryDark }}>
          You join as a client. Want to teach on LivyaSmart? After you sign up, ask our team to upgrade your account to a provider.
        </Small>
      </View>
    </AuthShell>
  );
}
