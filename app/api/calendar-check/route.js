import { handle, requireUser } from '@/lib/auth';
import { listEvents, gcalEnabled } from '@/lib/gcal';
import { todayMY, addDays } from '@/lib/dates';

export const dynamic = 'force-dynamic';

// GET /api/calendar-check (admin) -> senarai event Google Calendar 60 hari akan datang
export const GET = handle(async (req) => {
  await requireUser(req, { admin: true });
  if (!gcalEnabled()) return Response.json({ enabled: false, events: [] });
  const from = todayMY();
  const events = await listEvents(from, addDays(from, 60));
  return Response.json({
    enabled: true,
    events: events.map((e) => ({
      summary: e.summary || '(tiada tajuk)',
      start: e.start,
      end: e.end,
      transparency: e.transparency || 'opaque',
      fromSystem: Boolean(e.extendedProperties?.private?.bookingId),
    })),
  });
});
