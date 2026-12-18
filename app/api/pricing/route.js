import { handle, requireUser, readJson } from '@/lib/auth';
import { loadPricing } from '@/lib/pricingStore';
import { mergePricing } from '@/lib/pricing';
import { audit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

// GET /api/pricing (admin) -> setting harga + semua tarikh khas
export const GET = handle(async (req) => {
  const { sb } = await requireUser(req, { admin: true });
  return Response.json(await loadPricing(sb));
});

// PUT /api/pricing (admin) { settings }
export const PUT = handle(async (req) => {
  const { sb, profile } = await requireUser(req, { admin: true });
  const { settings } = await readJson(req);
  const value = mergePricing(settings);
  const { error } = await sb
    .from('app_settings')
    .upsert({ key: 'pricing', value, updated_at: new Date().toISOString() });
  if (error) throw error;
  await audit(sb, { actorId: profile.id, action: 'PRICING_UPDATE', details: value });
  return Response.json({ settings: value });
});
