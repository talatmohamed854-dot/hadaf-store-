import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { db } from '@/lib/db';

const COOKIE = 'hadaf_session';
const MAX_AGE = 60 * 60 * 24 * 7;
export type SessionUser = { id: string; email: string; role: 'CUSTOMER' | 'ADMIN' };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error('AUTH_SECRET must be set to 32+ random characters');
  return new TextEncoder().encode(s);
}
export const hashPassword = (password: string) => bcrypt.hash(password, 12);
// Used to keep login timing similar when the email does not exist.
const DUMMY_HASH = '$2a$12$C6UzMDM.H6dfI/f/IKcEeO5qQ8zq1mJ3v5Jr5mD0m6o1kqf0xQe2K';
export async function verifyPassword(password: string, hash: string | null) { return bcrypt.compare(password, hash ?? DUMMY_HASH).then(ok => ok && hash !== null); }

export async function createSession(user: { id: string; role: 'CUSTOMER' | 'ADMIN' }) {
  const token = await new SignJWT({ role: user.role }).setProtectedHeader({ alg: 'HS256' }).setSubject(user.id).setIssuedAt().setExpirationTime(`${MAX_AGE}s`).sign(secret());
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: MAX_AGE });
}
export async function clearSession() { (await cookies()).delete(COOKIE); }

/** Reads the cookie and re-checks the user and role in the database on every call. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] });
    if (!payload.sub) return null;
    const user = await db.user.findUnique({ where: { id: payload.sub }, select: { id: true, email: true, role: true } });
    return user;
  } catch { return null; }
}
