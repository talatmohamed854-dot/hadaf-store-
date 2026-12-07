import { NextRequest, NextResponse } from 'next/server';
import { clearSession } from '@/lib/auth';
import { sameOrigin } from '@/lib/csrf';
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Cross-site request blocked' }, { status: 403 });
  await clearSession();
  return NextResponse.json({ ok: true });
}
