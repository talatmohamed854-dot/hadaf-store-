import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  state: { tokenRows: [] as Array<Record<string, any>>, orderData: null as Record<string, any> | null },
  db: {
    product: { findMany: vi.fn() },
    storedFile: { findMany: vi.fn(), findFirst: vi.fn() },
    order: { create: vi.fn() },
    downloadToken: { createMany: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
  allowRequest: vi.fn(),
  getPaymentInstructions: vi.fn(),
  getSessionUser: vi.fn(),
  getDeliveryPolicy: vi.fn(),
  sendDeliveryEmail: vi.fn(),
  sendOrderCreatedEmail: vi.fn(),
}));

vi.mock('@/lib/db', () => ({ db: mocks.db }));
vi.mock('@/lib/rate-limit', () => ({ allowRequest: mocks.allowRequest }));
vi.mock('@/lib/payment-config', () => ({ getPaymentInstructions: mocks.getPaymentInstructions }));
vi.mock('@/lib/auth', () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock('@/lib/settings', () => ({ getDeliveryPolicy: mocks.getDeliveryPolicy }));
vi.mock('@/lib/email', () => ({
  sendDeliveryEmail: mocks.sendDeliveryEmail,
  sendOrderCreatedEmail: mocks.sendOrderCreatedEmail,
}));

import { POST as checkout } from '@/app/api/checkout/route';
import { GET as download } from '@/app/api/download/[token]/route';

function checkoutRequest() {
  return new NextRequest('https://store.test/api/checkout', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '127.0.0.1' },
    body: JSON.stringify({
      email: 'qa-free-flow@example.invalid',
      items: [{ productId: 'prod-free', quantity: 1 }],
    }),
  });
}

function downloadRequest(token: string) {
  return new NextRequest(`https://store.test/api/download/${token}`);
}

describe('free workbook checkout-to-download flow (isolated mocks)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.tokenRows = [];
    mocks.state.orderData = null;
    mocks.allowRequest.mockResolvedValue(true);
    mocks.getPaymentInstructions.mockReturnValue(null);
    mocks.getSessionUser.mockResolvedValue(null);
    mocks.getDeliveryPolicy.mockResolvedValue({ days: 30, maxDownloads: 5 });
    mocks.db.product.findMany.mockResolvedValue([{
      id: 'prod-free',
      slug: 'freelancer-business-manager-free',
      name: 'HADAF Free Edition',
      priceCents: 0,
      currency: 'USD',
      fileKey: 'db:file-free',
    }]);
    mocks.db.storedFile.findMany.mockResolvedValue([{ id: 'file-free' }]);
    mocks.db.storedFile.findFirst.mockResolvedValue({
      name: 'HADAF-Free-QA.xlsx',
      data: Buffer.from('mock private workbook bytes'),
    });
    mocks.db.order.create.mockImplementation(async ({ data }) => {
      mocks.state.orderData = data;
      return {
        id: 'order-qa-free',
        publicRef: 'HDF-QA-FREE-001',
        status: data.status,
        currency: data.currency,
        totalCents: data.totalCents,
        email: data.email,
        createdAt: new Date('2027-01-01T00:00:00.000Z'),
      };
    });
    mocks.db.downloadToken.createMany.mockImplementation(async ({ data }) => {
      mocks.state.tokenRows = data;
      return { count: data.length };
    });
    mocks.db.downloadToken.findUnique.mockImplementation(async ({ where }) => {
      const token = mocks.state.tokenRows.find(row => row.tokenHash === where.tokenHash);
      if (!token) return null;
      return {
        id: 'token-qa-free',
        tokenHash: token.tokenHash,
        downloads: 0,
        maxDownloads: token.maxDownloads,
        expiresAt: token.expiresAt,
        order: { status: mocks.state.orderData?.status ?? 'PENDING' },
        product: { fileKey: 'db:file-free' },
      };
    });
    mocks.db.downloadToken.updateMany.mockResolvedValue({ count: 1 });
    const tx = {
      order: { create: mocks.db.order.create },
      downloadToken: { createMany: mocks.db.downloadToken.createMany },
    };
    mocks.db.$transaction.mockImplementation(async (callback: (transaction: typeof tx) => unknown) => callback(tx));
    mocks.sendDeliveryEmail.mockResolvedValue(true);
    mocks.sendOrderCreatedEmail.mockResolvedValue(true);
  });

  it('creates a zero-price FREE order and downloads the private workbook through its returned token', async () => {
    const checkoutResponse = await checkout(checkoutRequest());
    const checkoutBody = await checkoutResponse.json();

    expect(checkoutResponse.status).toBe(201);
    expect(checkoutBody.order).toMatchObject({
      publicRef: 'HDF-QA-FREE-001',
      status: 'PAID',
      totalCents: 0,
      currency: 'USD',
      email: 'qa-free-flow@example.invalid',
    });
    expect(mocks.state.orderData).toMatchObject({
      status: 'PAID',
      paymentProvider: 'FREE',
      totalCents: 0,
      email: 'qa-free-flow@example.invalid',
    });
    expect(checkoutBody.payment).toBeNull();
    expect(checkoutBody.downloads).toHaveLength(1);
    expect(mocks.db.$transaction).toHaveBeenCalledTimes(1);
    expect(mocks.db.downloadToken.createMany).toHaveBeenCalledTimes(1);

    const rawToken = new URL(checkoutBody.downloads[0].url).pathname.split('/').pop()!;
    expect(rawToken).toMatch(/^[A-Za-z0-9_-]{40,60}$/);
    expect(mocks.state.tokenRows).toHaveLength(1);
    expect(mocks.state.tokenRows[0].tokenHash).toBe(createHash('sha256').update(rawToken).digest('hex'));
    expect(mocks.state.tokenRows[0].maxDownloads).toBe(5);
    expect(mocks.state.tokenRows[0].expiresAt).toBeInstanceOf(Date);

    const downloadResponse = await download(downloadRequest(rawToken), {
      params: Promise.resolve({ token: rawToken }),
    });
    expect(downloadResponse.status).toBe(200);
    expect(downloadResponse.headers.get('cache-control')).toBe('private, no-store');
    expect(downloadResponse.headers.get('x-content-type-options')).toBe('nosniff');
    expect(downloadResponse.headers.get('content-disposition')).toContain('HADAF-Free-QA.xlsx');
    expect(Buffer.from(await downloadResponse.arrayBuffer()).toString()).toBe('mock private workbook bytes');
    expect(mocks.db.storedFile.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'file-free', kind: 'file' },
    }));
    expect(mocks.db.downloadToken.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: 'token-qa-free', downloads: { lt: 5 } }),
      data: { downloads: { increment: 1 } },
    }));
    expect(mocks.getPaymentInstructions).not.toHaveBeenCalled();
  });
});
