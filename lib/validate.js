import { HttpError } from './auth';
import { isYmd, todayMY, diffDays } from './dates';
import { MAX_NIGHTS } from './config';

export function validateDates(checkIn, checkOut) {
  if (!isYmd(checkIn) || !isYmd(checkOut)) throw new HttpError(400, 'Sila pilih tarikh masuk dan tarikh keluar.');
  if (checkIn < todayMY()) throw new HttpError(400, 'Tarikh masuk sudah lepas.');
  const nights = diffDays(checkIn, checkOut);
  if (nights < 1) throw new HttpError(400, 'Tarikh keluar mesti selepas tarikh masuk.');
  if (nights > MAX_NIGHTS) throw new HttpError(400, `Maksimum ${MAX_NIGHTS} malam satu tempahan.`);
}

function toInt(v) {
  const n = Number(v);
  return Number.isInteger(n) ? n : NaN;
}

function toMoney(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

export function validateBooking(body) {
  validateDates(body.checkIn, body.checkOut);

  const name = String(body.customerName || '').trim();
  const phone = String(body.customerPhone || '').trim();
  const pax = toInt(body.pax);
  const cars = body.cars === '' || body.cars == null ? 0 : toInt(body.cars);
  // Harga kosong = guna harga sistem (diisi oleh server)
  const total = body.totalPrice === '' || body.totalPrice == null ? null : toMoney(body.totalPrice);

  if (name.length < 2) throw new HttpError(400, 'Sila isi nama pelanggan.');
  if (phone.replace(/\D/g, '').length < 9) throw new HttpError(400, 'Nombor telefon pelanggan tidak sah.');
  if (!(pax >= 1)) throw new HttpError(400, 'Bilangan tetamu tidak sah.');
  if (!(cars >= 0)) throw new HttpError(400, 'Bilangan kereta tidak sah.');
  if (total !== null && !(total >= 0)) throw new HttpError(400, 'Harga tidak sah.');

  return {
    check_in: body.checkIn,
    check_out: body.checkOut,
    customer_name: name.slice(0, 120),
    customer_phone: phone.slice(0, 30),
    pax,
    cars,
    purpose: String(body.purpose || '').trim().slice(0, 100) || null,
    remark: String(body.remark || '').trim().slice(0, 1000) || null,
    total_price: total,
  };
}
