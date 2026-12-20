import { addMonths, diffDays, monthName } from './dates';
import { ONE_NIGHT_LIMIT } from './config';

// Kira booking 1 malam (HOLD + CONFIRMED) seorang agent dalam bulan check-in
export async function oneNightUsage(sb, agentId, checkIn) {
  const month = checkIn.slice(0, 7);
  const { data, error } = await sb
    .from('bookings')
    .select('id, check_in, check_out')
    .eq('agent_id', agentId)
    .in('status', ['HOLD', 'CONFIRMED'])
    .gte('check_in', `${month}-01`)
    .lt('check_in', `${addMonths(month, 1)}-01`);
  if (error) throw error;
  const used = (data || []).filter((b) => diffDays(b.check_in, b.check_out) === 1).length;
  return { month, used, limit: ONE_NIGHT_LIMIT };
}

// Pulangkan null jika dibenarkan, atau objek ralat jika had dicapai
export async function checkOneNightLimit(sb, profile, checkIn, checkOut) {
  if (profile.role === 'admin') return null;
  if (diffDays(checkIn, checkOut) !== 1) return null;
  const usage = await oneNightUsage(sb, profile.id, checkIn);
  if (usage.used < usage.limit) return null;
  return {
    code: 'ONE_NIGHT_LIMIT',
    message: `Had tempahan 1 malam untuk ${monthName(usage.month)} telah dicapai (${usage.used}/${usage.limit}). Sila pilih 2 malam atau lebih.`,
    usage,
  };
}
