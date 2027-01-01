import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  db: {
    product: { findMany: vi.fn() },
    storedFile: { findMany: vi.fn() },
    order: { create: vi.fn() },
    downloadToken: { createMany: vi.fn() },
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

import { POST } from '@/app/api/checkout/route';

function request(body: unknown) {
  return new NextRequest('https://store.test/api/checkout', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '127.0.0.1' },
    body: JSON.stringify(body),
  });
}

describe('free product checkout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
    mocks.db.order.create.mockResolvedValue({
      id: 'order-free',
      publicRef: 'HDF-FREE-TEST',
      status: 'PAID',
      currency: 'USD',
      totalCents: 0,
      createdAt: new Date('2026-12-29T12:00:00Z'),
    });
    mocks.db.downloadToken.createMany.mockResolvedValue({ count: 1 });
    const tx = {
      order: { create: mocks.db.order.create },
      downloadToken: { createMany: mocks.db.downloadToken.createMany },
    };
    mocks.db.$transaction.mockImplementation(async (callback: (transaction: any) => unknown) => callback(tx));
    mocks.sendDeliveryEmail.mockResolvedValue(true);
  });

  it('creates a free order and expiring private download without payment setup', async () => {
    const response = await POST(request({
      email: 'Customer@Example.com',
      items: [{ productId: 'prod-free', quantity: 1 }],
    }));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.order.publicRef).toBe('HDF-FREE-TEST');
    expect(body.order.totalCents).toBe(0);
    expect(body.payment).toBeNull();
    expect(body.downloads).toHaveLength(1);
    expect(body.downloads[0].url).toMatch(/^https:\/\/store\.test\/api\/download\/[A-Za-z0-9_-]{40,60}$/);
    expect(mocks.db.order.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: 'PAID', paymentProvider: 'FREE', totalCents: 0, email: 'customer@example.com' }),
    }));
    expect(mocks.db.downloadToken.createMany).toHaveBeenCalledWith(expect.objectContaining({
      data: [expect.objectContaining({ productId: 'prod-free', maxDownloads: 5, expiresAt: expect.any(Date) })],
    }));
    expect(mocks.getPaymentInstructions).not.toHaveBeenCalled();
    expect(mocks.sendDeliveryEmail).toHaveBeenCalledWith('customer@example.com', 'HDF-FREE-TEST', expect.any(Array));
  });

  it('rejects a malformed delivery key before creating an order', async () => {
    mocks.db.product.findMany.mockResolvedValue([{
      id: 'prod-free',
      slug: 'freelancer-business-manager-free', name: 'HADAF Free Edition', priceCents: 0, currency: 'USD', fileKey: 'db:',
    }]);

    const response = await POST(request({
      email: 'customer@example.com',
      items: [{ productId: 'prod-free', quantity: 1 }],
    }));
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error).toMatch(/not configured correctly/i);
    expect(mocks.db.order.create).not.toHaveBeenCalled();
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });

  it('creates a paid platform order without requiring a downloadable file', async () => {
    mocks.getSessionUser.mockResolvedValue({ id: 'user-manager', email: 'manager@example.com', role: 'CUSTOMER' });
    mocks.getPaymentInstructions.mockReturnValue({ asset: 'USDT', network: 'TRC20', address: 'T-test-address' });
    mocks.db.product.findMany.mockResolvedValue([{
      id: 'prod-manager',
      slug: 'hadaf-business-manager',
      name: 'HADAF Business Manager',
      priceCents: 1499,
      currency: 'USD',
      fileKey: null,
    }]);
    mocks.db.order.create.mockResolvedValue({
      id: 'order-manager',
      publicRef: 'HDF-MANAGER-TEST',
      status: 'PENDING',
      currency: 'USD',
      totalCents: 1499,
      createdAt: new Date('2026-12-30T07:00:00Z'),
    });

    const response = await POST(request({
      email: 'ignored@example.com',
      items: [{ productId: 'prod-manager', quantity: 1 }],
    }));

    expect(response.status).toBe(201);
    expect(mocks.db.storedFile.findMany).not.toHaveBeenCalled();
    expect(mocks.db.order.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        userId: 'user-manager',
        email: 'manager@example.com',
        totalCents: 1499,
      }),
    }));
  });

  it('requires a signed-in account before purchasing HADAF Business Manager', async () => {
    mocks.db.product.findMany.mockResolvedValue([{
      id: 'prod-manager',
      slug: 'hadaf-business-manager',
      name: 'HADAF Business Manager',
      priceCents: 1499,
      currency: 'USD',
      fileKey: 'db:file-free',
    }]);

    const response = await POST(request({
      email: 'customer@example.com',
      items: [{ productId: 'prod-manager', quantity: 1 }],
    }));
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toMatch(/sign in/i);
    expect(mocks.getPaymentInstructions).not.toHaveBeenCalled();
    expect(mocks.db.order.create).not.toHaveBeenCalled();
  });

  it('does not treat the historical paid workbook SKU as a web-app license', async () => {
    mocks.db.product.findMany.mockResolvedValue([{
      id: 'prod-legacy-workbook',
      slug: 'freelancer-business-manager',
      name: 'Legacy paid workbook',
      priceCents: 1499,
      currency: 'USD',
      fileKey: null,
    }]);

    const response = await POST(request({
      email: 'customer@example.com',
      items: [{ productId: 'prod-legacy-workbook', quantity: 1 }],
    }));
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error).toMatch(/no longer available/i);
    expect(mocks.db.order.create).not.toHaveBeenCalled();
    expect(mocks.getPaymentInstructions).not.toHaveBeenCalled();
  });

  it('rejects checkout if the free workbook has been assigned a non-zero price', async () => {
    mocks.db.product.findMany.mockResolvedValue([{
      id: 'prod-free',
      slug: 'freelancer-business-manager-free',
      name: 'HADAF Free Edition',
      priceCents: 500,
      currency: 'USD',
      fileKey: 'db:file-free',
    }]);

    const response = await POST(request({
      email: 'customer@example.com',
      items: [{ productId: 'prod-free', quantity: 1 }],
    }));
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error).toMatch(/must remain priced at zero/i);
    expect(mocks.db.order.create).not.toHaveBeenCalled();
    expect(mocks.getPaymentInstructions).not.toHaveBeenCalled();
  });

  it('requires payment configuration for a paid order', async () => {
    mocks.getSessionUser.mockResolvedValue({ id: 'user-manager', email: 'manager@example.com', role: 'CUSTOMER' });
    mocks.db.product.findMany.mockResolvedValue([{
      id: 'prod-paid', slug: 'hadaf-business-manager', name: 'HADAF Business Manager', priceCents: 1499, currency: 'USD', fileKey: null,
    }]);

    const response = await POST(request({
      email: 'customer@example.com',
      items: [{ productId: 'prod-paid', quantity: 1 }],
    }));

    expect(response.status).toBe(503);
    expect(mocks.getPaymentInstructions).toHaveBeenCalled();
    expect(mocks.db.order.create).not.toHaveBeenCalled();
  });
});
