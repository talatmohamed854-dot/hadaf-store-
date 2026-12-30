import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-auth';
export async function GET(request: NextRequest) {
  const denied = await requireAdmin(request); if (denied) return denied;
  const status = request.nextUrl.searchParams.get('status');
  const allowed = ['PENDING','PAID','FAILED','REFUNDED'];
  const orders = await db.order.findMany({ where: allowed.includes(status ?? '') ? { status: status as 'PENDING'|'PAID'|'FAILED'|'REFUNDED' } : {}, orderBy: { createdAt: 'desc' }, take: 100, include: { items: { include: { product: { select: { name: true, nameAr: true, slug: true, fileKey: true } } } } } });
  return NextResponse.json({ orders }, { headers: { 'Cache-Control': 'no-store' } });
}
