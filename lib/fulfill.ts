import { createHash, randomBytes } from 'node:crypto';
import { db } from '@/lib/db';
import { getDeliveryPolicy } from '@/lib/settings';
import { BUSINESS_MANAGER_PRODUCT_SLUG, FREE_WORKBOOK_PRODUCT_SLUG } from '@/lib/product-slugs';


export type DeliveryLink = { productName: string; url: string };
export type FulfillResult =
  | { ok: true; alreadyProcessed: boolean; email?: string; links: DeliveryLink[] }
  | { ok: false; status: number; error: string };

export function downloadUrl(rawToken: string) {
  const base = (process.env.NEXT_PUBLIC_STORE_URL ?? '').replace(/\/+$/, '');
  return `${base}/api/download/${rawToken}`;
}

function newToken() {
  const raw = randomBytes(32).toString('base64url');
  return { raw, hash: createHash('sha256').update(raw).digest('hex') };
}

type Options = {
  orderRef: string;
  eventId: string;
  eventType: string;
  provider: string;
  paymentRef?: string | null;
  expected?: { amountCents: number; currency: string };
};

/** Single place where a PENDING order becomes PAID and download tokens are created (atomic + idempotent). */
export async function fulfillOrder(o: Options): Promise<FulfillResult> {
  const order = await db.order.findUnique({
    where: { publicRef: o.orderRef },
    include: { items: { include: { product: { select: { name: true, slug: true, fileKey: true } } } } },
  });
  if (!order) return { ok: false, status: 404, error: 'Order not found' };
  if (o.expected && (order.totalCents !== o.expected.amountCents || order.currency.toUpperCase() !== o.expected.currency.toUpperCase())) {
    return { ok: false, status: 409, error: 'Payment amount or currency mismatch' };
  }
  if (order.status === 'PAID') return { ok: true, alreadyProcessed: true, links: [] };
  if (order.status !== 'PENDING') return { ok: false, status: 409, error: 'Order is not payable' };

  const now = new Date();
  const policy = await getDeliveryPolicy();
  const TOKEN_TTL_MS = policy.days * 24 * 60 * 60 * 1000;
  const MAX_DOWNLOADS = policy.maxDownloads;
  const downloadableItems = order.items.filter(item => item.product.slug === FREE_WORKBOOK_PRODUCT_SLUG && Boolean(item.product.fileKey));
  const tokens = downloadableItems.map(item => ({ item, ...newToken() }));
  try {
    await db.$transaction(async tx => {
      await tx.paymentEvent.create({ data: { eventId: o.eventId, orderRef: order.publicRef, eventType: o.eventType } });
      const updated = await tx.order.updateMany({
        where: { id: order.id, status: 'PENDING' },
        data: { status: 'PAID', paidAt: now, paymentProvider: o.provider, paymentRef: o.paymentRef ?? null },
      });
      if (updated.count !== 1) throw new Error('ORDER_STATE_CHANGED');
      if (tokens.length > 0) {
        await tx.downloadToken.createMany({
          data: tokens.map(t => ({ orderId: order.id, productId: t.item.productId, tokenHash: t.hash, expiresAt: new Date(now.getTime() + TOKEN_TTL_MS), maxDownloads: MAX_DOWNLOADS })),
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'ORDER_STATE_CHANGED') return { ok: true, alreadyProcessed: true, links: [] };
    const code = typeof error === 'object' && error !== null && 'code' in error ? (error as { code?: string }).code : undefined;
    if (code === 'P2002') {
      const target = (error as { meta?: { target?: unknown } }).meta?.target;
      const targetText = Array.isArray(target) ? target.join(',') : String(target ?? '');
      if (targetText.includes('paymentRef')) return { ok: false, status: 409, error: 'This transaction hash is already attached to another paid order.' };
      return { ok: true, alreadyProcessed: true, links: [] };
    }
    throw error;
  }
  return { ok: true, alreadyProcessed: false, email: order.email, links: tokens.map(t => ({ productName: t.item.product.name, url: downloadUrl(t.raw) })) };
}

/** Creates fresh download links for an already-paid order (e.g. the customer lost the first link). Old links keep working until they expire. */
export async function reissueLinks(orderRef: string): Promise<FulfillResult> {
  const order = await db.order.findUnique({
    where: { publicRef: orderRef },
    include: { items: { include: { product: { select: { name: true, slug: true, fileKey: true } } } } },
  });
  if (!order) return { ok: false, status: 404, error: 'Order not found' };
  if (order.status !== 'PAID') return { ok: false, status: 409, error: 'Only paid orders can receive download links' };
  const now = new Date();
  const policy = await getDeliveryPolicy();
  const TOKEN_TTL_MS = policy.days * 24 * 60 * 60 * 1000;
  const MAX_DOWNLOADS = policy.maxDownloads;
  const downloadableItems = order.items.filter(item => item.product.slug !== BUSINESS_MANAGER_PRODUCT_SLUG && Boolean(item.product.fileKey));
  const tokens = downloadableItems.map(item => ({ item, ...newToken() }));
  if (tokens.length === 0) return { ok: true, alreadyProcessed: false, email: order.email, links: [] };
  await db.downloadToken.createMany({
    data: tokens.map(t => ({ orderId: order.id, productId: t.item.productId, tokenHash: t.hash, expiresAt: new Date(now.getTime() + TOKEN_TTL_MS), maxDownloads: MAX_DOWNLOADS })),
  });
  return { ok: true, alreadyProcessed: false, email: order.email, links: tokens.map(t => ({ productName: t.item.product.name, url: downloadUrl(t.raw) })) };
}
