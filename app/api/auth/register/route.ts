import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { allowRequest } from '@/lib/rate-limit';
import { createSession, hashPassword } from '@/lib/auth';
import { sameOrigin } from '@/lib/csrf';

const schema = z.object({ email: z.string().trim().toLowerCase().email().max(254), password: z.string().min(10, 'Password must be at least 10 characters').max(128) });

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Cross-site request blocked' }, { status: 403 });
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!(await allowRequest(`register:${ip}`, 5, 600))) return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid email or password' }, { status: 400 });
  const { email, password } = parsed.data;
  if (await db.user.findUnique({ where: { email }, select: { id: true } })) return NextResponse.json({ error: 'An account with this email already exists. Try signing in.' }, { status: 409 });
  const user = await db.user.create({ data: { email, passwordHash: await hashPassword(password) }, select: { id: true, email: true, role: true } });
  await createSession(user);
  return NextResponse.json({ user: { email: user.email, role: user.role } }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
}
