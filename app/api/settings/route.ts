import { NextResponse } from 'next/server';
import { getSettings } from '@/lib/settings';
/** Public, non-sensitive storefront settings only. */
export async function GET() {
  const s = await getSettings();
  return NextResponse.json({ settings: { storeName: s.storeName, telegram: s.telegram, whatsapp: s.whatsapp, supportEmail: s.supportEmail, announcementAr: s.announcementAr, announcementEn: s.announcementEn } }, { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' } });
}
