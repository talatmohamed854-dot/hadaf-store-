import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  const orders = await db.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 50, select: { publicRef: true, status: true, currency: true, totalCents: true, createdAt: true, items: { select: { quantity: true, product: { select: { name: true, nameAr: true, slug: true } } } } } });
  return NextResponse.json({ orders }, { headers: { 'Cache-Control': 'no-store' } });
}
