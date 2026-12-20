import { HOMESTAY_NAME } from './config';
import { formatDate, formatDateTime, diffDays, formatRM } from './dates';

export function normalizePhone(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = `6${d}`;
  return d;
}

// Nota: hanya guna simbol ✅ (U+2705). Emoji lain seperti 📅 boleh keluar
// sebagai "?" atau "�" pada sesetengah telefon dan WhatsApp Web.
export function waMessage(b) {
  const nights = diffDays(b.check_in, b.check_out);
  const total = Number(b.total_price || 0) + Number(b.booking_fee || 0);
  const paid = Boolean(b.receipt_path) || b.status === 'CONFIRMED';

  const lines = [
    `Salam ${b.customer_name},`,
    '',
    `Terima kasih kerana memilih *${HOMESTAY_NAME}*! Kami gembira dapat menerima kunjungan anda. Berikut ringkasan tempahan anda:`,
    '',
    `✅ Tarikh masuk: ${formatDate(b.check_in)}`,
    `✅ Tarikh keluar: ${formatDate(b.check_out)} (${nights} malam)`,
    `✅ Bilangan tetamu: ${b.pax} orang`,
    `✅ Bilangan kereta: ${b.cars}`,
    `✅ Harga penginapan: ${formatRM(b.total_price)}`,
    `✅ Deposit: ${formatRM(b.booking_fee)}`,
    `✅ Jumlah perlu dibayar: ${formatRM(total)}`,
    '',
  ];

  if (paid) {
    lines.push(
      '*Tempahan anda telah kami terima.* Terima kasih!',
      '',
      'Untuk makluman, tarikh yang telah ditempah *tidak boleh ditukar atau dibatalkan*. Sekiranya berlaku pembatalan dan perubahan tarikh, deposit tidak akan dikembalikan. Mohon pastikan tarikh anda telah dimuktamadkan.'
    );
  } else {
    lines.push(
      `Tarikh anda telah di-*LOCK* sehingga *${formatDateTime(b.hold_expires_at)}*.`,
      `Sila jelaskan deposit ${formatRM(b.booking_fee)} sebelum masa tersebut untuk mengesahkan tempahan. Jika tidak, tarikh akan dibuka semula kepada tetamu lain.`,
      '',
      'Untuk makluman, selepas deposit dibayar, tarikh *tidak boleh ditukar atau dibatalkan* dan deposit tidak akan dikembalikan sekiranya berlaku pembatalan dan perubahan tarikh.'
    );
  }

  lines.push('', 'Kami menantikan kedatangan anda. Jumpa nanti!');
  return lines.join('\n');
}

export function waLink(b) {
  return `https://wa.me/${normalizePhone(b.customer_phone)}?text=${encodeURIComponent(waMessage(b))}`;
}
