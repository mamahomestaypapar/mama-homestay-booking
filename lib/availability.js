import { listEvents } from './gcal';
import { addDays, nightsBetween, toMYDate, todayMY, diffDays } from './dates';

// Pulangkan objek { 'YYYY-MM-DD': 'CONFIRMED' | 'HOLD' | 'CALENDAR' }
// untuk malam yang tidak boleh ditempah dalam julat [from, to)
export async function getBlockedNights(sb, from, to) {
  const blocked = {};

  const { data, error } = await sb
    .from('bookings')
    .select('id, check_in, check_out, status')
    .in('status', ['HOLD', 'CONFIRMED'])
    .lt('check_in', to)
    .gt('check_out', from);
  if (error) throw error;

  for (const b of data || []) {
    for (const n of nightsBetween(b.check_in, b.check_out)) {
      if (n >= from && n < to) blocked[n] = b.status;
    }
  }

  // Event lain dalam Google Calendar (yang bukan dicipta oleh sistem ni)
  const events = await listEvents(from, to);
  for (const ev of events) {
    if (ev.status === 'cancelled' || ev.transparency === 'transparent') continue;
    if (ev.extendedProperties?.private?.bookingId) continue; // booking sistem: database yang tentukan

    let s;
    let e;
    if (ev.start?.date) {
      s = ev.start.date;
      e = ev.end?.date || addDays(s, 1);
    } else if (ev.start?.dateTime) {
      s = toMYDate(ev.start.dateTime);
      // Event bertarikh-masa: semua hari yang disentuh event (termasuk hari tamat) dianggap penuh
      const endMs = new Date(ev.end?.dateTime || ev.start.dateTime).getTime();
      e = addDays(toMYDate(new Date(endMs - 1).toISOString()), 1);
      if (e <= s) e = addDays(s, 1);
    } else {
      continue;
    }

    for (const n of nightsBetween(s, e)) {
      if (n >= from && n < to && !blocked[n]) blocked[n] = 'CALENDAR';
    }
  }

  return blocked;
}

function windowFree(blocked, start, nights) {
  for (let i = 0; i < nights; i++) {
    if (blocked[addDays(start, i)]) return false;
  }
  return true;
}

// Semak tarikh. Kalau penuh, cadangkan 3 tarikh terdekat (jumlah malam sama).
export async function checkAvailability(sb, checkIn, checkOut) {
  const nights = diffDays(checkIn, checkOut);
  const today = todayMY();
  const back = addDays(checkIn, -30);
  const from = back > today ? back : today;
  const to = addDays(checkOut, 90);

  const blocked = await getBlockedNights(sb, from, to);
  const conflicts = nightsBetween(checkIn, checkOut)
    .filter((n) => blocked[n])
    .map((n) => ({ night: n, type: blocked[n] }));

  if (conflicts.length === 0) return { available: true, nights, conflicts: [], suggestions: [] };

  const suggestions = [];
  for (let off = 1; off <= 90 && suggestions.length < 3; off++) {
    for (const sign of [1, -1]) {
      const start = addDays(checkIn, off * sign);
      if (start < from || addDays(start, nights) > to) continue;
      if (windowFree(blocked, start, nights)) {
        suggestions.push({ checkIn: start, checkOut: addDays(start, nights) });
        if (suggestions.length >= 3) break;
      }
    }
  }
  suggestions.sort((a, b) => (a.checkIn < b.checkIn ? -1 : 1));

  return { available: false, nights, conflicts, suggestions };
}
