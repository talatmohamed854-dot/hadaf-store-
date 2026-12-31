import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
const db = new PrismaClient();

const FREE_SHEET_ID = '17aICyzs2dT3zaI1r8zpDprf2K3jx4IQgRxY65sPTAYo';
const FREE_SHEET_IMPORT_FLAG = 'HADAF_IMPORT_FREE_SHEET_ON_START';
const FREE_SHEET_IMPORT_MARKER = `system:google-sheets-free-product-import:${FREE_SHEET_ID}`;
const FREE_SHEET_FILE_NAME = 'HADAF_Google_Sheets_Free_Manager.xlsx';
const FREE_SHEET_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const MAX_PRODUCT_FILE_BYTES = 8 * 1024 * 1024;

/**
 * One-time, staging-gated migration of the supplied public Google Sheet into
 * private product storage. It fails closed: no product pointer is changed
 * unless Google returns a valid XLSX and the free product is still free.
 */
async function importFreeGoogleSheetOnce() {
  if (process.env[FREE_SHEET_IMPORT_FLAG] !== '1') return;

  const marker = await db.setting.findUnique({ where: { key: FREE_SHEET_IMPORT_MARKER } });
  if (marker?.value === 'done') {
    console.log('HADAF: the Google Sheets free-product import was already completed; skipping.');
    return;
  }

  const target = await db.product.findUnique({
    where: { slug: 'freelancer-business-manager-free' },
    select: { id: true, priceCents: true },
  });
  if (!target) {
    console.error('HADAF: free-product Google Sheets import skipped; target product not found.');
    return;
  }
  if (target.priceCents !== 0) {
    console.error('HADAF: free-product Google Sheets import blocked; target is not priced at zero.');
    return;
  }

  try {
    const downloadUrls = [
      `https://docs.google.com/spreadsheets/d/${FREE_SHEET_ID}/export?format=xlsx`,
      `https://drive.google.com/uc?export=download&id=${FREE_SHEET_ID}`,
    ];
    let response: Response | null = null;
    const attempts: string[] = [];
    const approvedHost = (hostname: string) =>
      hostname === 'docs.google.com'
      || hostname === 'drive.google.com'
      || hostname === 'drive.usercontent.google.com'
      || hostname.endsWith('.googleusercontent.com');

    for (const downloadUrl of downloadUrls) {
      try {
        const candidate = await fetch(downloadUrl, {
          method: 'GET',
          redirect: 'follow',
          cache: 'no-store',
          headers: { Accept: FREE_SHEET_MIME },
          signal: AbortSignal.timeout(30000),
        });
        let finalHost = '';
        try { finalHost = new URL(candidate.url).hostname; } catch { /* checked below */ }
        if (!approvedHost(finalHost)) {
          attempts.push(`unapproved-host:${finalHost || 'unknown'}`);
          await candidate.body?.cancel().catch(() => undefined);
          continue;
        }
        if (!candidate.ok) {
          attempts.push(`HTTP-${candidate.status}`);
          await candidate.body?.cancel().catch(() => undefined);
          continue;
        }
        response = candidate;
        break;
      } catch (error) {
        attempts.push(error instanceof Error ? error.name : 'network-error');
      }
    }

    if (!response) {
      console.error(`HADAF: Google Sheets and Drive export endpoints both failed (${attempts.join(', ')}); free product unchanged.`);
      return;
    }

    const contentLength = Number(response.headers.get('content-length') ?? 0);
    if (contentLength > MAX_PRODUCT_FILE_BYTES) {
      console.error('HADAF: Google Sheets workbook exceeds the 8 MB product-file limit; free product unchanged.');
      return;
    }

    const chunks: Buffer[] = [];
    let total = 0;
    const reader = response.body?.getReader();
    if (!reader) {
      console.error('HADAF: Google Sheets returned an empty workbook response; free product unchanged.');
      return;
    }
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_PRODUCT_FILE_BYTES) {
          await reader.cancel();
          console.error('HADAF: Google Sheets workbook exceeds the 8 MB product-file limit; free product unchanged.');
          return;
        }
        chunks.push(Buffer.from(value));
      }
    } finally {
      reader.releaseLock();
    }
    const bytes = Buffer.concat(chunks, total);
    const isXlsx = bytes.length > 4
      && bytes[0] === 0x50 && bytes[1] === 0x4b
      && bytes.includes(Buffer.from('[Content_Types].xml'))
      && bytes.includes(Buffer.from('xl/workbook.xml'));
    if (!isXlsx) {
      console.error('HADAF: Google did not return a valid XLSX workbook; free product unchanged.');
      return;
    }

    const updatedProduct = await db.$transaction(async (tx) => {
      const stillFree = await tx.product.findUnique({
        where: { slug: 'freelancer-business-manager-free' },
        select: { id: true, priceCents: true },
      });
      if (!stillFree || stillFree.id !== target.id || stillFree.priceCents !== 0) {
        throw new Error('The free product changed during import; no product pointer was changed.');
      }

      const matching = await tx.storedFile.findMany({
        where: { kind: 'file', name: FREE_SHEET_FILE_NAME, size: bytes.length },
        select: { id: true, data: true },
        take: 20,
      });
      const identical = matching.find((item) => Buffer.from(item.data).equals(bytes));
      const storedId = identical?.id ?? (await tx.storedFile.create({
        data: {
          kind: 'file',
          name: FREE_SHEET_FILE_NAME,
          mime: FREE_SHEET_MIME,
          size: bytes.length,
          data: Uint8Array.from(bytes),
        },
        select: { id: true },
      })).id;

      const product = await tx.product.update({
        where: { id: stillFree.id },
        data: { fileKey: `db:${storedId}` },
        select: { slug: true, priceCents: true, active: true, fileKey: true },
      });
      await tx.setting.upsert({
        where: { key: FREE_SHEET_IMPORT_MARKER },
        create: { key: FREE_SHEET_IMPORT_MARKER, value: 'done' },
        update: { value: 'done' },
      });
      return product;
    });

    console.log(`HADAF: Google Sheets workbook imported successfully (${bytes.length} bytes); free product file pointer updated. Product status/price unchanged: ${updatedProduct.active ? 'active' : 'inactive'}, ${updatedProduct.priceCents} cents.`);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown error';
    console.error(`HADAF: Google Sheets import failed; free product unchanged. ${message.slice(0, 240)}`);
  }
}


/** Runs on every start. Idempotent: creates the first admin and the first product only if they do not exist yet. */
async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password && password.length >= 12) {
    const existing = await db.user.findUnique({ where: { email } });
    if (!existing) { await db.user.create({ data: { email, passwordHash: await bcrypt.hash(password, 12), role: 'ADMIN' } }); console.log(`Admin created: ${email}`); }
    else if (existing.role !== 'ADMIN') { await db.user.update({ where: { email }, data: { role: 'ADMIN' } }); console.log(`Admin role granted: ${email}`); }
  }
  // Retire the historical paid workbook from the public catalogue while
  // keeping the Product row and its file pointer for existing paid orders.
  const retiredWorkbook = await db.product.updateMany({
    where: { slug: 'freelancer-business-manager', active: true },
    data: { active: false },
  });
  if (retiredWorkbook.count > 0) {
    console.log('HADAF: retired paid workbook listing deactivated; historical orders and files were preserved.');
  }

  // Create the free workbook catalogue row only when missing. New rows stay
  // inactive until a private workbook is uploaded and verified in product admin.
  const freeSlug = 'freelancer-business-manager-free';
  if (!(await db.product.findUnique({ where: { slug: freeSlug } }))) {
    await db.product.create({ data: {
      slug: freeSlug,
      name: 'HADAF Free Business Manager',
      nameAr: 'مدير أعمال HADAF — النسخة المجانية',
      description: 'A free Excel trial of the HADAF business-management workflow.',
      descriptionAr: 'نسخة Excel مجانية لتجربة أساسيات إدارة الأعمال في HADAF.',
      priceCents: 0,
      currency: 'USD',
      category: 'Free Trial',
      featured: true,
      active: false,
      fileKey: null,
    } });
    console.log('HADAF free workbook trial created as inactive until its private file is verified.');
  }

  // The paid web application is separate from both workbook products.
  // Keep it inactive until product QA and launch approval are complete.
  const appSlug = 'hadaf-business-manager';
  if (!(await db.product.findUnique({ where: { slug: appSlug } }))) {
    await db.product.create({ data: {
      slug: appSlug,
      name: 'HADAF Business Manager',
      nameAr: 'HADAF Business Manager — منصة إدارة الأعمال',
      description: 'A web-based business workspace for managing clients, projects, invoices, payments, expenses, reports and team access.',
      descriptionAr: 'منصة ويب متكاملة لإدارة العملاء والمشاريع والفواتير والمدفوعات والمصروفات والتقارير وأعضاء الفريق.',
      priceCents: 1499,
      currency: 'USD',
      category: 'Business Software',
      featured: false,
      active: false,
      fileKey: null,
    } });
    console.log('HADAF Business Manager web-app product created as inactive at USD 14.99.');
  }

  await importFreeGoogleSheetOnce();
}
main().catch(e => { console.error('Bootstrap failed:', e.message); process.exit(1); }).finally(() => db.$disconnect());
