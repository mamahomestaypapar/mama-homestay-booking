// Logik harga & komisen (fungsi tulen: digunakan oleh browser dan server)
import { nightsBetween } from './dates';

export const DEFAULT_PRICING = {
  weekday: 350, // malam Isnin–Jumaat
  weekend: 370, // malam Sabtu & Ahad
  paxThreshold: 15, // pax melebihi angka ini dikenakan caj
  paxFee: 10, // RM seorang (sekali bagi setiap tempahan)
  bookingFee: 100, // deposit biasa untuk lock tarikh
  bookingFeeEvent: 500, // deposit untuk kenduri / majlis
  min3to9: 320, // harga minimum DISYORKAN semalam untuk 3–9 malam (paparan sahaja)
  min10plus: 280, // harga minimum DISYORKAN semalam untuk 10 malam ke atas (paparan sahaja)
  commissionFull: 7, // % komisen jika ikut harga sistem
  commissionReduced: 3, // % komisen jika bawah harga sistem
  deepDiscount: 50, // % diskaun: melebihi ini = komisen rendah
  commissionLow: 2, // % komisen jika diskaun melebihi deepDiscount
};

export function mergePricing(value) {
  const out = { ...DEFAULT_PRICING };
  for (const k of Object.keys(DEFAULT_PRICING)) {
    const n = Number(value?.[k]);
    if (Number.isFinite(n) && n >= 0) out[k] = n;
  }
  return out;
}

const round2 = (n) => Math.round(n * 100) / 100;

function dayOfWeek(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Ahad, 6 = Sabtu
}

// Kadar untuk satu malam
export function nightRate(ymd, settings, specialDates = []) {
  const special = specialDates.find((s) => ymd >= s.start_date && ymd <= s.end_date);
  if (special) return { date: ymd, rate: Number(special.price), type: 'SPECIAL', label: special.name };
  const dow = dayOfWeek(ymd);
  if (dow === 6 || dow === 0) return { date: ymd, rate: settings.weekend, type: 'WEEKEND', label: 'Weekend' };
  return { date: ymd, rate: settings.weekday, type: 'WEEKDAY', label: 'Weekday' };
}

// Kira harga sistem, harga minimum, caj pax dan booking fee
export const EVENT_PURPOSE = 'Kenduri / majlis';

export function computeQuote({ checkIn, checkOut, pax = 0, purpose = '', settings: rawSettings, specialDates = [] }) {
  const settings = mergePricing(rawSettings);
  const nights = nightsBetween(checkIn, checkOut).map((d) => nightRate(d, settings, specialDates));
  const n = nights.length;
  const nightsTotal = round2(nights.reduce((a, x) => a + x.rate, 0));

  const paxNum = Number(pax) || 0;
  const paxExtra = Math.max(0, paxNum - settings.paxThreshold);
  const paxCharge = round2(paxExtra * settings.paxFee);
  const systemPrice = round2(nightsTotal + paxCharge);

  // Harga minimum disyorkan (paparan sahaja, bukan had). 1–2 malam: tiada.
  let minPrice = null;
  if (n >= 10) minPrice = round2(settings.min10plus * n + paxCharge);
  else if (n >= 3) minPrice = round2(settings.min3to9 * n + paxCharge);
  if (minPrice !== null && minPrice >= systemPrice) minPrice = null;

  // Ringkasan untuk paparan: kumpul ikut jenis/kadar
  const groups = [];
  for (const x of nights) {
    const key = `${x.type}|${x.rate}|${x.label}`;
    const g = groups.find((y) => y.key === key);
    if (g) g.count += 1;
    else groups.push({ key, type: x.type, label: x.label, rate: x.rate, count: 1 });
  }

  return {
    nights,
    nightCount: n,
    groups: groups.map(({ key, ...g }) => g),
    nightsTotal,
    paxExtra,
    paxCharge,
    systemPrice,
    minPrice,
    bookingFee: purpose === EVENT_PURPOSE ? settings.bookingFeeEvent : settings.bookingFee,
    isEvent: purpose === EVENT_PURPOSE,
    settings,
  };
}

export function commissionFor(totalPrice, systemPrice, rawSettings) {
  const settings = mergePricing(rawSettings);
  const total = Number(totalPrice) || 0;
  const sys = systemPrice == null ? null : Number(systemPrice);
  let tier = 'FULL';
  if (sys !== null && total < sys) {
    const discountPct = sys > 0 ? ((sys - total) / sys) * 100 : 0;
    tier = discountPct > settings.deepDiscount ? 'LOW' : 'REDUCED';
  }
  const rate = tier === 'FULL' ? settings.commissionFull : tier === 'REDUCED' ? settings.commissionReduced : settings.commissionLow;
  return { rate, amount: round2((total * rate) / 100), full: tier === 'FULL', tier };
}
