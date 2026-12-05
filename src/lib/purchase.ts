import { confirm, notify } from '../components/ui';
import { money } from './format';
import { supabase } from './supabase';
import type { Order, OrderItem } from './types';

/**
 * Buys a course, an offline-class seat or a consultation slot.
 * The price is decided by the database (purchase_item). In test mode or for free items
 * the order is paid immediately; in live mode it stays pending until the payment gateway confirms it.
 */
export async function buy(itemType: OrderItem, itemId: string, title: string, price: number, currency = 'INR'): Promise<Order | null> {
  const ok = await confirm('Confirm purchase', `${title}\n\nTotal: ${money(price, currency)}`);
  if (!ok) return null;
  const { data, error } = await supabase.rpc('purchase_item', { p_item_type: itemType, p_item_id: itemId });
  if (error) {
    notify('Could not complete', error.message);
    return null;
  }
  const order = data as Order;
  if (order.status === 'paid') {
    notify('Done!', order.payment_provider === 'test' ? 'Payment recorded (test mode).' : 'You are all set.');
  } else {
    notify('Payment pending', 'Online payment is not enabled yet. Our team will contact you to complete the payment.');
  }
  return order;
}
