import { handle, requireUser, readJson, HttpError } from '@/lib/auth';
import { getBlockedNights, checkAvailability } from '@/lib/availability';
import { expireHolds } from '@/lib/expire';
import { todayMY, addMonths } from '@/lib/dates';
import { validateDates } from '@/lib/validate';
import { checkOneNightLimit, oneNightUsage } from '@/lib/limits';
import { diffDays } from '@/lib/dates';
import { loadPricing } from '@/lib/pricingStore';

export const dynamic = 'force-dynamic';

// GET /api/availability?month=2026-12  -> malam yang penuh dalam bulan tu
export const GET = handle(async (req) => {
  const { sb } = await requireUser(req);
  const month = new URL(req.url).searchParams.get('month') || todayMY().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month)) throw new HttpError(400, 'Format bulan salah.');

  await expireHolds(sb);
  const from = `${month}-01`;
  const to = `${addMonths(month, 1)}-01`;
  const blocked = await getBlockedNights(sb, from, to);
  return Response.json({ month, blocked });
});

// POST /api/availability { checkIn, checkOut }
export const POST = handle(async (req) => {
  const { sb, profile } = await requireUser(req);
  const { checkIn, checkOut } = await readJson(req);
  validateDates(checkIn, checkOut);

  const limit = await checkOneNightLimit(sb, profile, checkIn, checkOut);
  if (limit) {
    return Response.json({ available: false, nights: 1, conflicts: [], suggestions: [], limit });
  }

  await expireHolds(sb);
  const result = await checkAvailability(sb, checkIn, checkOut);
  if (result.available && profile.role !== 'admin' && diffDays(checkIn, checkOut) === 1) {
    result.oneNight = await oneNightUsage(sb, profile.id, checkIn);
  }
  if (result.available) {
    // Data harga untuk dikira di browser (ikut pax yang agent isi)
    result.pricing = await loadPricing(sb, checkIn, checkOut);
  }
  return Response.json(result);
});
