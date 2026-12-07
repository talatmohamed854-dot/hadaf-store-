import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { sameOrigin } from '@/lib/csrf';

const deny = (status: number, error: string) => NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

/** Admin access: a logged-in ADMIN session (same-origin for writes) or, for scripts, the server-only x-admin-key. */
export async function requireAdmin(request: NextRequest) {
  const supplied = request.headers.get('x-admin-key');
  if (supplied) {
    const expected = Buffer.from(process.env.ADMIN_API_KEY ?? '', 'utf8');
    const actual = Buffer.from(supplied, 'utf8');
    if (expected.length >= 32 && actual.length === expected.length && timingSafeEqual(expected, actual)) return null;
    return deny(401, 'Unauthorized');
  }
  const user = await getSessionUser();
  if (!user || user.role !== 'ADMIN') return deny(401, 'Unauthorized');
  if (request.method !== 'GET' && !sameOrigin(request)) return deny(403, 'Cross-site request blocked');
  return null;
}
