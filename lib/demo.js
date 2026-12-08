// Mod demo: aktif HANYA bila key Supabase belum dimasukkan.
// Semua data di sini contoh sahaja, disimpan dalam memori browser.
import { addDays, todayMY, diffDays, nightsBetween } from './dates';
import { HOLD_HOURS } from './config';

const T = todayMY();
const now = Date.now();
const iso = (ms) => new Date(ms).toISOString();

export const DEMO_PROFILE = {
  id: 'demo-admin',
  email: 'admin@contoh.com',
  full_name: 'Admin (Demo)',
  role: 'admin',
  active: true,
};

let agents = [
  { ...DEMO_PROFILE, created_at: iso(now - 30 * 864e5) },
  { id: 'a1', email: 'aina@contoh.com', full_name: 'Aina', phone: '0128889999', role: 'agent', active: true, created_at: iso(now - 20 * 864e5) },
  { id: 'a2', email: 'hafiz@contoh.com', full_name: 'Hafiz', phone: '0137776666', role: 'agent', active: true, created_at: iso(now - 10 * 864e5) },
];

let bookings = [
  mk('b1', 'a1', 'Aina', 3, 5, 'Pn. Rosnah', 'CONFIRMED', { pax: 10, cars: 2, purpose: 'Percutian keluarga', total: 500, fee: 100, receipt: true }),
  mk('b2', 'a2', 'Hafiz', 8, 9, 'En. Kamal', 'HOLD', { pax: 6, cars: 1, purpose: 'Kenduri / majlis', total: 250, fee: 0, holdLeftH: 20 }),
  mk('b3', 'a1', 'Aina', 14, 17, 'Cikgu Farah', 'HOLD', { pax: 15, cars: 3, purpose: 'Rombongan', total: 750, fee: 150, holdLeftH: 4, receipt: true }),
  mk('b4', 'a2', 'Hafiz', 1, 2, 'Sdr. Amir', 'EXPIRED', { pax: 4, cars: 1, purpose: 'Kerja / outstation', total: 250, fee: 0 }),
  mk('b5', 'a1', 'Aina', 20, 22, 'Kel. Lim', 'CANCELLED', { pax: 8, cars: 2, purpose: 'Percutian keluarga', total: 500, fee: 0 }),
];

// Tarikh ditanda terus dalam Google Calendar (contoh)
const calendarNights = [addDays(T, 11), addDays(T, 25), addDays(T, 26)];

function mk(id, agentId, agentName, inOff, outOff, name, status, o) {
  return {
    id,
    agent_id: agentId,
    agent_name: agentName,
    check_in: addDays(T, inOff),
    check_out: addDays(T, outOff),
    customer_name: name,
    customer_phone: '0123456789',
    pax: o.pax,
    cars: o.cars,
    purpose: o.purpose,
    remark: null,
    total_price: o.total,
    booking_fee: o.fee,
    receipt_path: o.receipt ? 'demo' : null,
    status,
    hold_expires_at: status === 'HOLD' ? iso(now + o.holdLeftH * 3600e3) : null,
    created_at: iso(now - (10 - inOff) * 3600e3),
  };
}

function blockedMap() {
  const m = {};
  for (const b of bookings) {
    if (!['HOLD', 'CONFIRMED'].includes(b.status)) continue;
    for (const n of nightsBetween(b.check_in, b.check_out)) m[n] = b.status;
  }
  for (const n of calendarNights) if (!m[n]) m[n] = 'CALENDAR';
  return m;
}

function fail(status, message, data) {
  const err = new Error(message);
  err.status = status;
  err.data = data || {};
  throw err;
}

const wait = () => new Promise((r) => setTimeout(r, 250));

export async function demoApi(path, { method = 'GET', body } = {}) {
  await wait();
  const url = new URL(path, 'http://demo');
  const p = url.pathname;
  const q = url.searchParams;

  if (p === '/api/me') return { profile: DEMO_PROFILE };

  if (p === '/api/availability' && method === 'GET') {
    const month = q.get('month');
    const all = blockedMap();
    const blocked = {};
    for (const k of Object.keys(all)) if (k.startsWith(month)) blocked[k] = all[k];
    return { month, blocked };
  }

  if (p === '/api/availability' && method === 'POST') return check(body.checkIn, body.checkOut);

  if (p === '/api/bookings' && method === 'GET') {
    const list = q.get('scope') === 'all' ? bookings : bookings.filter((b) => b.agent_id === DEMO_PROFILE.id || b.agent_id === 'a1');
    return { bookings: [...list].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)) };
  }

  if (p === '/api/bookings' && method === 'POST') {
    const r = check(body.checkIn, body.checkOut);
    if (!r.available) fail(409, 'Tarikh tidak tersedia.', { conflicts: r.conflicts, suggestions: r.suggestions });
    const b = {
      id: `d${Date.now()}`,
      agent_id: DEMO_PROFILE.id,
      agent_name: DEMO_PROFILE.full_name,
      check_in: body.checkIn,
      check_out: body.checkOut,
      customer_name: body.customerName,
      customer_phone: body.customerPhone,
      pax: Number(body.pax),
      cars: Number(body.cars || 0),
      purpose: body.purpose,
      remark: body.remark || null,
      total_price: Number(body.totalPrice || 0),
      booking_fee: Number(body.bookingFee || 0),
      receipt_path: null,
      status: 'HOLD',
      hold_expires_at: iso(Date.now() + HOLD_HOURS * 3600e3),
      created_at: iso(Date.now()),
    };
    bookings = [b, ...bookings];
    return { booking: b, warning: 'MOD DEMO: booking ini tidak disimpan ke database sebenar.' };
  }

  const m = p.match(/^\/api\/bookings\/([^/]+)\/(confirm|cancel|receipt)$/);
  if (m) {
    const b = bookings.find((x) => x.id === m[1]);
    if (!b) fail(404, 'Booking tidak dijumpai.');
    if (m[2] === 'confirm') {
      if (body?.bookingFee !== undefined && body.bookingFee !== '') b.booking_fee = Number(body.bookingFee);
      b.status = 'CONFIRMED';
      b.hold_expires_at = null;
    } else if (m[2] === 'cancel') {
      b.status = 'CANCELLED';
    } else if (method === 'POST') {
      b.receipt_path = 'demo';
      return { ok: true };
    } else {
      fail(400, 'MOD DEMO: resit contoh tiada fail sebenar.');
    }
    return { booking: b, warning: null };
  }

  if (p === '/api/audit') {
    const b = bookings.find((x) => x.id === q.get('bookingId'));
    const logs = [{ id: 1, action: 'CREATE', created_at: b?.created_at || iso(now), actor_name: b?.agent_name || 'Agent' }];
    if (b?.receipt_path) logs.push({ id: 2, action: 'UPLOAD_RECEIPT', created_at: iso(now - 3600e3), actor_name: b.agent_name });
    if (b?.status === 'CONFIRMED') logs.push({ id: 3, action: 'CONFIRM', created_at: iso(now - 1800e3), actor_name: 'Admin' });
    if (b?.status === 'EXPIRED') logs.push({ id: 4, action: 'EXPIRE', created_at: iso(now - 600e3), actor_name: 'Sistem' });
    if (b?.status === 'CANCELLED') logs.push({ id: 5, action: 'CANCEL', created_at: iso(now - 600e3), actor_name: 'Admin' });
    return { logs };
  }

  if (p === '/api/agents' && method === 'GET') return { agents };
  if (p === '/api/agents' && method === 'POST') {
    const a = { id: `ag${Date.now()}`, email: body.email, full_name: body.fullName, phone: body.phone, role: 'agent', active: true, created_at: iso(Date.now()) };
    agents = [...agents, a];
    return { agent: a };
  }
  const am = p.match(/^\/api\/agents\/([^/]+)$/);
  if (am) {
    const a = agents.find((x) => x.id === am[1]);
    if (a && typeof body.active === 'boolean') a.active = body.active;
    return { agent: a };
  }

  fail(404, 'MOD DEMO: tidak disokong.');
}

function check(checkIn, checkOut) {
  if (!checkIn || !checkOut || checkOut <= checkIn) fail(400, 'Sila pilih tarikh check-in dan check-out.');
  const nights = diffDays(checkIn, checkOut);
  const m = blockedMap();
  const conflicts = nightsBetween(checkIn, checkOut).filter((n) => m[n]).map((n) => ({ night: n, type: m[n] }));
  if (!conflicts.length) return { available: true, nights, conflicts: [], suggestions: [] };
  const suggestions = [];
  for (let off = 1; off <= 60 && suggestions.length < 3; off++) {
    for (const s of [addDays(checkIn, off), addDays(checkIn, -off)]) {
      if (s < T || suggestions.length >= 3) continue;
      if (nightsBetween(s, addDays(s, nights)).every((n) => !m[n])) suggestions.push({ checkIn: s, checkOut: addDays(s, nights) });
    }
  }
  suggestions.sort((a, b) => (a.checkIn < b.checkIn ? -1 : 1));
  return { available: false, nights, conflicts, suggestions };
}
