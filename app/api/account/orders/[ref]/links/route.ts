import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { sameOrigin } from '@/lib/csrf';
import { allowRequest } from '@/lib/rate-limit';
import { reissueLinks } from '@/lib/fulfill';

export const runtime = 'nodejs';

/** A signed-in customer gets fresh download links for their own PAID order. Capped so links cannot be farmed. */
export async function POST(request: NextRequest, context: { params: Promise<{ ref: string }> }) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Cross-site request blocked' }, { status: 403 });
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  if (!(await allowRequest(`links:${user.id}`, 5, 300))) return NextResponse.json({ error: 'Too many requests. Try again later.' }, { status: 429 });
  const { ref } = await context.params;
  const order = await db.order.findFirst({ where: { publicRef: ref, userId: user.id, status: 'PAID' }, select: { id: true, _count: { select: { items: true } } } });
  if (!order) return NextResponse.json({ error: 'Paid order not found' }, { status: 404 });
  const issued = await db.downloadToken.count({ where: { orderId: order.id } });
  if (issued >= order._count.items * 4) return NextResponse.json({ error: 'Link limit reached for this order. Please contact support.' }, { status: 429 });
  const result = await reissueLinks(ref);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ links: result.links }, { headers: { 'Cache-Control': 'no-store' } });
}
