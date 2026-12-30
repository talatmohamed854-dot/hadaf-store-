import { NextRequest, NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'node:crypto';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-auth';

export const runtime = 'nodejs';

const MAX_FILE = 8 * 1024 * 1024;
const SHEET_ID = '17aICyzs2dT3zaI1r8zpDprf2K3jx4IQgRxY65sPTAYo';
const FILE_NAME = 'HADAF_Google_Sheets_Free_Manager.xlsx';
const FILE_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const IMPORT_TOKEN_ENV = 'HADAF_ONE_TIME_SHEET_IMPORT_TOKEN';

async function readLimited(response: Response): Promise<Buffer> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Google returned an empty response.');
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_FILE) {
        await reader.cancel();
        throw new Error('The workbook exceeds the 8 MB product-file limit.');
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total);
}

/** Import the configured Google Sheet. Optional capabilityToken makes a server-issued one-time request. */
async function importGoogleSheet(capabilityToken?: string) {
  const target = await db.product.findUnique({
    where: { slug: 'freelancer-business-manager-free' },
    select: { id: true, slug: true, priceCents: true }
  });
  if (!target) return NextResponse.json({ error: 'The free HADAF product was not found.' }, { status: 404 });
  if (target.priceCents !== 0) {
    return NextResponse.json({ error: 'The target product is not configured as free; no changes were made.' }, { status: 409 });
  }

  let response: Response;
  try {
    response = await fetch(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=xlsx`, {
      method: 'GET',
      redirect: 'follow',
      cache: 'no-store',
      headers: { Accept: FILE_MIME },
      signal: AbortSignal.timeout(30000)
    });
  } catch {
    return NextResponse.json({ error: 'The staging server could not reach Google Sheets. No product data was changed.' }, { status: 502 });
  }

  let finalHost = '';
  try { finalHost = new URL(response.url).hostname; } catch { /* validated below */ }
  if (!(finalHost === 'docs.google.com' || finalHost.endsWith('.googleusercontent.com'))) {
    return NextResponse.json({ error: 'Google did not provide a direct workbook download. Check that link access is set to Anyone with the link — Viewer.' }, { status: 403 });
  }
  if (!response.ok) {
    return NextResponse.json({ error: `Google Sheets export failed (HTTP ${response.status}). Check the sheet sharing permission.` }, { status: 502 });
  }

  const contentLength = Number(response.headers.get('content-length') ?? 0);
  if (contentLength > MAX_FILE) {
    return NextResponse.json({ error: 'The workbook exceeds the 8 MB product-file limit.' }, { status: 413 });
  }

  let bytes: Buffer;
  try {
    bytes = await readLimited(response);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not read the Google Sheets export.';
    return NextResponse.json({ error: message }, { status: message.includes('8 MB') ? 413 : 502 });
  }

  const isXlsx = bytes.length > 4
    && bytes[0] === 0x50 && bytes[1] === 0x4b
    && bytes.includes(Buffer.from('[Content_Types].xml'))
    && bytes.includes(Buffer.from('xl/workbook.xml'));
  if (!isXlsx) {
    return NextResponse.json({ error: 'Google did not return a valid XLSX workbook. The sheet may require access approval or export may be blocked.' }, { status: 422 });
  }

  try {
    const product = await db.$transaction(async (tx) => {
      const currentTarget = await tx.product.findUnique({
        where: { slug: 'freelancer-business-manager-free' },
        select: { id: true, priceCents: true }
      });
      if (!currentTarget || currentTarget.priceCents !== 0) throw new Error('The free product changed during import; no changes were made.');

      if (capabilityToken) {
        const tokenHash = createHash('sha256').update(capabilityToken).digest('hex');
        await tx.setting.create({
          data: { key: `one-time-google-sheet-import:${tokenHash}`, value: 'used' }
        });
      }

      const existing = await tx.storedFile.findFirst({
        where: { kind: 'file', name: FILE_NAME, size: bytes.length },
        select: { id: true, data: true }
      });
      const fileId = existing && Buffer.from(existing.data).equals(bytes)
        ? existing.id
        : (await tx.storedFile.create({
            data: { kind: 'file', name: FILE_NAME, mime: FILE_MIME, size: bytes.length, data: Uint8Array.from(bytes) },
            select: { id: true }
          })).id;

      return tx.product.update({
        where: { id: currentTarget.id },
        data: { fileKey: `db:${fileId}` },
        select: { id: true, slug: true, fileKey: true, priceCents: true, active: true }
      });
    });

    return NextResponse.json({
      ok: true,
      fileName: FILE_NAME,
      sizeBytes: bytes.length,
      product,
      message: 'The Google Sheets workbook was imported and attached to the free product. The previous file record was retained for rollback.'
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The workbook could not be attached.';
    if (message.includes('one-time-google-sheet-import')) {
      return NextResponse.json({ error: 'This one-time import link has already been used.' }, { status: 409 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** Admin UI path. */
export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  return importGoogleSheet();
}

/** One-time invocation path for the owner-approved staging import. The token is never returned. */
export async function GET(request: NextRequest) {
  const supplied = new URL(request.url).searchParams.get('token') ?? '';
  const expected = process.env[IMPORT_TOKEN_ENV] ?? '';
  const actualBytes = Buffer.from(supplied);
  const expectedBytes = Buffer.from(expected);
  if (expectedBytes.length < 32 || actualBytes.length !== expectedBytes.length || !timingSafeEqual(actualBytes, expectedBytes)) {
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  return importGoogleSheet(supplied);
}
