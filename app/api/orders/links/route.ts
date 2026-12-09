import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { allowRequest } from '@/lib/rate-limit';
import { reissueLinks } from '@/lib/fulfill';

export const runtime = 'nodejs';
const schema = z.object({ reference: z.string().trim().min(6).max(40), email: z.string().trim().email().max(254) });

/** Instant delivery without email: the buyer (order reference + checkout email) gets a fresh download link for a PAID order. */
export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!(await allowRequest(`order-links-ip:${ip}`, 10, 300))) return NextResponse.json({ error: 'Too many requests. Please wait a few minutes.' }, { status: 429, headers: { 'Retry-After': '300' } });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Enter a valid order reference and email.' }, { status: 400 });
  const reference = parsed.data.reference.toUpperCase();
  const email = parsed.data.email.toLowerCase();
  if (!(await allowRequest(`order-links-ref:${reference}`, 8, 600))) return NextResponse.json({ error: 'Too many requests for this order. Please wait a few minutes.' }, { status: 429, headers: { 'Retry-After': '600' } });
  const order = await db.order.findFirst({ where: { publicRef: reference, email, status: 'PAID' }, select: { id: true, publicRef: true, _count: { select: { items: true } } } });
  if (!order) return NextResponse.json({ error: 'Paid order not found. Check the reference and email, or wait until the payment is confirmed.' }, { status: 404 });
  // Every call mints fresh links, so cap them per order to stop link farming.
  const issued = await db.downloadToken.count({ where: { orderId: order.id } });
  if (issued >= order._count.items * 8) return NextResponse.json({ error: 'Link limit reached for this order. Please contact support.' }, { status: 429 });
  const result = await reissueLinks(order.publicRef);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ links: result.links }, { headers: { 'Cache-Control': 'no-store' } });
}
