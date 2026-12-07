import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-auth';

/** Marks a PENDING order as FAILED (payment never arrived, wrong amount, wrong network, etc.). */
export async function POST(request: NextRequest, context: { params: Promise<{ ref: string }> }) {
  const denied = await requireAdmin(request); if (denied) return denied;
  const { ref } = await context.params;
  const updated = await db.order.updateMany({ where: { publicRef: ref, status: 'PENDING' }, data: { status: 'FAILED' } });
  if (updated.count !== 1) return NextResponse.json({ error: 'Only pending orders can be rejected' }, { status: 409 });
  return NextResponse.json({ rejected: true }, { headers: { 'Cache-Control': 'no-store' } });
}
