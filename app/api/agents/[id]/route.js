import { handle, requireUser, readJson, HttpError } from '@/lib/auth';
import { audit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

// PATCH /api/agents/:id  (admin) { active?, password?, fullName?, phone? }
export const PATCH = handle(async (req, { params }) => {
  const { id } = await params;
  const { sb, profile } = await requireUser(req, { admin: true });
  const body = await readJson(req);

  const { data: target } = await sb.from('profiles').select('*').eq('id', id).maybeSingle();
  if (!target) throw new HttpError(404, 'Akaun tidak dijumpai.');

  const profileUpdate = {};
  const authUpdate = {};
  const changes = {};

  if (typeof body.active === 'boolean') {
    if (id === profile.id && body.active === false) throw new HttpError(400, 'Tidak boleh nyahaktif akaun sendiri.');
    profileUpdate.active = body.active;
    authUpdate.ban_duration = body.active ? 'none' : '876000h';
    changes.active = body.active;
  }
  if (body.password !== undefined && body.password !== '') {
    if (String(body.password).length < 8) throw new HttpError(400, 'Kata laluan minimum 8 aksara.');
    authUpdate.password = String(body.password);
    changes.password = 'ditukar';
  }
  if (body.fullName !== undefined) {
    const n = String(body.fullName).trim();
    if (n.length < 2) throw new HttpError(400, 'Nama tidak sah.');
    profileUpdate.full_name = n;
    changes.nama = n;
  }
  if (body.phone !== undefined) {
    profileUpdate.phone = String(body.phone).trim() || null;
    changes.phone = profileUpdate.phone;
  }

  if (Object.keys(authUpdate).length) {
    const { error } = await sb.auth.admin.updateUserById(id, authUpdate);
    if (error) throw new HttpError(400, error.message);
  }
  let agent = target;
  if (Object.keys(profileUpdate).length) {
    const { data, error } = await sb.from('profiles').update(profileUpdate).eq('id', id).select('*').single();
    if (error) throw error;
    agent = data;
  }

  await audit(sb, { actorId: profile.id, action: 'AGENT_UPDATE', details: { email: target.email, ...changes } });
  return Response.json({ agent });
});
