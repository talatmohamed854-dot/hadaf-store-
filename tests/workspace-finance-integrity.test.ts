import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = {
    workspaceInvoice: { findFirst: vi.fn(), update: vi.fn() },
    workspacePayment: { aggregate: vi.fn(), create: vi.fn() },
    workspaceExpense: { create: vi.fn() },
    workspaceAuditLog: { create: vi.fn() }
  };
  return {
    getSessionUser: vi.fn(),
    isWorkspaceEntitled: vi.fn(),
    db: {
      workspaceMember: { findUnique: vi.fn() },
      $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
      tx
    }
  };
});

vi.mock("@/lib/auth", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("@/lib/business-manager-access", () => ({ isWorkspaceEntitled: mocks.isWorkspaceEntitled }));
vi.mock("@/lib/db", () => ({ db: mocks.db }));

import { POST as createWorkspaceResource } from "@/app/api/workspaces/[workspaceId]/[resource]/route";

const context = (resource: string) => ({
  params: Promise.resolve({ workspaceId: "workspace-1", resource })
});
const jsonRequest = (body: unknown) => new Request("http://localhost/api/test", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body)
});
const invoiceId = "c1234567890123456789012345";

describe("workspace payment and expense integrity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSessionUser.mockResolvedValue({ id: "owner-1", email: "owner@example.test" });
    mocks.isWorkspaceEntitled.mockResolvedValue(true);
    mocks.db.workspaceMember.findUnique.mockResolvedValue({ role: "OWNER" });
    mocks.db.$transaction.mockImplementation(async (callback: (client: typeof mocks.db.tx) => unknown) => callback(mocks.db.tx));

    mocks.db.tx.workspaceInvoice.findFirst.mockResolvedValue({
      id: invoiceId,
      workspaceId: "workspace-1",
      currency: "USD",
      total: 100,
      status: "SENT"
    });
    mocks.db.tx.workspacePayment.aggregate.mockResolvedValue({ _sum: { amount: 20 } });
    mocks.db.tx.workspacePayment.create.mockResolvedValue({
      id: "payment-1",
      workspaceId: "workspace-1",
      invoiceId,
      amount: 80,
      currency: "USD",
      method: "BANK_TRANSFER",
      note: null
    });
    mocks.db.tx.workspacePayment.create.mockResolvedValue({
      id: "payment-1",
      workspaceId: "workspace-1",
      invoiceId,
      amount: 80,
      currency: "USD",
      method: "BANK_TRANSFER",
      note: null
    });
    mocks.db.tx.workspaceExpense.create.mockResolvedValue({
      id: "expense-1",
      workspaceId: "workspace-1",
      title: "Hosting",
      category: "Software",
      amount: 15,
      currency: "USD",
      status: "PAID"
    });
    mocks.db.tx.workspaceAuditLog.create.mockResolvedValue({ id: "audit-1" });
  });

  it("rejects a payment whose currency does not match the invoice", async () => {
    mocks.db.tx.workspaceInvoice.findFirst.mockResolvedValue(null);

    const response = await createWorkspaceResource(
      jsonRequest({ invoiceId, amount: 10, currency: "EUR", method: "BANK_TRANSFER" }),
      context("payments")
    );

    expect(response?.status).toBe(400);
    expect(mocks.db.tx.workspaceInvoice.findFirst).toHaveBeenCalledWith({
      where: { id: invoiceId, workspaceId: "workspace-1", currency: "EUR", status: { not: "CANCELLED" } }
    });
    expect(mocks.db.tx.workspacePayment.create).not.toHaveBeenCalled();
    expect(mocks.db.tx.workspaceAuditLog.create).not.toHaveBeenCalled();
  });

  it("rejects payments that exceed the invoice's remaining balance", async () => {
    mocks.db.tx.workspacePayment.aggregate.mockResolvedValue({ _sum: { amount: 90 } });

    const response = await createWorkspaceResource(
      jsonRequest({ invoiceId, amount: 11, currency: "USD", method: "BANK_TRANSFER" }),
      context("payments")
    );

    expect(response?.status).toBe(400);
    expect(mocks.db.tx.workspacePayment.aggregate).toHaveBeenCalledWith({
      where: { invoiceId },
      _sum: { amount: true }
    });
    expect(mocks.db.tx.workspacePayment.create).not.toHaveBeenCalled();
    expect(mocks.db.tx.workspaceInvoice.update).not.toHaveBeenCalled();
    expect(mocks.db.tx.workspaceAuditLog.create).not.toHaveBeenCalled();
  });

  it("records a full remaining payment, updates invoice status and audits atomically", async () => {
    const response = await createWorkspaceResource(
      jsonRequest({ invoiceId, amount: 80, currency: "USD", method: "BANK_TRANSFER" }),
      context("payments")
    );
    const body = await response?.json();

    expect(response?.status).toBe(201);
    expect(body.payment).toMatchObject({ id: "payment-1", amount: 80, currency: "USD" });
    expect(mocks.db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.db.tx.workspacePayment.create).toHaveBeenCalledWith({
      data: {
        workspaceId: "workspace-1",
        invoiceId,
        amount: 80,
        currency: "USD",
        method: "BANK_TRANSFER",
        note: undefined
      }
    });
    expect(mocks.db.tx.workspaceInvoice.update).toHaveBeenCalledWith({
      where: { id: invoiceId },
      data: { status: "PAID" }
    });
    expect(mocks.db.tx.workspaceAuditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        workspaceId: "workspace-1",
        actorUserId: "owner-1",
        action: "PAYMENT_RECORDED",
        targetType: "PAYMENT",
        targetId: "payment-1"
      })
    }));
  });

  it("audits a standalone payment without associating it with an invoice", async () => {
    const response = await createWorkspaceResource(
      jsonRequest({ amount: 25, currency: "USD", method: "CASH" }),
      context("payments")
    );

    expect(response?.status).toBe(201);
    expect(mocks.db.tx.workspaceInvoice.findFirst).not.toHaveBeenCalled();
    expect(mocks.db.tx.workspacePayment.create).toHaveBeenCalledWith({
      data: {
        workspaceId: "workspace-1",
        amount: 25,
        currency: "USD",
        method: "CASH",
        note: undefined
      }
    });
    expect(mocks.db.tx.workspaceAuditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        action: "PAYMENT_RECORDED",
        details: expect.objectContaining({ standalone: true, amount: 80 })
      })
    }));
  });

  it("creates an expense and its audit event in the same transaction", async () => {
    const response = await createWorkspaceResource(
      jsonRequest({ title: "Hosting", category: "Software", amount: 15, currency: "USD", status: "PAID" }),
      context("expenses")
    );
    const body = await response?.json();

    expect(response?.status).toBe(201);
    expect(body.expense).toMatchObject({ id: "expense-1", amount: 15, currency: "USD" });
    expect(mocks.db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.db.tx.workspaceExpense.create).toHaveBeenCalledWith({
      data: {
        workspaceId: "workspace-1",
        title: "Hosting",
        category: "Software",
        amount: 15,
        currency: "USD",
        status: "PAID",
        spentAt: undefined,
        note: undefined
      }
    });
    expect(mocks.db.tx.workspaceAuditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        action: "EXPENSE_CREATED",
        targetType: "EXPENSE",
        targetId: "expense-1"
      })
    }));
  });
});
