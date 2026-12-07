import { createHash, randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { allowRequest } from '@/lib/rate-limit';
import { sameOrigin } from '@/lib/csrf';
import { sendEmail } from '@/lib/email';

const schema = z.object({ email: z.string().trim().toLowerCase().email().max(254) });

/** Always answers the same way so it cannot be used to discover which emails have accounts. */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Cross-site request blocked' }, { status: 403 });
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const parsed = schema.safeParse(await request.json().catch(() => null));
  const reply = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  if (!parsed.success) return reply;
  const { email } = parsed.data;
  if (!(await allowRequest(`forgot-ip:${ip}`, 5, 900)) || !(await allowRequest(`forgot-email:${email}`, 3, 900))) return reply;
  const user = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) return reply;
  const raw = randomBytes(32).toString('base64url');
  await db.$transaction([
    db.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } }),
    db.passwordReset.create({ data: { userId: user.id, tokenHash: createHash('sha256').update(raw).digest('hex'), expiresAt: new Date(Date.now() + 60 * 60 * 1000) } }),
  ]);
  const base = (process.env.NEXT_PUBLIC_STORE_URL ?? '').replace(/\/+$/, '');
  await sendEmail(email, 'HADAF — password reset / استعادة كلمة المرور', `لاستعادة كلمة المرور افتح الرابط التالي (صالح ساعة واحدة):\n${base}/reset?token=${raw}\n\nإذا لم تطلب ذلك فتجاهل الرسالة.\n\n---\nReset your password with this link (valid for 1 hour):\n${base}/reset?token=${raw}\n\nIf you did not request this, ignore this email.`);
  return reply;
}
