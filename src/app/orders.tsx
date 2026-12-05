import { Badge, Card, Empty, ErrorBox, Loading, P, Row, Screen, Small, statusTone, useLoad } from '../components/ui';
import { useAuth } from '../lib/auth';
import { dateTime, money } from '../lib/format';
import { must, supabase } from '../lib/supabase';
import type { Order } from '../lib/types';

export default function Orders() {
  const { session } = useAuth();
  const { data, error, loading, reload } = useLoad(
    async () => must(await supabase.from('orders').select('*').eq('user_id', session!.user.id).order('created_at', { ascending: false })) as Order[],
    [session?.user.id],
  );
  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}
      {data && !data.length ? <Empty title="No orders yet" /> : null}
      {data?.map((o) => (
        <Card key={o.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <P style={{ fontWeight: '700', flexShrink: 1 }}>{o.title || o.item_type}</P>
            <Badge label={o.status} tone={statusTone(o.status)} />
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Small>
              {dateTime(o.created_at)} · {o.item_type}
              {o.payment_provider === 'test' ? ' · test payment' : ''}
            </Small>
            <P style={{ fontWeight: '700' }}>{money(o.amount, o.currency)}</P>
          </Row>
          <Small>Order {o.id.slice(0, 8).toUpperCase()}</Small>
        </Card>
      ))}
    </Screen>
  );
}
