import { getAdmin } from '@/lib/supabaseAdmin';
import { expireHolds } from '@/lib/expire';

export const dynamic = 'force-dynamic';

// Dipanggil oleh Supabase pg_cron setiap 10 minit
async function run(req) {
  const secret = req.headers.get('x-cron-secret') || new URL(req.url).searchParams.get('secret');
  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const expired = await expireHolds(getAdmin());
    return Response.json({ ok: true, expired, at: new Date().toISOString() });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false, error: 'Gagal' }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
