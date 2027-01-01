import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-auth';
import { fulfillOrder } from '@/lib/fulfill';
import { sendDeliveryEmail } from '@/lib/email';
import { TXID_RE } from '@/lib/validators';

export const runtime = 'nodejs';

/** Owner confirms a manual USDT payment after checking the deposit (amount, network, TXID) in Binance. */
export async function POST(request: NextRequest, context: { params: Promise<{ ref: string }> }) {
  const denied = await requireAdmin(request); if (denied) return denied;
  const { ref } = await context.params;
  const order = await db.order.findUnique({ where: { publicRef: ref }, select: { id: true, txId: true } });
  if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  if (!order.txId || !TXID_RE.test(order.txId)) {
    return NextResponse.json(
      { error: 'A valid transaction reference is required before this order can be confirmed.' },
      { status: 409, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  const result = await fulfillOrder({ orderRef: ref, eventId: `manual:${order.id}`, eventType: 'payment.manual_confirmed', provider: 'manual-usdt', paymentRef: order.txId });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  if (result.alreadyProcessed) return NextResponse.json({ alreadyProcessed: true, links: [] });
  const emailed = result.email ? await sendDeliveryEmail(result.email, ref, result.links) : false;
  return NextResponse.json({ paid: true, emailed, email: result.email, links: result.links }, { headers: { 'Cache-Control': 'no-store' } });
}
