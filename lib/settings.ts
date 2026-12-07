import { db } from '@/lib/db';

export const SETTING_DEFAULTS = {
  storeName: 'HADAF',
  telegram: '@HDEWN',
  whatsapp: '0910153123',
  supportEmail: '',
  announcementAr: 'أدوات رقمية عملية للعمل الحر',
  announcementEn: 'Practical digital tools for freelancers',
  deliveryDays: '30',
  deliveryMaxDownloads: '5',
} as const;
export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type Settings = Record<SettingKey, string>;
export const SETTING_KEYS = Object.keys(SETTING_DEFAULTS) as SettingKey[];

export async function getSettings(): Promise<Settings> {
  const out: Settings = { ...SETTING_DEFAULTS };
  try {
    const rows = await db.setting.findMany({ where: { key: { in: SETTING_KEYS } } });
    for (const r of rows) out[r.key as SettingKey] = r.value;
  } catch { /* fall back to defaults */ }
  return out;
}
export async function getDeliveryPolicy() {
  const s = await getSettings();
  const days = Math.min(365, Math.max(1, parseInt(s.deliveryDays, 10) || 30));
  const maxDownloads = Math.min(50, Math.max(1, parseInt(s.deliveryMaxDownloads, 10) || 5));
  return { days, maxDownloads };
}
