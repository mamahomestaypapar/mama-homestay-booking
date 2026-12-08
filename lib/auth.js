import { getAdmin } from './supabaseAdmin';

export class HttpError extends Error {
  constructor(status, message, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

// Semak token login dari header Authorization
export async function requireUser(req, { admin = false } = {}) {
  const header = req.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Sila log masuk.');

  const sb = getAdmin();
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data?.user) throw new HttpError(401, 'Sesi tamat. Sila log masuk semula.');

  const { data: profile } = await sb.from('profiles').select('*').eq('id', data.user.id).single();
  if (!profile) throw new HttpError(403, 'Profil tidak dijumpai. Hubungi admin.');
  if (!profile.active) throw new HttpError(403, 'Akaun anda tidak aktif. Hubungi admin.');
  if (admin && profile.role !== 'admin') throw new HttpError(403, 'Untuk admin sahaja.');

  return { user: data.user, profile, sb };
}

// Bungkus route handler: tangkap ralat dan pulangkan JSON
export function handle(fn) {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      const status = e.status || 500;
      if (status === 500) console.error(e);
      return Response.json(
        { error: status === 500 ? 'Ralat server. Cuba lagi sebentar.' : e.message, ...(e.data || {}) },
        { status }
      );
    }
  };
}

export async function readJson(req) {
  try {
    return await req.json();
  } catch {
    return {};
  }
}
