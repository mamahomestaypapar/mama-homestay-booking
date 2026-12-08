import { handle, requireUser, readJson, HttpError } from '@/lib/auth';
import { deleteEvent } from '@/lib/gcal';
import { audit } from '@/lib/audit';
import { BOOKING_SELECT, flatten, getBooking } from '@/lib/bookings';

export const dynamic = 'force-dynamic';

// POST /api/bookings/:id/cancel
// Admin: batal mana-mana booking aktif. Agent: batal HOLD sendiri sahaja.
export const POST = handle(async (req, { params }) => {
  const { id } = await params;
  const { profile, sb } = await requireUser(req);
  const { reason } = await readJson(req);

  const existing = await getBooking(sb, id);
  if (!existing) throw new HttpError(404, 'Booking tidak dijumpai.');

  const isAdmin = profile.role === 'admin';
  if (!isAdmin && (existing.agent_id !== profile.id || existing.status !== 'HOLD')) {
    throw new HttpError(403, 'Agent hanya boleh batal booking HOLD sendiri. Hubungi admin.');
  }
  if (!['HOLD', 'CONFIRMED'].includes(existing.status)) {
    throw new HttpError(409, `Booking ini sudah ${existing.status}.`);
  }

  const { data, error } = await sb
    .from('bookings')
    .update({ status: 'CANCELLED', updated_at: new Date().toISOString() })
    .eq('id', id)
    .in('status', ['HOLD', 'CONFIRMED'])
    .select(BOOKING_SELECT)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(409, 'Status booking baru berubah. Muat semula page.');

  let warning = null;
  try {
    await deleteEvent(existing.gcal_event_id);
    await sb.from('bookings').update({ gcal_event_id: null }).eq('id', id);
  } catch (e) {
    console.error('Google Calendar gagal', e);
    warning = 'Booking dibatalkan, tetapi event Google Calendar gagal dipadam. Padam manual.';
  }

  await audit(sb, {
    bookingId: id,
    actorId: profile.id,
    action: 'CANCEL',
    details: { status_lama: existing.status, sebab: String(reason || '').slice(0, 300) || null },
  });

  return Response.json({ booking: flatten(data), warning });
});
