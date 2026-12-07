import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { reissueLinks } from '@/lib/fulfill';
import { sendDeliveryEmail } from '@/lib/email';

export const runtime = 'nodejs';

export async function POST(request: NextRequest, context: { params: Promise<{ ref: string }> }) {
  const denied = await requireAdmin(request); if (denied) return denied;
  const { ref } = await context.params;
  const result = await reissueLinks(ref);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  const emailed = result.email ? await sendDeliveryEmail(result.email, ref, result.links) : false;
  return NextResponse.json({ emailed, email: result.email, links: result.links }, { headers: { 'Cache-Control': 'no-store' } });
}
