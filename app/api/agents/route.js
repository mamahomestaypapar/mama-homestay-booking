import { handle, requireUser, readJson, HttpError } from '@/lib/auth';
import { audit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

// GET /api/agents  (admin) -> senarai semua akaun
export const GET = handle(async (req) => {
  const { sb } = await requireUser(req, { admin: true });
  const { data, error } = await sb.from('profiles').select('*').order('created_at', { ascending: true });
  if (error) throw error;
  return Response.json({ agents: data || [] });
});

// POST /api/agents  (admin) -> cipta akaun agent baru
export const POST = handle(async (req) => {
  const { sb, profile } = await requireUser(req, { admin: true });
  const body = await readJson(req);
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const fullName = String(body.fullName || '').trim();
  const phone = String(body.phone || '').trim();

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Email tidak sah.');
  if (password.length < 8) throw new HttpError(400, 'Kata laluan minimum 8 aksara.');
  if (fullName.length < 2) throw new HttpError(400, 'Sila isi nama ejen.');

  const { data, error } = await sb.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, phone },
  });
  if (error) {
    const msg = /already/i.test(error.message) ? 'Email ini sudah didaftarkan.' : error.message;
    throw new HttpError(400, msg);
  }

  const { data: agent, error: pErr } = await sb
    .from('profiles')
    .upsert({ id: data.user.id, email, full_name: fullName, phone: phone || null, role: 'agent', active: true })
    .select('*')
    .single();
  if (pErr) throw pErr;

  await audit(sb, { actorId: profile.id, action: 'AGENT_CREATE', details: { email, nama: fullName } });
  return Response.json({ agent }, { status: 201 });
});
