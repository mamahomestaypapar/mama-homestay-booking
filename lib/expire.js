import { deleteEvent } from './gcal';
import { audit } from './audit';

// Tukar HOLD yang dah lepas masa kepada EXPIRED dan buang dari Google Calendar
export async function expireHolds(sb) {
  const nowIso = new Date().toISOString();
  const { data, error } = await sb
    .from('bookings')
    .update({ status: 'EXPIRED', updated_at: nowIso })
    .eq('status', 'HOLD')
    .lt('hold_expires_at', nowIso)
    .select('id, gcal_event_id, check_in, check_out, customer_name');
  if (error) throw error;

  for (const b of data || []) {
    try {
      await deleteEvent(b.gcal_event_id);
      await sb.from('bookings').update({ gcal_event_id: null }).eq('id', b.id);
    } catch (e) {
      console.error('Gagal padam event Google Calendar', b.id, e);
    }
    await audit(sb, {
      bookingId: b.id,
      action: 'EXPIRE',
      details: { sebab: 'Tiada booking fee dalam tempoh HOLD', check_in: b.check_in, check_out: b.check_out },
    });
  }
  return (data || []).length;
}
