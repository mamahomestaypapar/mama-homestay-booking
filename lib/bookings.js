export const BOOKING_SELECT = '*, agent:profiles!bookings_agent_id_fkey(full_name, phone)';

export function flatten(b) {
  if (!b) return b;
  const { agent, ...rest } = b;
  return { ...rest, agent_name: agent?.full_name || null, agent_phone: agent?.phone || null };
}

export async function getBooking(sb, id) {
  const { data, error } = await sb.from('bookings').select(BOOKING_SELECT).eq('id', id).maybeSingle();
  if (error) throw error;
  return flatten(data);
}
