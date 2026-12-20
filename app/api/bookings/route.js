import { handle, requireUser, readJson, HttpError } from '@/lib/auth';
import { validateBooking } from '@/lib/validate';
import { checkAvailability } from '@/lib/availability';
import { expireHolds } from '@/lib/expire';
import { upsertEvent } from '@/lib/gcal';
import { audit } from '@/lib/audit';
import { BOOKING_SELECT, flatten } from '@/lib/bookings';
import { HOLD_HOURS } from '@/lib/config';
import { checkOneNightLimit } from '@/lib/limits';
import { loadPricing, upsertCustomer } from '@/lib/pricingStore';
import { computeQuote, commissionFor } from '@/lib/pricing';
import { formatRM } from '@/lib/dates';
import { sendAdminEmail, bookingEmail } from '@/lib/notify';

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

  // Harga: kira harga sistem & minimum, kunci booking fee, kira komisen
  const pricing = await loadPricing(sb, row.check_in, row.check_out);
  const quote = computeQuote({ checkIn: row.check_in, checkOut: row.check_out, pax: row.pax, purpose: row.purpose, ...pricing });
  const total = row.total_price === null ? quote.systemPrice : row.total_price;
  if (total < quote.minPrice) {
    throw new HttpError(
      400,
      `Harga terlalu rendah. Harga minimum untuk ${quote.nightCount} malam ialah ${formatRM(quote.minPrice)}.`
    );
  }
  const commission = commissionFor(total, quote.systemPrice, pricing.settings);
  const customerId = await upsertCustomer(sb, row.customer_name, row.customer_phone);

  const now = new Date();
  const { data, error } = await sb
    .from('bookings')
    .insert({
      ...row,
      total_price: total,
      booking_fee: quote.bookingFee,
      customer_id: customerId,
      system_price: quote.systemPrice,
      min_price: quote.minPrice,
      pax_charge: quote.paxCharge,
      price_breakdown: { groups: quote.groups, paxExtra: quote.paxExtra },
      commission_rate: commission.rate,
      commission_amount: commission.amount,
      agent_id: profile.id,
      status: 'HOLD',
      hold_expires_at: new Date(now.getTime() + HOLD_HOURS * 3600 * 1000).toISOString(),
    })
    .select(BOOKING_SELECT)
    .single();

  if (error) {
    if (error.code === '23P01') {
      throw new HttpError(409, 'Tarikh ini baru sahaja diambil oleh tempahan lain. Sila pilih tarikh lain.');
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
    warning = 'Tempahan disimpan, tetapi gagal masuk Google Calendar. Admin akan semak.';
  }

  await audit(sb, {
    bookingId: booking.id,
    actorId: profile.id,
    action: 'CREATE',
    details: { check_in: row.check_in, check_out: row.check_out, customer: row.customer_name, harga: total, harga_sistem: quote.systemPrice, komisen: `${commission.rate}%` },
  });

  // Email peringatan kepada admin (tidak menggagalkan tempahan jika gagal)
  await sendAdminEmail(bookingEmail(booking, 'NEW'));

  return Response.json({ booking, warning }, { status: 201 });
});
