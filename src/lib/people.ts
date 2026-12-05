import { must, supabase } from './supabase';

/** Map of profile id -> full name (profiles are publicly readable). */
export async function fetchNames(ids: (string | null | undefined)[]) {
  const unique = [...new Set(ids.filter((x): x is string => !!x))];
  if (!unique.length) return new Map<string, string>();
  const rows = must(await supabase.from('profiles').select('id, full_name').in('id', unique)) as { id: string; full_name: string }[];
  return new Map(rows.map((r) => [r.id, r.full_name]));
}

/** A consultation can be joined from 10 minutes before the start until 30 minutes after the end. */
export function canJoin(c: { starts_at: string; ends_at: string; status: string }) {
  const now = Date.now();
  return c.status === 'confirmed' && now > new Date(c.starts_at).getTime() - 10 * 60_000 && now < new Date(c.ends_at).getTime() + 30 * 60_000;
}
