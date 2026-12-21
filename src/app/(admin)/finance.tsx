import { useState } from 'react';
import { Badge, Button, Card, Chip, confirm, ErrorBox, Field, H2, Loading, notify, P, Row, Screen, Small, statusTone, useLoad } from '../../components/ui';
import { amount, dateTime, money } from '../../lib/format';
import { fetchNames } from '../../lib/people';
import { must, supabase } from '../../lib/supabase';
import type { Order } from '../../lib/types';

type Payout = { id: string; doctor_id: string; amount: number; reference: string; paid_at: string };

export default function Finance() {
  const [view, setView] = useState<'orders' | 'payouts'>('orders');

  const { data, error, loading, reload } = useLoad(async () => {
    const [orders, payouts] = await Promise.all([
      supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(300),
      supabase.from('payouts').select('*').order('paid_at', { ascending: false }),
    ]);
    const o = must(orders) as Order[];
    const p = must(payouts) as Payout[];
    const names = await fetchNames([...o.map((x) => x.user_id), ...o.map((x) => x.doctor_id), ...p.map((x) => x.doctor_id)]);
    // Balance per doctor = share of paid orders - payouts.
    const balances = new Map<string, { earned: number; paid: number }>();
    o.filter((x) => x.status === 'paid' && x.doctor_id).forEach((x) => {
      const b = balances.get(x.doctor_id!) ?? { earned: 0, paid: 0 };
      b.earned += Number(x.doctor_share);
      balances.set(x.doctor_id!, b);
    });
    p.forEach((x) => {
      const b = balances.get(x.doctor_id) ?? { earned: 0, paid: 0 };
      b.paid += Number(x.amount);
      balances.set(x.doctor_id, b);
    });
    return { orders: o, payouts: p, names, balances };
  });

  async function refund(o: Order) {
    if (!(await confirm('Mark as refunded?', `Refund ${money(o.amount, o.currency)} in the payment gateway first. This removes the client's access to "${o.title}".`))) return;
    const { error: e } = await supabase.rpc('refund_order', { p_order: o.id });
    if (e) return notify('Could not refund', e.message);
    reload();
  }

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Row>
        <Chip label="Orders" active={view === 'orders'} onPress={() => setView('orders')} />
        <Chip label="Provider payouts" active={view === 'payouts'} onPress={() => setView('payouts')} />
      </Row>
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}

      {data && view === 'orders'
        ? data.orders.map((o) => (
            <Card key={o.id}>
              <Row style={{ justifyContent: 'space-between' }}>
                <P style={{ fontWeight: '700', flexShrink: 1 }}>{o.title || o.item_type}</P>
                <Badge label={o.status} tone={statusTone(o.status)} />
              </Row>
              <Small>
                {data.names.get(o.user_id) || 'Client'} · {dateTime(o.created_at)} · {o.payment_provider ?? 'awaiting payment'}
              </Small>
              <Row style={{ justifyContent: 'space-between' }}>
                <Small>
                  Doctor {amount(o.doctor_share)} · Platform {amount(o.platform_fee)}
                </Small>
                <P style={{ fontWeight: '800' }}>{money(o.amount, o.currency)}</P>
              </Row>
              {o.status === 'paid' && Number(o.amount) > 0 ? <Button title="Mark refunded" small variant="ghost" onPress={() => refund(o)} style={{ alignSelf: 'flex-start' }} /> : null}
            </Card>
          ))
        : null}

      {data && view === 'payouts' ? (
        <>
          <H2>Balances</H2>
          {[...data.balances.entries()].map(([doctorId, b]) => (
            <PayoutRow key={doctorId} doctorId={doctorId} name={data.names.get(doctorId) ?? ''} earned={b.earned} paid={b.paid} onDone={reload} />
          ))}
          {!data.balances.size ? <Small>No doctor earnings yet.</Small> : null}
          <H2>Payout history</H2>
          {data.payouts.map((p) => (
            <Card key={p.id}>
              <Row style={{ justifyContent: 'space-between' }}>
                <P>Dr. {data.names.get(p.doctor_id)}</P>
                <P style={{ fontWeight: '700' }}>{amount(p.amount)}</P>
              </Row>
              <Small>
                {dateTime(p.paid_at)} {p.reference ? `· Ref ${p.reference}` : ''}
              </Small>
            </Card>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

function PayoutRow({ doctorId, name, earned, paid, onDone }: { doctorId: string; name: string; earned: number; paid: number; onDone: () => void }) {
  const [amt, setAmt] = useState('');
  const [ref, setRef] = useState('');
  const balance = Math.round((earned - paid) * 100) / 100;

  async function record() {
    const n = Number(amt);
    if (!(n > 0)) return notify('Enter an amount');
    const { error } = await supabase.from('payouts').insert({ doctor_id: doctorId, amount: n, reference: ref.trim() });
    if (error) return notify('Could not record payout', error.message);
    setAmt('');
    setRef('');
    onDone();
  }

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <P style={{ fontWeight: '700' }}>Dr. {name}</P>
        <P style={{ fontWeight: '800' }}>{amount(balance)} due</P>
      </Row>
      <Small>
        Earned {amount(earned)} · Paid {amount(paid)}
      </Small>
      <Row>
        <Field label="Amount paid" value={amt} onChangeText={setAmt} keyboardType="decimal-pad" style={{ width: 120 }} />
        <Field label="Bank ref / UTR" value={ref} onChangeText={setRef} style={{ width: 160 }} />
      </Row>
      <Button title="Record payout" small variant="secondary" onPress={record} style={{ alignSelf: 'flex-start' }} />
    </Card>
  );
}
