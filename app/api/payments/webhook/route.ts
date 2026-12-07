import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { fulfillOrder } from '@/lib/fulfill';
import { sendDeliveryEmail } from '@/lib/email';

export const runtime = 'nodejs';

/** Generic signed webhook adapter. Map your payment provider's event to this payload. */
export async function POST(request: NextRequest) {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!secret || secret.length < 32) return NextResponse.json({ error: 'Webhook is not configured' }, { status: 503 });

  // Bound request size before parsing to avoid oversized webhook payloads.
  const reader = request.body?.getReader();
  if (!reader) return NextResponse.json({ error: 'Missing request body' }, { status: 400 });
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > 16 * 1024) {
      await reader.cancel();
      return NextResponse.json({ error: 'Webhook payload too large' }, { status: 413 });
    }
    chunks.push(value);
  }
  const raw = Buffer.concat(chunks.map(chunk => Buffer.from(chunk))).toString('utf8');
  const supplied = request.headers.get('x-hadaf-signature') ?? '';
  const expected = createHmac('sha256', secret).update(raw).digest();
  let actual: Buffer;
  try { actual = Buffer.from(supplied.replace(/^sha256=/, ''), 'hex'); } catch { actual = Buffer.alloc(0); }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let event: { eventId?: string; type?: string; orderRef?: string; amountCents?: number; currency?: string };
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  if (!event.eventId || event.eventId.length > 200 || !event.orderRef || event.orderRef.length > 100 ||
      !Number.isSafeInteger(event.amountCents) || (event.amountCents ?? -1) < 0 ||
      !event.currency || event.currency.length > 8) {
    return NextResponse.json({ error: 'Invalid event fields' }, { status: 400 });
  }
  if (event.type !== 'payment.succeeded') return NextResponse.json({ received: true, ignored: true });

  const result = await fulfillOrder({
    orderRef: event.orderRef, eventId: event.eventId, eventType: event.type, provider: process.env.PAYMENT_PROVIDER ?? 'webhook',
    expected: { amountCents: event.amountCents as number, currency: event.currency },
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  if (result.alreadyProcessed) return NextResponse.json({ received: true, alreadyProcessed: true });
  // Email is best-effort; the payment state is already committed.
  if (result.email) await sendDeliveryEmail(result.email, event.orderRef, result.links);
  return NextResponse.json({ received: true, paid: true });
}
