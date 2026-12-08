import { handle, requireUser, HttpError } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// GET /api/audit?bookingId=...  (admin)
export const GET = handle(async (req) => {
  const { sb } = await requireUser(req, { admin: true });
  const bookingId = new URL(req.url).searchParams.get('bookingId');

  let q = sb
    .from('audit_logs')
    .select('id, booking_id, action, details, created_at, actor:profiles!audit_logs_actor_id_fkey(full_name)')
    .order('created_at', { ascending: bookingId ? true : false })
    .limit(200);
  if (bookingId) q = q.eq('booking_id', bookingId);

  const { data, error } = await q;
  if (error) throw new HttpError(500, error.message);
  return Response.json({
    logs: (data || []).map(({ actor, ...l }) => ({ ...l, actor_name: actor?.full_name || 'Sistem' })),
  });
});
