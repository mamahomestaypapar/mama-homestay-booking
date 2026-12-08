// Semua tarikh disimpan sebagai string 'YYYY-MM-DD' (waktu Malaysia, UTC+8).
const MY_OFFSET_MS = 8 * 3600 * 1000;
const BULAN = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];

export function isYmd(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

export function addDays(ymd, n) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function diffDays(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

export function todayMY() {
  return new Date(Date.now() + MY_OFFSET_MS).toISOString().slice(0, 10);
}

// Tukar ISO datetime kepada tarikh Malaysia
export function toMYDate(iso) {
  return new Date(new Date(iso).getTime() + MY_OFFSET_MS).toISOString().slice(0, 10);
}

// Senarai malam yang diduduki: check_in hingga sehari sebelum check_out
export function nightsBetween(checkIn, checkOut) {
  const out = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) out.push(d);
  return out;
}

export function formatDate(ymd) {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-').map(Number);
  return `${d} ${BULAN[m - 1]} ${y}`;
}

export function formatDateTime(iso) {
  if (!iso) return '';
  const dt = new Date(new Date(iso).getTime() + MY_OFFSET_MS);
  const hh = String(dt.getUTCHours()).padStart(2, '0');
  const mm = String(dt.getUTCMinutes()).padStart(2, '0');
  return `${dt.getUTCDate()} ${BULAN[dt.getUTCMonth()]} ${dt.getUTCFullYear()}, ${hh}:${mm}`;
}

export function monthName(ym) {
  const [y, m] = ym.split('-').map(Number);
  const full = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
  return `${full[m - 1]} ${y}`;
}

export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + n, 1));
  return dt.toISOString().slice(0, 7);
}

export function formatRM(n) {
  return `RM${Number(n || 0).toLocaleString('en-MY', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}
