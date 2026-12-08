import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { allowRequest } from '@/lib/rate-limit';
import { TXID_RE } from '@/lib/validators';

const schema = z.object({
  reference: z.string().trim().min(6).max(40),
  email: z.string().trim().email().max(254),
  // TRON (TRC20) transaction hashes are 64 hex characters.
  txId: z.string().trim().regex(TXID_RE, 'Transaction hash must be 64 hexadecimal characters'),
});

/** Customer submits the blockchain transaction hash for a pending order. This never marks the order as paid. */
export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!(await allowRequest(`order-payment:${ip}`, 6, 60))) return NextResponse.json({ error: 'Too many attempts. Please wait and try again.' }, { status: 429, headers: { 'Retry-After': '60' } });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Enter a valid order reference, email and 64-character transaction hash.' }, { status: 400 });
  const { reference, email, txId } = parsed.data;
  const updated = await db.order.updateMany({
    where: { publicRef: reference.toUpperCase(), email: email.toLowerCase(), status: 'PENDING' },
    data: { txId: txId.replace(/^0x/i, "").toLowerCase(), txSubmittedAt: new Date() },
  });
  if (updated.count !== 1) return NextResponse.json({ error: 'Pending order not found. Check the reference and email.' }, { status: 404 });
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
