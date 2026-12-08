import { HOMESTAY_NAME } from './config';
import { formatDate, formatDateTime, diffDays, formatRM } from './dates';

export function normalizePhone(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = `6${d}`;
  return d;
}

export function waLink(b) {
  const nights = diffDays(b.check_in, b.check_out);
  const lines = [
    `Salam ${b.customer_name},`,
    '',
    `Berikut ringkasan tempahan anda di *${HOMESTAY_NAME}*:`,
    `📅 Check-in: ${formatDate(b.check_in)}`,
    `📅 Check-out: ${formatDate(b.check_out)} (${nights} malam)`,
    `👥 Pax: ${b.pax}`,
    `🚗 Kereta: ${b.cars}`,
    `💰 Jumlah: ${formatRM(b.total_price)}`,
    `💵 Booking fee: ${formatRM(b.booking_fee)}`,
    '',
  ];
  if (b.status === 'HOLD') {
    lines.push(
      `Tarikh ini DITAHAN sehingga *${formatDateTime(b.hold_expires_at)}*.`,
      'Sila jelaskan booking fee sebelum masa tersebut untuk mengesahkan tempahan. Selepas itu tarikh akan dibuka semula.'
    );
  } else if (b.status === 'CONFIRMED') {
    lines.push('✅ Tempahan anda telah DISAHKAN. Terima kasih!');
  }
  return `https://wa.me/${normalizePhone(b.customer_phone)}?text=${encodeURIComponent(lines.join('\n'))}`;
}
