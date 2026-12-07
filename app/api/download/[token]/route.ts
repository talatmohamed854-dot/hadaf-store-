import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { access } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const runtime = 'nodejs';
type Resolved = { filename: string; open: () => BodyInit } | null;

/** "db:<id>" files come from the database (uploaded in the admin); anything else is a file bundled in private-files. */
async function resolveFile(fileKey: string): Promise<Resolved> {
  if (fileKey.startsWith('db:')) {
    const f = await db.storedFile.findFirst({ where: { id: fileKey.slice(3), kind: 'file' }, select: { name: true, data: true } });
    return f ? { filename: f.name, open: () => new Uint8Array(f.data) } : null;
  }
  const root = path.resolve(process.env.PRIVATE_FILES_DIR ?? path.join(process.cwd(), 'private-files'));
  const file = path.resolve(root, fileKey);
  if (!file.startsWith(root + path.sep)) return null;
  try { await access(file); } catch { return null; }
  return { filename: path.basename(file), open: () => Readable.toWeb(createReadStream(file)) as ReadableStream };
}

export async function GET(request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return NextResponse.json({ error: 'Invalid download link' }, { status: 404 });
  const hash = createHash('sha256').update(token).digest('hex');
  const record = await db.downloadToken.findUnique({ where: { tokenHash: hash }, include: { order: true, product: true } });
  if (!record || record.order.status !== 'PAID' || record.expiresAt <= new Date() || record.downloads >= record.maxDownloads) {
    return NextResponse.json({ error: 'Download link expired or unavailable' }, { status: 410 });
  }
  if (!record.product.fileKey) return NextResponse.json({ error: 'Product file is not configured' }, { status: 404 });
  const resolved = await resolveFile(record.product.fileKey);
  if (!resolved) return NextResponse.json({ error: 'Product file unavailable' }, { status: 404 });

  // Atomic limit update prevents simultaneous requests from exceeding the allowance.
  const updated = await db.downloadToken.updateMany({ where: { id: record.id, downloads: { lt: record.maxDownloads }, expiresAt: { gt: new Date() } }, data: { downloads: { increment: 1 } } });
  if (updated.count !== 1) return NextResponse.json({ error: 'Download limit reached' }, { status: 410 });
  const filename = resolved.filename.replace(/[\r\n"\\]/g, '_');
  return new NextResponse(resolved.open(), { status: 200, headers: {
    'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
  } });
}
