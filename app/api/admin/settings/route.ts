import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-auth';
import { getSettings, SETTING_KEYS } from '@/lib/settings';
import { getPaymentInstructions } from '@/lib/payment-config';

const schema = z.object({
  storeName: z.string().trim().min(1).max(60), telegram: z.string().trim().max(60), whatsapp: z.string().trim().max(40), supportEmail: z.string().trim().max(254).refine(v => v === '' || z.string().email().safeParse(v).success, 'Invalid email'),
  announcementAr: z.string().trim().max(160), announcementEn: z.string().trim().max(160),
  deliveryDays: z.coerce.number().int().min(1).max(365), deliveryMaxDownloads: z.coerce.number().int().min(1).max(50),
});

export async function GET(request: NextRequest) {
  const denied = await requireAdmin(request); if (denied) return denied;
  const pay = getPaymentInstructions();
  // The wallet address is read-only here on purpose: it can only be changed in the server environment.
  return NextResponse.json({ settings: await getSettings(), payment: pay ? { asset: pay.asset, network: pay.network, addressTail: pay.address.slice(-6) } : null }, { headers: { 'Cache-Control': 'no-store' } });
}
export async function PUT(request: NextRequest) {
  const denied = await requireAdmin(request); if (denied) return denied;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid settings' }, { status: 400 });
  await db.$transaction(SETTING_KEYS.map(key => db.setting.upsert({ where: { key }, update: { value: String(parsed.data[key]) }, create: { key, value: String(parsed.data[key]) } })));
  return NextResponse.json({ settings: await getSettings() }, { headers: { 'Cache-Control': 'no-store' } });
}
