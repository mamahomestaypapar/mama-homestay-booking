// Notifikasi email kepada admin (melalui Resend: https://resend.com)
import { HOMESTAY_NAME, STATUS_LABEL } from './config';
import { formatDate, formatDateTime, diffDays, formatRM } from './dates';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'mamahomestay24@gmail.com';
const SITE_URL = (process.env.SITE_URL || process.env.URL || 'https://mama-homestay-booking.netlify.app').replace(/\/$/, '');

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function notifyEnabled() {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendAdminEmail({ subject, html, text }) {
  if (!notifyEnabled()) return false;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || `${HOMESTAY_NAME} <onboarding@resend.dev>`,
        to: [ADMIN_EMAIL],
        subject,
        html,
        text,
      }),
    });
    if (!res.ok) console.error('Email admin gagal', res.status, await res.text().catch(() => ''));
    return res.ok;
  } catch (e) {
    console.error('Email admin gagal', e);
    return false;
  }
}

// kind: 'NEW' (tempahan baharu) | 'RECEIPT' (resit dimuat naik)
export function bookingEmail(b, kind = 'NEW') {
  const nights = diffDays(b.check_in, b.check_out);
  const total = Number(b.total_price || 0) + Number(b.booking_fee || 0);
  const below = b.system_price != null && Number(b.total_price) < Number(b.system_price);
  const title = kind === 'RECEIPT' ? 'Resit deposit dimuat naik' : 'Tempahan baharu perlu disahkan';
  const subject = `${kind === 'RECEIPT' ? '🧾 Resit' : '🔔 Tempahan baharu'}: ${b.customer_name} · ${formatDate(b.check_in)} (${nights} malam)`;
  const link = `${SITE_URL}/admin`;

  const rows = [
    ['Pelanggan', b.customer_name],
    ['Telefon', b.customer_phone],
    ['Tarikh masuk', formatDate(b.check_in)],
    ['Tarikh keluar', `${formatDate(b.check_out)} (${nights} malam)`],
    ['Tetamu', `${b.pax} orang`],
    ['Kereta', b.cars],
    ['Tujuan', b.purpose || '-'],
    ['Catatan', b.remark || '-'],
    ['Harga ejen', formatRM(b.total_price)],
    ['Harga sistem', b.system_price != null ? formatRM(b.system_price) : '-'],
    ['Deposit', formatRM(b.booking_fee)],
    ['Jumlah perlu dibayar', formatRM(total)],
    ['Komisen ejen', b.commission_amount != null ? `${formatRM(b.commission_amount)} (${Number(b.commission_rate)}%)` : '-'],
    ['Ejen', b.agent_name || '-'],
    ['Status', STATUS_LABEL[b.status] || b.status],
    ['Lock tamat', b.status === 'HOLD' ? formatDateTime(b.hold_expires_at) : '-'],
    ['Resit deposit', b.receipt_path ? 'Sudah dimuat naik' : 'Belum'],
  ];

  const html = `
  <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;background:#faf5ee;padding:20px;color:#4a3d37">
    <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #ece0d6;border-radius:16px;overflow:hidden">
      <div style="background:#b05f45;color:#fff;padding:16px 20px">
        <div style="font-size:13px;opacity:.9">${esc(HOMESTAY_NAME)}</div>
        <div style="font-size:20px;font-weight:800">${esc(title)}</div>
      </div>
      <div style="padding:16px 20px">
        ${below ? `<div style="background:#fdf1dc;color:#a8641a;border-left:4px solid #d99a3f;padding:10px 12px;border-radius:8px;margin-bottom:12px;font-size:14px">Harga ejen di bawah harga sistem. Komisen dikurangkan.</div>` : ''}
        <table style="width:100%;border-collapse:collapse;font-size:14px">
          ${rows
            .map(
              ([k, v]) =>
                `<tr><td style="padding:6px 0;color:#8a7a71;border-bottom:1px dashed #ece0d6;width:42%">${esc(k)}</td><td style="padding:6px 0;font-weight:600;border-bottom:1px dashed #ece0d6">${esc(v)}</td></tr>`
            )
            .join('')}
        </table>
        <div style="text-align:center;margin:20px 0 6px">
          <a href="${esc(link)}" style="display:inline-block;background:#b05f45;color:#fff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:999px">Buka Semua Tempahan</a>
        </div>
        <div style="font-size:12px;color:#8a7a71;text-align:center">Tekan "Deposit Diterima" selepas deposit masuk untuk mengesahkan tempahan.</div>
      </div>
    </div>
  </div>`;

  const text = `${title}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nBuka: ${link}`;
  return { subject, html, text };
}
