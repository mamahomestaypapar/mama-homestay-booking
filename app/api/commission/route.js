import { handle, requireUser, HttpError } from '@/lib/auth';
import { addMonths, todayMY } from '@/lib/dates';
import { loadPricing } from '@/lib/pricingStore';
import { computeQuote, commissionFor } from '@/lib/pricing';
import { expireHolds } from '@/lib/expire';

export const dynamic = 'force-dynamic';

// GET /api/commission?month=2027-01 (admin)
// Komisen dikira ikut bulan CHECK-IN. Hanya booking DISAHKAN layak dibayar;
// booking HOLD ditunjuk sebagai "belum disahkan".
export const GET = handle(async (req) => {
  const { sb } = await requireUser(req, { admin: true });
  const month = new URL(req.url).searchParams.get('month') || todayMY().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month)) throw new HttpError(400, 'Format bulan salah.');
  const from = `${month}-01`;
  const to = `${addMonths(month, 1)}-01`;

  await expireHolds(sb);

  const [{ data: bookings, error }, { data: agents, error: aErr }, pricing] = await Promise.all([
    sb
      .from('bookings')
      .select('id, agent_id, check_in, check_out, customer_name, pax, total_price, booking_fee, system_price, commission_rate, commission_amount, status')
      .in('status', ['HOLD', 'CONFIRMED'])
      .gte('check_in', from)
      .lt('check_in', to)
      .order('check_in'),
    sb.from('profiles').select('id, full_name, role, active').order('full_name'),
    loadPricing(sb, from, addMonths(month, 2) + '-01'),
  ]);
  if (error) throw error;
  if (aErr) throw aErr;

  // Booking lama (sebelum sistem harga) tiada rekod harga sistem: kira sekarang
  const rows = (bookings || []).map((b) => {
    let systemPrice = b.system_price == null ? null : Number(b.system_price);
    if (systemPrice == null) {
      systemPrice = computeQuote({ checkIn: b.check_in, checkOut: b.check_out, pax: b.pax, ...pricing }).systemPrice;
    }
    let rate = b.commission_rate == null ? null : Number(b.commission_rate);
    let amount = b.commission_amount == null ? null : Number(b.commission_amount);
    if (rate == null || amount == null) {
      const c = commissionFor(b.total_price, systemPrice, pricing.settings);
      rate = c.rate;
      amount = c.amount;
    }
    return { ...b, total_price: Number(b.total_price), system_price: systemPrice, commission_rate: rate, commission_amount: amount };
  });

  const byAgent = new Map();
  for (const a of agents || []) {
    byAgent.set(a.id, {
      agent_id: a.id,
      agent_name: a.full_name,
      role: a.role,
      active: a.active,
      confirmed: 0,
      sales: 0,
      commission: 0,
      pending: 0,
      pendingCommission: 0,
      belowSystem: 0,
      bookings: [],
    });
  }
  for (const b of rows) {
    const g = byAgent.get(b.agent_id);
    if (!g) continue;
    g.bookings.push(b);
    if (b.status === 'CONFIRMED') {
      g.confirmed += 1;
      g.sales += b.total_price;
      g.commission += b.commission_amount;
      if (b.total_price < b.system_price) g.belowSystem += 1;
    } else {
      g.pending += 1;
      g.pendingCommission += b.commission_amount;
    }
  }

  const round2 = (n) => Math.round(n * 100) / 100;
  const list = [...byAgent.values()]
    .filter((g) => g.bookings.length > 0 || (g.role === 'agent' && g.active))
    .map((g) => ({ ...g, sales: round2(g.sales), commission: round2(g.commission), pendingCommission: round2(g.pendingCommission) }))
    .sort((a, b) => b.commission - a.commission);

  const totals = list.reduce(
    (t, g) => ({ sales: round2(t.sales + g.sales), commission: round2(t.commission + g.commission), confirmed: t.confirmed + g.confirmed, pending: t.pending + g.pending }),
    { sales: 0, commission: 0, confirmed: 0, pending: 0 }
  );

  return Response.json({ month, totals, agents: list, settings: pricing.settings });
});
