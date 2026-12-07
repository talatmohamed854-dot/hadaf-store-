import { createHash, randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-auth';

const schema = z.object({ email: z.string().trim().toLowerCase().email().max(254) });

/** Free alternative to reset emails: the owner creates a one-hour link and sends it to the customer by Telegram/WhatsApp. */
export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request); if (denied) return denied;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Enter a valid email' }, { status: 400 });
  const user = await db.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } });
  if (!user) return NextResponse.json({ error: 'No account with this email' }, { status: 404 });
  const raw = randomBytes(32).toString('base64url');
  await db.$transaction([
    db.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } }),
    db.passwordReset.create({ data: { userId: user.id, tokenHash: createHash('sha256').update(raw).digest('hex'), expiresAt: new Date(Date.now() + 60 * 60 * 1000) } }),
  ]);
  const base = (process.env.NEXT_PUBLIC_STORE_URL ?? '').replace(/\/+$/, '');
  return NextResponse.json({ url: `${base}/reset?token=${raw}` }, { headers: { 'Cache-Control': 'no-store' } });
}
