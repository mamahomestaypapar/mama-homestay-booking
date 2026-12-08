import { handle, requireUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const GET = handle(async (req) => {
  const { profile } = await requireUser(req);
  return Response.json({ profile });
});
