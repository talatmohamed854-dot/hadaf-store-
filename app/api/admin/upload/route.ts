import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-auth';

export const runtime = 'nodejs';
const MAX_FILE = 8 * 1024 * 1024;
const MAX_IMAGE = 2 * 1024 * 1024;
const IMAGE_MIME: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const FILE_EXT = new Set(['.pdf', '.zip', '.xlsx', '.xls', '.csv', '.docx', '.pptx', '.txt', '.html']);
const extOf = (name: string) => { const i = name.lastIndexOf('.'); return i < 0 ? '' : name.slice(i).toLowerCase(); };

/** Stores a product file (kind "file", private) or a product image (kind "image", public) in the database. */
export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request); if (denied) return denied;
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'No file provided' }, { status: 400 });
  const ext = extOf(file.name);
  const safeName = file.name.replace(/[^\w.\- ]+/g, '_').slice(0, 100) || 'file';
  if (form?.get('kind') === 'image') {
    if (!IMAGE_MIME[ext] || file.size === 0 || file.size > MAX_IMAGE) return NextResponse.json({ error: 'Images must be PNG, JPG or WEBP, up to 2 MB' }, { status: 400 });
    const row = await db.storedFile.create({ data: { kind: 'image', name: safeName, mime: IMAGE_MIME[ext], size: file.size, data: Buffer.from(await file.arrayBuffer()) }, select: { id: true } });
    return NextResponse.json({ url: `/api/media/${row.id}` }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  }
  if (!FILE_EXT.has(ext) || file.size === 0 || file.size > MAX_FILE) return NextResponse.json({ error: `Allowed: ${[...FILE_EXT].join(' ')} up to 8 MB` }, { status: 400 });
  const row = await db.storedFile.create({ data: { kind: 'file', name: safeName, mime: 'application/octet-stream', size: file.size, data: Buffer.from(await file.arrayBuffer()) }, select: { id: true } });
  return NextResponse.json({ fileKey: `db:${row.id}` }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
}
