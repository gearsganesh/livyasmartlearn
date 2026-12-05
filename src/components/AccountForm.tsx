import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { Button, Card, Field, H2, notify, Small } from './ui';

export function AccountForm() {
  const { session, profile, refresh } = useAuth();
  const uid = session?.user.id;
  const [name, setName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');

  useEffect(() => {
    if (!uid) return;
    supabase
      .from('profile_private')
      .select('phone, city')
      .eq('id', uid)
      .maybeSingle()
      .then(({ data }) => {
        setPhone(data?.phone ?? '');
        setCity(data?.city ?? '');
      });
  }, [uid]);

  async function save() {
    const a = await supabase.from('profiles').update({ full_name: name.trim() }).eq('id', uid!);
    const b = await supabase.from('profile_private').upsert({ id: uid!, phone: phone.trim(), city: city.trim() });
    const err = a.error ?? b.error;
    if (err) return notify('Could not save', err.message);
    await refresh();
    notify('Saved');
  }

  return (
    <Card>
      <H2>Your details</H2>
      <Small>{session?.user.email}</Small>
      <Field label="Full name" value={name} onChangeText={setName} />
      <Field label="Mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field label="City" value={city} onChangeText={setCity} />
      <Button title="Save" onPress={save} />
    </Card>
  );
}
