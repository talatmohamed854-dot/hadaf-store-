import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { allowRequest } from '@/lib/rate-limit';
import { sameOrigin } from '@/lib/csrf';
import { hashPassword } from '@/lib/auth';

const schema = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{40,60}$/), password: z.string().min(10, 'Password must be at least 10 characters').max(128) });

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Cross-site request blocked' }, { status: 403 });
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!(await allowRequest(`reset:${ip}`, 8, 900))) return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid request' }, { status: 400 });
  const tokenHash = createHash('sha256').update(parsed.data.token).digest('hex');
  const record = await db.passwordReset.findUnique({ where: { tokenHash } });
  if (!record || record.usedAt || record.expiresAt <= new Date()) return NextResponse.json({ error: 'This reset link is invalid or has expired.' }, { status: 400 });
  const passwordHash = await hashPassword(parsed.data.password);
  const claimed = await db.passwordReset.updateMany({ where: { id: record.id, usedAt: null }, data: { usedAt: new Date() } });
  if (claimed.count !== 1) return NextResponse.json({ error: 'This reset link is invalid or has expired.' }, { status: 400 });
  await db.user.update({ where: { id: record.userId }, data: { passwordHash } });
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
