import { handle, requireUser, readJson, HttpError } from '@/lib/auth';
import { isYmd } from '@/lib/dates';
import { audit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

// POST /api/special-dates (admin) { name, startDate, endDate, price }
export const POST = handle(async (req) => {
  const { sb, profile } = await requireUser(req, { admin: true });
  const b = await readJson(req);
  const name = String(b.name || '').trim();
  const price = Number(b.price);
  if (name.length < 2) throw new HttpError(400, 'Sila isi nama tarikh khas.');
  if (!isYmd(b.startDate) || !isYmd(b.endDate)) throw new HttpError(400, 'Sila pilih tarikh mula dan tamat.');
  if (b.endDate < b.startDate) throw new HttpError(400, 'Tarikh tamat mesti selepas tarikh mula.');
  if (!(price >= 0)) throw new HttpError(400, 'Harga tidak sah.');

  const { data, error } = await sb
    .from('special_dates')
    .insert({ name: name.slice(0, 120), start_date: b.startDate, end_date: b.endDate, price })
    .select('*')
    .single();
  if (error) throw error;
  await audit(sb, { actorId: profile.id, action: 'SPECIAL_DATE_ADD', details: { name, mula: b.startDate, tamat: b.endDate, harga: price } });
  return Response.json({ specialDate: data }, { status: 201 });
});

// DELETE /api/special-dates?id=123 (admin)
export const DELETE = handle(async (req) => {
  const { sb, profile } = await requireUser(req, { admin: true });
  const id = Number(new URL(req.url).searchParams.get('id'));
  if (!id) throw new HttpError(400, 'ID tidak sah.');
  const { data, error } = await sb.from('special_dates').delete().eq('id', id).select('*').maybeSingle();
  if (error) throw error;
  if (data) await audit(sb, { actorId: profile.id, action: 'SPECIAL_DATE_DELETE', details: { name: data.name, mula: data.start_date, tamat: data.end_date } });
  return Response.json({ ok: true });
});
