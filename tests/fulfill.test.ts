import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = {
    paymentEvent: { create: vi.fn() },
    order: { updateMany: vi.fn() },
    downloadToken: { createMany: vi.fn() },
  };
  return {
    db: {
      order: { findUnique: vi.fn() },
      downloadToken: { createMany: vi.fn() },
      $transaction: vi.fn(),
      tx,
    },
    getDeliveryPolicy: vi.fn(),
  };
});

vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/lib/settings", () => ({ getDeliveryPolicy: mocks.getDeliveryPolicy }));

import { fulfillOrder, reissueLinks } from "@/lib/fulfill";

const platformItem = {
  id: "item-platform",
  productId: "product-platform",
  product: {
    name: "HADAF Business Manager",
    slug: "hadaf-business-manager",
    fileKey: null,
  },
};
const freeFileItem = {
  id: "item-free",
  productId: "product-free",
  product: {
    name: "HADAF Free Workbook",
    slug: "freelancer-business-manager-free",
    fileKey: "db:file-free",
  },
};

describe("platform licence fulfillment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getDeliveryPolicy.mockResolvedValue({ days: 30, maxDownloads: 5 });
    mocks.db.order.findUnique.mockResolvedValue({
      id: "order-1",
      publicRef: "HDF-TEST",
      status: "PENDING",
      totalCents: 1499,
      currency: "USD",
      email: "buyer@example.test",
      items: [platformItem, freeFileItem],
    });
    mocks.db.tx.paymentEvent.create.mockResolvedValue({ id: "event-1" });
    mocks.db.tx.order.updateMany.mockResolvedValue({ count: 1 });
    mocks.db.tx.downloadToken.createMany.mockResolvedValue({ count: 1 });
    mocks.db.$transaction.mockImplementation(async (callback: (tx: typeof mocks.db.tx) => unknown) => callback(mocks.db.tx));
  });

  it("marks a platform order paid but creates download links only for file products", async () => {
    const result = await fulfillOrder({
      orderRef: "HDF-TEST",
      eventId: "manual:order-1",
      eventType: "payment.manual_confirmed",
      provider: "manual-usdt",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.links).toHaveLength(1);
    expect(result.links[0].productName).toBe("HADAF Free Workbook");
    expect(mocks.db.tx.order.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "order-1", status: "PENDING" },
      data: expect.objectContaining({ status: "PAID" }),
    }));
    expect(mocks.db.tx.downloadToken.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ productId: "product-free" })],
    });
  });

  it("keeps secure file reissue available for an already-paid historical workbook order", async () => {
    const legacyWorkbookItem = {
      id: "item-legacy",
      productId: "product-legacy",
      product: {
        name: "Legacy paid workbook",
        slug: "freelancer-business-manager",
        fileKey: "db:file-legacy",
      },
    };
    mocks.db.order.findUnique.mockResolvedValue({
      id: "order-legacy",
      publicRef: "HDF-LEGACY",
      status: "PAID",
      totalCents: 1200,
      currency: "USD",
      email: "buyer@example.test",
      items: [legacyWorkbookItem],
    });

    const result = await reissueLinks("HDF-LEGACY");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.links).toHaveLength(1);
    expect(result.links[0].productName).toBe("Legacy paid workbook");
    expect(mocks.db.downloadToken.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ productId: "product-legacy" })],
    });
  });

  it("does not create any download token for a platform-only order", async () => {
    mocks.db.order.findUnique.mockResolvedValue({
      id: "order-2",
      publicRef: "HDF-PLATFORM",
      status: "PENDING",
      totalCents: 1499,
      currency: "USD",
      email: "buyer@example.test",
      items: [platformItem],
    });

    const result = await fulfillOrder({
      orderRef: "HDF-PLATFORM",
      eventId: "manual:order-2",
      eventType: "payment.manual_confirmed",
      provider: "manual-usdt",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.links).toEqual([]);
    expect(mocks.db.tx.downloadToken.createMany).not.toHaveBeenCalled();
  });

  it("does not reissue download links for a platform-only order", async () => {
    mocks.db.order.findUnique.mockResolvedValue({
      id: "order-3",
      publicRef: "HDF-PLATFORM",
      status: "PAID",
      totalCents: 1499,
      currency: "USD",
      email: "buyer@example.test",
      items: [platformItem],
    });

    const result = await reissueLinks("HDF-PLATFORM");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.links).toEqual([]);
    expect(mocks.db.downloadToken.createMany).not.toHaveBeenCalled();
  });
});
