import type { DeliveryLink } from '@/lib/fulfill';

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.STORE_EMAIL_FROM);

/** Best-effort transactional email through Resend. Returns true only if the provider accepted the message. */
export async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY; const from = process.env.STORE_EMAIL_FROM;
  if (!key || !from) return false;
  try {
    const res = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to, subject, text }) });
    return res.ok;
  } catch { return false; }
}

export async function sendDeliveryEmail(to: string, orderRef: string, links: DeliveryLink[]): Promise<boolean> {
  if (!links.length) return false;
  const list = links.map(l => `${l.productName}: ${l.url}`).join('\n');
  return sendEmail(to, `HADAF — ${orderRef}`, `طلبك ${orderRef} جاهز. روابط التحميل (الروابط شخصية ومحدودة المدة والعدد):\n\n${list}\n\nلا تشارك هذه الروابط مع أحد.\n\n---\nYour HADAF order ${orderRef} is ready. Your download links (personal links with limited validity and downloads):\n\n${list}\n\nKeep these links private.`);
}

export async function sendOrderCreatedEmail(to: string, orderRef: string, total: string): Promise<boolean> {
  let base = process.env.NEXT_PUBLIC_STORE_URL ?? '';\n  while (base.endsWith('/')) base = base.slice(0, -1);
  return sendEmail(to, `HADAF — ${orderRef}`, `تم إنشاء طلبك ${orderRef} بقيمة ${total}. أكمل الدفع وأرسل رقم العملية (TXID) من ${base}/orders\n\n---\nYour order ${orderRef} (${total}) was created. Complete payment and submit your transaction hash (TXID) at ${base}/orders`);
}
