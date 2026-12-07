import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { allowRequest } from '@/lib/rate-limit';
import { createSession, verifyPassword } from '@/lib/auth';
import { sameOrigin } from '@/lib/csrf';

const schema = z.object({ email: z.string().trim().toLowerCase().email().max(254), password: z.string().min(1).max(128) });

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Cross-site request blocked' }, { status: 403 });
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid email or password' }, { status: 400 });
  const { email, password } = parsed.data;
  if (!(await allowRequest(`login-ip:${ip}`, 10, 300)) || !(await allowRequest(`login-email:${email}`, 6, 300))) return NextResponse.json({ error: 'Too many attempts. Try again in a few minutes.' }, { status: 429 });
  const user = await db.user.findUnique({ where: { email }, select: { id: true, email: true, role: true, passwordHash: true } });
  const ok = await verifyPassword(password, user?.passwordHash ?? null);
  if (!user || !ok) return NextResponse.json({ error: 'Incorrect email or password' }, { status: 401 });
  await createSession(user);
  return NextResponse.json({ user: { email: user.email, role: user.role } }, { headers: { 'Cache-Control': 'no-store' } });
}
