import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Badge, Button, Card, confirm, ErrorBox, H1, Loading, notify, P, Row, Screen, Small, statusTone, useLoad } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { dateTime, money, time } from '../../lib/format';
import { fetchNames } from '../../lib/people';
import { buy } from '../../lib/purchase';
import { must, supabase } from '../../lib/supabase';
import type { Batch } from '../../lib/types';

export default function BatchDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const uid = session?.user.id;

  const { data, error, reload } = useLoad(async () => {
    const batch = must(await supabase.from('offline_batches').select('*').eq('id', id).single()) as Batch;
    const reg = must(
      await supabase.from('batch_registrations').select('id, status').eq('batch_id', id).eq('user_id', uid!).maybeSingle(),
    ) as { id: string; status: string } | null;
    const names = await fetchNames([batch.doctor_id]);
    return { batch, reg, doctorName: names.get(batch.doctor_id) ?? '' };
  }, [id, uid]);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Loading />;
  const { batch, reg, doctorName } = data;
  const active = reg && reg.status !== 'cancelled';
  const upcoming = new Date(batch.starts_at).getTime() > Date.now();

  async function register() {
    const order = await buy('batch', batch.id, batch.title, batch.price, batch.currency);
    if (order) reload();
  }

  async function cancel() {
    if (!reg) return;
    if (!(await confirm('Cancel registration?', 'Your seat will be released. For refunds, our team will contact you.'))) return;
    const { error: e } = await supabase.rpc('cancel_booking', { p_kind: 'batch', p_id: reg.id });
    if (e) return notify('Could not cancel', e.message);
    reload();
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: batch.title }} />
      <H1>{batch.title}</H1>
      <Card onPress={() => router.push(`/doctor/${batch.doctor_id}`)}>
        <Small>Conducted by</Small>
        <P style={{ fontWeight: '700' }}>Dr. {doctorName}</P>
      </Card>
      <Card>
        <P style={{ fontWeight: '700' }}>
          {dateTime(batch.starts_at)} – {time(batch.ends_at)}
        </P>
        <P>
          {batch.venue}
          {batch.address ? `, ${batch.address}` : ''}
          {batch.city ? `, ${batch.city}` : ''}
        </P>
        <Small>{batch.capacity} seats</Small>
      </Card>
      {batch.description ? <P>{batch.description}</P> : null}
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <P style={{ fontSize: 22, fontWeight: '800' }}>{money(batch.price, batch.currency)}</P>
          {reg ? <Badge label={reg.status} tone={statusTone(reg.status)} /> : null}
        </Row>
        {active ? (
          upcoming && reg?.status === 'registered' ? <Button title="Cancel registration" variant="danger" onPress={cancel} /> : null
        ) : upcoming && batch.status === 'published' ? (
          <Button title="Register" onPress={register} />
        ) : (
          <Small>Registration is closed.</Small>
        )}
      </Card>
    </Screen>
  );
}
