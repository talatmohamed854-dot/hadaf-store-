import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { allowRequest } from '@/lib/rate-limit';
import { getPaymentInstructions } from '@/lib/payment-config';

const schema = z.object({
  reference: z.string().trim().min(6).max(40),
  email: z.string().trim().email().max(254),
});

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!(await allowRequest(`order-lookup:${ip}`, 10, 60))) return NextResponse.json({ error: 'Too many attempts. Please wait and try again.' }, { status: 429, headers: { 'Retry-After': '60' } });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Enter a valid order reference and email.' }, { status: 400 });

  const order = await db.order.findFirst({
    where: {
      publicRef: parsed.data.reference.toUpperCase(),
      email: parsed.data.email.toLowerCase(),
    },
    select: {
      publicRef: true,
      status: true,
      paymentProvider: true,
      currency: true,
      totalCents: true,
      createdAt: true,
      txId: true,
      items: { select: { quantity: true, unitPriceCents: true, product: { select: { name: true, nameAr: true, slug: true } } } },
    },
  });

  // Use the same response for a missing reference/email pair to avoid account/order enumeration.
  if (!order) return NextResponse.json({ error: 'Order not found. Check the reference and email.' }, { status: 404 });
  return NextResponse.json({ order: { ...order, txId: order.txId ? true : false }, payment: order.status === 'PENDING' ? getPaymentInstructions() : null }, { headers: { 'Cache-Control': 'no-store' } });
}
