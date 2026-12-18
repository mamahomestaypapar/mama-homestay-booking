import { mergePricing } from './pricing';
import { normalizePhone } from './whatsapp';

// Baca setting harga (server)
export async function loadSettings(sb) {
  const { data, error } = await sb.from('app_settings').select('value').eq('key', 'pricing').maybeSingle();
  if (error) throw error;
  return mergePricing(data?.value);
}

// Tarikh khas yang bertindih dengan julat [from, to)
export async function loadSpecialDates(sb, from, to) {
  let q = sb.from('special_dates').select('id, name, start_date, end_date, price').order('start_date');
  if (from) q = q.gte('end_date', from);
  if (to) q = q.lt('start_date', to);
  const { data, error } = await q;
  if (error) throw error;
  return (data || []).map((s) => ({ ...s, price: Number(s.price) }));
}

export async function loadPricing(sb, from, to) {
  const [settings, specialDates] = await Promise.all([loadSettings(sb), loadSpecialDates(sb, from, to)]);
  return { settings, specialDates };
}

// Cipta atau kemas kini rekod customer ikut no. telefon
export async function upsertCustomer(sb, name, phone) {
  const p = normalizePhone(phone);
  if (!p) return null;
  const { data, error } = await sb
    .from('customers')
    .upsert({ name, phone: p, updated_at: new Date().toISOString() }, { onConflict: 'phone' })
    .select('id')
    .single();
  if (error) {
    console.error('upsert customer gagal', error);
    return null;
  }
  return data.id;
}
