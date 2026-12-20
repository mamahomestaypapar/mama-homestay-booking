import { handle, requireUser, HttpError } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { getBooking } from '@/lib/bookings';
import { sendAdminEmail, bookingEmail } from '@/lib/notify';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 4 * 1024 * 1024; // had Vercel ~4.5MB

async function loadAllowed(req, params) {
  const { id } = await params;
  const ctx = await requireUser(req);
  const booking = await getBooking(ctx.sb, id);
  if (!booking) throw new HttpError(404, 'Tempahan tidak dijumpai.');
  if (ctx.profile.role !== 'admin' && booking.agent_id !== ctx.profile.id) {
    throw new HttpError(403, 'Bukan tempahan anda.');
  }
  return { ...ctx, booking };
}

// GET -> link sementara (10 minit) untuk lihat resit
export const GET = handle(async (req, { params }) => {
  const { sb, booking } = await loadAllowed(req, params);
  if (!booking.receipt_path) throw new HttpError(404, 'Tiada resit.');
  const { data, error } = await sb.storage.from('receipts').createSignedUrl(booking.receipt_path, 600);
  if (error) throw error;
  return Response.json({ url: data.signedUrl });
});

// POST (multipart, field "file") -> upload resit
export const POST = handle(async (req, { params }) => {
  const { sb, booking, profile } = await loadAllowed(req, params);
  const form = await req.formData();
  const file = form.get('file');
  if (!file || typeof file === 'string') throw new HttpError(400, 'Tiada fail.');
  if (file.size > MAX_BYTES) throw new HttpError(400, 'Fail terlalu besar (maksimum 4MB). Screenshot resit biasanya cukup.');
  const type = file.type || '';
  if (!type.startsWith('image/') && type !== 'application/pdf') {
    throw new HttpError(400, 'Hanya gambar atau PDF.');
  }

  const safeName = (file.name || 'resit').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-60);
  const path = `${booking.id}/${Date.now()}-${safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error } = await sb.storage.from('receipts').upload(path, buffer, { contentType: type, upsert: false });
  if (error) throw error;

  await sb.from('bookings').update({ receipt_path: path, updated_at: new Date().toISOString() }).eq('id', booking.id);
  await audit(sb, { bookingId: booking.id, actorId: profile.id, action: 'UPLOAD_RECEIPT', details: { fail: safeName } });

  if (booking.status === 'HOLD') {
    await sendAdminEmail(bookingEmail({ ...booking, receipt_path: path }, 'RECEIPT'));
  }
  return Response.json({ ok: true, receipt_path: path });
});
