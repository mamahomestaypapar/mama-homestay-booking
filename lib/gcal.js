import { JWT } from 'google-auth-library';
import { HOMESTAY_NAME, STATUS_LABEL } from './config';
import { formatDateTime, diffDays } from './dates';

const BASE = 'https://www.googleapis.com/calendar/v3';
// Warna Google Calendar: 5 = kuning (Banana), 10 = hijau (Basil)
const COLOR = { HOLD: '5', CONFIRMED: '10' };

let jwt;

export function gcalEnabled() {
  return Boolean(
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
      process.env.GOOGLE_PRIVATE_KEY &&
      process.env.GOOGLE_CALENDAR_ID
  );
}

async function getToken() {
  if (!jwt) {
    jwt = new JWT({
      email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      scopes: ['https://www.googleapis.com/auth/calendar'],
    });
  }
  const { token } = await jwt.getAccessToken();
  return token;
}

async function call(path, opts = {}) {
  const token = await getToken();
  const res = await fetch(BASE + path, {
    ...opts,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
    cache: 'no-store',
  });
  if (res.status === 204) return null;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(`Google Calendar ${res.status}: ${body?.error?.message || 'ralat'}`);
    err.gstatus = res.status;
    throw err;
  }
  return body;
}

const calId = () => encodeURIComponent(process.env.GOOGLE_CALENDAR_ID);

// Senarai event antara 2 tarikh (from inklusif, to eksklusif)
export async function listEvents(fromYmd, toYmd) {
  if (!gcalEnabled()) return [];
  const items = [];
  let pageToken;
  do {
    const q = new URLSearchParams({
      timeMin: `${fromYmd}T00:00:00+08:00`,
      timeMax: `${toYmd}T00:00:00+08:00`,
      singleEvents: 'true',
      maxResults: '250',
    });
    if (pageToken) q.set('pageToken', pageToken);
    const data = await call(`/calendars/${calId()}/events?${q}`);
    items.push(...(data?.items || []));
    pageToken = data?.nextPageToken;
  } while (pageToken);
  return items;
}

function eventBody(b) {
  const label = b.status === 'CONFIRMED' ? 'CONFIRMED' : 'HOLD';
  const nights = diffDays(b.check_in, b.check_out);
  const lines = [
    `${HOMESTAY_NAME} – ${STATUS_LABEL[label]}`,
    '',
    `Pelanggan: ${b.customer_name}`,
    `Telefon: ${b.customer_phone}`,
    `Malam: ${nights}`,
    `Tetamu: ${b.pax} orang`,
    `Kereta: ${b.cars}`,
    b.purpose ? `Tujuan: ${b.purpose}` : null,
    b.remark ? `Catatan: ${b.remark}` : null,
    `Harga: RM${b.total_price}`,
    `Deposit: RM${b.booking_fee}`,
    b.agent_name ? `Ejen: ${b.agent_name}` : null,
    label === 'HOLD' && b.hold_expires_at ? `Lock tamat: ${formatDateTime(b.hold_expires_at)}` : null,
    '',
    `ID: ${b.id}`,
  ].filter((l) => l !== null);

  return {
    summary: `[${label === 'CONFIRMED' ? 'DISAHKAN' : 'LOCK'}] ${b.customer_name} (${b.pax} orang)`,
    description: lines.join('\n'),
    start: { date: b.check_in },
    end: { date: b.check_out },
    colorId: COLOR[label],
    status: 'confirmed',
    transparency: 'opaque',
    extendedProperties: { private: { bookingId: b.id } },
  };
}

// Cipta atau kemas kini event. Pulangkan event id.
export async function upsertEvent(b) {
  if (!gcalEnabled()) return null;
  if (b.gcal_event_id) {
    try {
      await call(`/calendars/${calId()}/events/${encodeURIComponent(b.gcal_event_id)}`, {
        method: 'PATCH',
        body: JSON.stringify(eventBody(b)),
      });
      return b.gcal_event_id;
    } catch (e) {
      if (e.gstatus !== 404 && e.gstatus !== 410) throw e;
    }
  }
  const ev = await call(`/calendars/${calId()}/events`, {
    method: 'POST',
    body: JSON.stringify(eventBody(b)),
  });
  return ev.id;
}

export async function deleteEvent(eventId) {
  if (!gcalEnabled() || !eventId) return;
  try {
    await call(`/calendars/${calId()}/events/${encodeURIComponent(eventId)}`, { method: 'DELETE' });
  } catch (e) {
    if (e.gstatus === 404 || e.gstatus === 410) return;
    throw e;
  }
}
