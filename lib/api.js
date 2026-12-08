import { getSupabase } from './supabaseClient';
import { demoApi } from './demo';

// Panggil API server dengan token login
export async function api(path, { method = 'GET', body, form } = {}) {
  const sb = getSupabase();
  if (!sb) return demoApi(path, { method, body });
  const {
    data: { session },
  } = await sb.auth.getSession();
  const headers = {};
  if (session) headers.Authorization = `Bearer ${session.access_token}`;

  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const res = await fetch(path, { method, headers, body: payload, cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Ralat. Cuba lagi.');
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}
