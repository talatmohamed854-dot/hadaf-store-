import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createHash, randomBytes } from 'node:crypto';
import { db } from '@/lib/db';
import { databaseDeliveryFileIds } from '@/lib/product-delivery';
import { allowRequest } from '@/lib/rate-limit';
import { getPaymentInstructions } from '@/lib/payment-config';
import { getSessionUser } from '@/lib/auth';
import { getDeliveryPolicy } from '@/lib/settings';
import { sendDeliveryEmail, sendOrderCreatedEmail } from '@/lib/email';
import { BUSINESS_MANAGER_PRODUCT_SLUG, FREE_WORKBOOK_PRODUCT_SLUG } from '@/lib/product-slugs';

const checkoutSchema = z.object({ email: z.string().trim().email().max(254), items: z.array(z.object({ productId: z.string().min(1).max(100), quantity: z.number().int().min(1).max(10) })).min(1).max(30) });

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!(await allowRequest(`checkout:${ip}`, 6, 60))) return NextResponse.json({ error: 'Too many checkout attempts. Please wait and try again.' }, { status: 429, headers: { 'Retry-After': '60' } });
  const body = await request.json().catch(() => null);
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid checkout details', details: parsed.error.flatten() }, { status: 400 });
  const quantities = new Map<string, number>();
  for (const item of parsed.data.items) quantities.set(item.productId, Math.min(10, (quantities.get(item.productId) ?? 0) + item.quantity));
  const products = await db.product.findMany({ where: { id: { in: [...quantities.keys()] }, active: true } });
  if (products.length !== quantities.size) return NextResponse.json({ error: 'One or more products are unavailable' }, { status: 400 });
  // Only the Excel trial and the web application are current saleable SKUs.
  // The old paid workbook SKU remains historical and cannot be purchased again.
  if (products.some(p => p.slug !== BUSINESS_MANAGER_PRODUCT_SLUG && p.slug !== FREE_WORKBOOK_PRODUCT_SLUG)) {
    return NextResponse.json({ error: 'This product listing is no longer available for purchase.' }, { status: 409 });
  }
  // The Business Manager is a web-platform licence, not a downloadable file.
  const downloadableProducts = products.filter(p => p.slug === FREE_WORKBOOK_PRODUCT_SLUG);
  if (downloadableProducts.some(p => !p.fileKey)) return NextResponse.json({ error: 'Digital delivery is not configured for one or more products yet.' }, { status: 409 });
  // Reject broken database-backed delivery references before creating an order.
  const databaseFileIds = databaseDeliveryFileIds(downloadableProducts.map(p => p.fileKey));
  if (databaseFileIds === null) {
    return NextResponse.json({ error: 'Digital delivery file is not configured correctly.' }, { status: 409 });
  }
  if (databaseFileIds.length > 0) {
    const uniqueFileIds = [...new Set(databaseFileIds)];
    const availableFiles = await db.storedFile.findMany({
      where: { id: { in: uniqueFileIds }, kind: 'file' },
      select: { id: true },
    });
    if (availableFiles.length !== uniqueFileIds.length) {
      return NextResponse.json({ error: 'Digital delivery file is unavailable. Please contact support.' }, { status: 409 });
    }
  }
  const currency = products[0]?.currency ?? 'USD';
  if (products.some(p => p.currency !== currency)) return NextResponse.json({ error: 'Mixed currencies are not supported in one order' }, { status: 400 });
  if (products.some(p => !Number.isSafeInteger(p.priceCents) || p.priceCents < 0)) return NextResponse.json({ error: 'Invalid product price' }, { status: 400 });
  if (products.some(p => p.slug === FREE_WORKBOOK_PRODUCT_SLUG && p.priceCents !== 0)) {
    return NextResponse.json({ error: 'The HADAF free workbook must remain priced at zero.' }, { status: 409 });
  }
  if (products.some(p => p.slug === BUSINESS_MANAGER_PRODUCT_SLUG && p.priceCents === 0)) {
    return NextResponse.json({ error: 'HADAF Business Manager must be configured as a paid product.' }, { status: 409 });
  }
  const totalCents = products.reduce((sum, p) => sum + p.priceCents * (quantities.get(p.id) ?? 0), 0);
  if (!Number.isSafeInteger(totalCents) || totalCents < 0) return NextResponse.json({ error: 'Invalid order total' }, { status: 400 });

  const sessionUser = await getSessionUser();
  const containsBusinessManager = products.some(product => product.slug === BUSINESS_MANAGER_PRODUCT_SLUG);
  if (containsBusinessManager && !sessionUser) {
    return NextResponse.json({ error: 'Sign in before purchasing HADAF Business Manager so the license can be securely linked to your account.' }, { status: 401 });
  }
  const email = (containsBusinessManager && sessionUser ? sessionUser.email : parsed.data.email).toLowerCase();

  // Free-only carts are fulfilled immediately without payment configuration.
  if (totalCents === 0) {
    const now = new Date();
    const policy = await getDeliveryPolicy();
    const tokenRows = products.map(product => {
      const token = randomBytes(32).toString('base64url');
      return {
        productId: product.id,
        productName: product.name,
        token,
        tokenHash: createHash('sha256').update(token).digest('hex'),
      };
    });
    const publicRef = `HDF-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString('hex').toUpperCase()}`;
    const order = await db.$transaction(async tx => {
      const created = await tx.order.create({
        data: {
          publicRef, userId: sessionUser?.id, email, currency, totalCents,
          status: 'PAID', paymentProvider: 'FREE', paidAt: now,
          items: { create: products.map(p => ({ productId: p.id, quantity: quantities.get(p.id)!, unitPriceCents: p.priceCents })) },
        },
        select: { id: true, publicRef: true, status: true, currency: true, totalCents: true, email: true, createdAt: true },
      });
      await tx.downloadToken.createMany({
        data: tokenRows.map(t => ({
          orderId: created.id,
          productId: t.productId,
          tokenHash: t.tokenHash,
          expiresAt: new Date(now.getTime() + policy.days * 24 * 60 * 60 * 1000),
          maxDownloads: policy.maxDownloads,
        })),
      });
      return created;
    });
    const downloads = tokenRows.map(t => ({
      productName: t.productName,
      url: new URL(`/api/download/${t.token}`, process.env.NEXT_PUBLIC_STORE_URL || request.nextUrl.origin).toString(),
    }));
    void sendDeliveryEmail(email, order.publicRef, downloads);
    return NextResponse.json({ order, downloads, payment: null, nextStep: 'Your free product is ready to download.' }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  }

  // Paid orders still require configured payment instructions.
  const payment = getPaymentInstructions();
  if (!payment) return NextResponse.json({ error: 'Payments are not configured yet. Please contact support.' }, { status: 503 });
  const publicRef = `HDF-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString('hex').toUpperCase()}`;
  const order = await db.order.create({
    data: { publicRef, userId: sessionUser?.id, email, currency, totalCents, items: { create: products.map(p => ({ productId: p.id, quantity: quantities.get(p.id)!, unitPriceCents: p.priceCents })) } },
    select: { id: true, publicRef: true, status: true, currency: true, totalCents: true, email: true, createdAt: true },
  });
  void sendOrderCreatedEmail(email, order.publicRef, `${(order.totalCents / 100).toFixed(2)} ${order.currency}`);
  return NextResponse.json({ order, payment, nextStep: 'Send the exact total to the payment address, then submit your transaction hash (TXID) so the order can be verified.' }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
}
