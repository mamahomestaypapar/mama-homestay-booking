import { handle, requireUser, readJson, HttpError } from '@/lib/auth';
import { upsertEvent } from '@/lib/gcal';
import { audit } from '@/lib/audit';
import { STATUS_LABEL } from '@/lib/config';
import { BOOKING_SELECT, flatten, getBooking } from '@/lib/bookings';

export const dynamic = 'force-dynamic';

// POST /api/bookings/:id/confirm  (admin) -> booking fee diterima
export const POST = handle(async (req, { params }) => {
  const { id } = await params;
  const { profile, sb } = await requireUser(req, { admin: true });
  const body = await readJson(req);

  const existing = await getBooking(sb, id);
  if (!existing) throw new HttpError(404, 'Tempahan tidak dijumpai.');
  if (!['HOLD', 'EXPIRED'].includes(existing.status)) {
    throw new HttpError(409, `Tempahan ini sudah ${STATUS_LABEL[existing.status]}.`);
  }

  const nowIso = new Date().toISOString();
  const update = { status: 'CONFIRMED', confirmed_at: nowIso, hold_expires_at: null, updated_at: nowIso };
  if (body.bookingFee !== undefined && body.bookingFee !== '' && Number(body.bookingFee) >= 0) {
    update.booking_fee = Math.round(Number(body.bookingFee) * 100) / 100;
  }

  const { data, error } = await sb
    .from('bookings')
    .update(update)
    .eq('id', id)
    .in('status', ['HOLD', 'EXPIRED'])
    .select(BOOKING_SELECT)
    .maybeSingle();

  if (error) {
    if (error.code === '23P01') {
      throw new HttpError(409, 'Tidak boleh sahkan: tarikh ini sudah diambil tempahan lain.');
    }
    throw error;
  }
  if (!data) throw new HttpError(409, 'Status tempahan baru sahaja berubah. Muat semula halaman.');

  const booking = flatten(data);
  let warning = null;
  try {
    const eventId = await upsertEvent(booking);
    if (eventId && eventId !== booking.gcal_event_id) {
      await sb.from('bookings').update({ gcal_event_id: eventId }).eq('id', id);
      booking.gcal_event_id = eventId;
    }
  } catch (e) {
    console.error('Google Calendar gagal', e);
    warning = 'Tempahan disahkan, tetapi Google Calendar gagal dikemas kini.';
  }

  await audit(sb, {
    bookingId: id,
    actorId: profile.id,
    action: 'CONFIRM',
    details: { status_lama: existing.status, booking_fee: booking.booking_fee },
  });

  return Response.json({ booking, warning });
});
