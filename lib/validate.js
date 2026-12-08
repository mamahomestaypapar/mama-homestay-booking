import { HttpError } from './auth';
import { isYmd, todayMY, diffDays } from './dates';
import { MAX_NIGHTS, MAX_PAX } from './config';

export function validateDates(checkIn, checkOut) {
  if (!isYmd(checkIn) || !isYmd(checkOut)) throw new HttpError(400, 'Sila pilih tarikh check-in dan check-out.');
  if (checkIn < todayMY()) throw new HttpError(400, 'Tarikh check-in sudah lepas.');
  const nights = diffDays(checkIn, checkOut);
  if (nights < 1) throw new HttpError(400, 'Check-out mesti selepas check-in.');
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
  const total = toMoney(body.totalPrice);
  const fee = body.bookingFee === '' || body.bookingFee == null ? 0 : toMoney(body.bookingFee);

  if (name.length < 2) throw new HttpError(400, 'Sila isi nama customer.');
  if (phone.replace(/\D/g, '').length < 9) throw new HttpError(400, 'Nombor telefon customer tidak sah.');
  if (!(pax >= 1)) throw new HttpError(400, 'Bilangan pax tidak sah.');
  if (MAX_PAX > 0 && pax > MAX_PAX) throw new HttpError(400, `Maksimum ${MAX_PAX} pax.`);
  if (!(cars >= 0)) throw new HttpError(400, 'Bilangan kereta tidak sah.');
  if (!(total >= 0)) throw new HttpError(400, 'Harga tidak sah.');
  if (!(fee >= 0)) throw new HttpError(400, 'Booking fee tidak sah.');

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
    booking_fee: fee,
  };
}
