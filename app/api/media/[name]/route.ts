import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const runtime = 'nodejs';

/** Serves product images (kind "image" only; private product files are never served from here). */
export async function GET(_req: Request, context: { params: Promise<{ name: string }> }) {
  const { name } = await context.params;
  if (!/^[a-z0-9]{10,40}$/.test(name)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const f = await db.storedFile.findFirst({ where: { id: name, kind: 'image' }, select: { mime: true, data: true } });
  if (!f) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return new NextResponse(new Uint8Array(f.data), { headers: { 'Content-Type': f.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
}
