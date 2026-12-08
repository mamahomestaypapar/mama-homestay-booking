// Bersihkan URL Supabase: buang "/rest/v1", "/auth/v1" dan "/" di hujung
// (URL dari page "Data API" Supabase biasanya berakhir dengan /rest/v1/)
export function cleanSupabaseUrl(url) {
  return String(url || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/(rest|auth)\/v1$/, '')
    .replace(/\/+$/, '');
}
