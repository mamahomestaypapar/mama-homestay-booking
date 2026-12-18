import { handle, requireUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// GET /api/customers (admin) -> senarai customer + ringkasan booking
export const GET = handle(async (req) => {
  const { sb } = await requireUser(req, { admin: true });
  const [{ data: customers, error }, { data: bookings, error: bErr }] = await Promise.all([
    sb.from('customers').select('id, name, phone, created_at').order('created_at', { ascending: false }).limit(1000),
    sb.from('bookings').select('customer_id, check_in, status, total_price').not('customer_id', 'is', null),
  ]);
  if (error) throw error;
  if (bErr) throw bErr;

  const stats = new Map();
  for (const b of bookings || []) {
    const s = stats.get(b.customer_id) || { total: 0, confirmed: 0, spent: 0, lastStay: null };
    s.total += 1;
    if (b.status === 'CONFIRMED') {
      s.confirmed += 1;
      s.spent += Number(b.total_price) || 0;
      if (!s.lastStay || b.check_in > s.lastStay) s.lastStay = b.check_in;
    }
    stats.set(b.customer_id, s);
  }

  return Response.json({
    customers: (customers || []).map((c) => ({ ...c, ...(stats.get(c.id) || { total: 0, confirmed: 0, spent: 0, lastStay: null }) })),
  });
});
