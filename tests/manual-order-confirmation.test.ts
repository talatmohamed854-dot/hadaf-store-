import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  db: { order: { findUnique: vi.fn() } },
  requireAdmin: vi.fn(),
  fulfillOrder: vi.fn(),
  sendDeliveryEmail: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/lib/admin-auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/fulfill", () => ({ fulfillOrder: mocks.fulfillOrder }));
vi.mock("@/lib/email", () => ({ sendDeliveryEmail: mocks.sendDeliveryEmail }));

import { POST } from "@/app/api/admin/orders/[ref]/confirm/route";

function request(ref = "HDF-TEST") {
  return new NextRequest(`https://store.test/api/admin/orders/${ref}/confirm`, {
    method: "POST",
  });
}

const context = { params: Promise.resolve({ ref: "HDF-TEST" }) };
const validTxId = "a".repeat(64);

describe("manual order confirmation safety", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue(null);
    mocks.db.order.findUnique.mockResolvedValue({
      id: "order-1",
      txId: validTxId,
    });
    mocks.fulfillOrder.mockResolvedValue({
      ok: true,
      alreadyProcessed: false,
      email: "buyer@example.test",
      links: [{ productName: "HADAF Free Workbook", url: "https://store.test/private-download" }],
    });
    mocks.sendDeliveryEmail.mockResolvedValue(true);
  });

  it("rejects confirmation when no transaction reference was submitted", async () => {
    mocks.db.order.findUnique.mockResolvedValue({ id: "order-1", txId: null });

    const response = await POST(request(), context);
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error).toContain("transaction reference");
    expect(mocks.fulfillOrder).not.toHaveBeenCalled();
    expect(mocks.sendDeliveryEmail).not.toHaveBeenCalled();
  });

  it("rejects a malformed transaction reference before changing order status", async () => {
    mocks.db.order.findUnique.mockResolvedValue({ id: "order-1", txId: "not-a-transaction-hash" });

    const response = await POST(request(), context);

    expect(response.status).toBe(409);
    expect(mocks.fulfillOrder).not.toHaveBeenCalled();
  });

  it("confirms only after a valid transaction reference is present", async () => {
    const response = await POST(request(), context);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.paid).toBe(true);
    expect(mocks.fulfillOrder).toHaveBeenCalledWith({
      orderRef: "HDF-TEST",
      eventId: "manual:order-1",
      eventType: "payment.manual_confirmed",
      provider: "manual-usdt",
      paymentRef: validTxId,
    });
    expect(mocks.sendDeliveryEmail).toHaveBeenCalledTimes(1);
  });

  it("returns not found without attempting fulfillment", async () => {
    mocks.db.order.findUnique.mockResolvedValue(null);

    const response = await POST(request(), context);

    expect(response.status).toBe(404);
    expect(mocks.fulfillOrder).not.toHaveBeenCalled();
  });

  it("preserves administrator authorization before reading the order", async () => {
    const denied = new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    mocks.requireAdmin.mockResolvedValue(denied);

    const response = await POST(request(), context);

    expect(response.status).toBe(401);
    expect(mocks.db.order.findUnique).not.toHaveBeenCalled();
    expect(mocks.fulfillOrder).not.toHaveBeenCalled();
  });
});
