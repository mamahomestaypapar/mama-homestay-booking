export async function audit(sb, { bookingId = null, actorId = null, action, details = {} }) {
  const { error } = await sb.from('audit_logs').insert({
    booking_id: bookingId,
    actor_id: actorId,
    action,
    details,
  });
  if (error) console.error('audit log gagal', error);
}
