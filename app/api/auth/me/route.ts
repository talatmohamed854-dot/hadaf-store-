import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
export async function GET() {
  const user = await getSessionUser();
  return NextResponse.json({ user: user ? { email: user.email, role: user.role } : null }, { headers: { 'Cache-Control': 'no-store' } });
}
