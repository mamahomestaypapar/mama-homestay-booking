import { handle, requireUser, readJson, HttpError } from '@/lib/auth';
import { validateBooking } from '@/lib/validate';
import { checkAvailability } from '@/lib/availability';
import { expireHolds } from '@/lib/expire';
import { upsertEvent } from '@/lib/gcal';
import { audit } from '@/lib/audit';
import { BOOKING_SELECT, flatten } from '@/lib/bookings';
import { HOLD_HOURS } from '@/lib/config';
import { checkOneNightLimit } from '@/lib/limits';

export const dynamic = 'force-dynamic';

// GET /api/bookings?scope=all&status=HOLD
// Agent: booking sendiri sahaja. Admin + scope=all: semua booking.
export const GET = handle(async (req) => {
  const { profile, sb } = await requireUser(req);
  const params = new URL(req.url).searchParams;
  const scope = params.get('scope');
  const status = params.get('status');

  await expireHolds(sb);

  let q = sb.from('bookings').select(BOOKING_SELECT).order('created_at', { ascending: false }).limit(300);
  if (!(scope === 'all' && profile.role === 'admin')) q = q.eq('agent_id', profile.id);
  if (status && ['HOLD', 'CONFIRMED', 'EXPIRED', 'CANCELLED'].includes(status)) q = q.eq('status', status);

  const { data, error } = await q;
  if (error) throw error;
  return Response.json({ bookings: (data || []).map(flatten) });
});

// POST /api/bookings  -> cipta booking baru (status HOLD)
export const POST = handle(async (req) => {
  const { profile, sb } = await requireUser(req);
  const row = validateBooking(await readJson(req));

  const limit = await checkOneNightLimit(sb, profile, row.check_in, row.check_out);
  if (limit) throw new HttpError(409, limit.message, { limit });

  await expireHolds(sb);
  const avail = await checkAvailability(sb, row.check_in, row.check_out);
  if (!avail.available) {
    throw new HttpError(409, 'Tarikh tidak tersedia.', {
      conflicts: avail.conflicts,
      suggestions: avail.suggestions,
    });
  }

  const now = new Date();
  const { data, error } = await sb
    .from('bookings')
    .insert({
      ...row,
      agent_id: profile.id,
      status: 'HOLD',
      hold_expires_at: new Date(now.getTime() + HOLD_HOURS * 3600 * 1000).toISOString(),
    })
    .select(BOOKING_SELECT)
    .single();

  if (error) {
    if (error.code === '23P01') {
      throw new HttpError(409, 'Tarikh ini baru sahaja diambil oleh booking lain. Sila pilih tarikh lain.');
    }
    throw error;
  }

  const booking = flatten(data);
  let warning = null;
  try {
    const eventId = await upsertEvent(booking);
    if (eventId) {
      await sb.from('bookings').update({ gcal_event_id: eventId }).eq('id', booking.id);
      booking.gcal_event_id = eventId;
    }
  } catch (e) {
    console.error('Google Calendar gagal', e);
    warning = 'Booking disimpan, tetapi gagal masuk Google Calendar. Admin akan semak.';
  }

  await audit(sb, {
    bookingId: booking.id,
    actorId: profile.id,
    action: 'CREATE',
    details: { check_in: row.check_in, check_out: row.check_out, customer: row.customer_name, harga: row.total_price, fee: row.booking_fee },
  });

  return Response.json({ booking, warning }, { status: 201 });
});
