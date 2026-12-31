import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = {
    workspaceInvoice: { findFirst: vi.fn(), update: vi.fn() },
    workspaceAuditLog: { create: vi.fn() },
  };
  return {
    getSessionUser: vi.fn(),
    isWorkspaceEntitled: vi.fn(),
    db: {
      workspaceMember: { findUnique: vi.fn() },
      workspaceInvoice: { findFirst: vi.fn(), findMany: vi.fn() },
      workspaceClient: { count: vi.fn() },
      workspaceProject: { findMany: vi.fn() },
      workspacePayment: { findMany: vi.fn() },
      workspaceExpense: { findMany: vi.fn() },
      workspaceAuditLog: { findMany: vi.fn(), create: vi.fn() },
      $transaction: vi.fn(),
      tx,
    },
  };
});

vi.mock("@/lib/auth", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("@/lib/business-manager-access", () => ({ isWorkspaceEntitled: mocks.isWorkspaceEntitled }));
vi.mock("@/lib/db", () => ({ db: mocks.db }));

import { GET as getWorkspaceResource, PATCH as updateWorkspaceResource } from "@/app/api/workspaces/[workspaceId]/[resource]/route";

const overviewContext = {
  params: Promise.resolve({ workspaceId: "workspace-1", resource: "overview" }),
};
const invoiceContext = {
  params: Promise.resolve({ workspaceId: "workspace-1", resource: "invoices" }),
};
const patchRequest = (body: unknown) => new Request("http://localhost/api/workspaces/workspace-1/invoices", {
  method: "PATCH",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

describe("HADAF phase-two workspace analytics and invoice controls", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSessionUser.mockResolvedValue({ id: "owner-1", email: "owner@example.test", role: "CUSTOMER" });
    mocks.isWorkspaceEntitled.mockResolvedValue(true);
    mocks.db.workspaceMember.findUnique.mockResolvedValue({ workspaceId: "workspace-1", role: "OWNER" });
    mocks.db.workspaceClient.count.mockResolvedValue(2);
    mocks.db.workspaceProject.findMany.mockResolvedValue([{ status: "ACTIVE" }, { status: "COMPLETED" }]);
    mocks.db.workspaceInvoice.findMany.mockResolvedValue([
      {
        id: "c1234567890123456789012345",
        status: "SENT",
        currency: "USD",
        total: 100,
        dueDate: new Date(Date.now() + 86_400_000),
        payments: [{ amount: 20 }],
      },
      {
        id: "invoice-cancelled",
        status: "CANCELLED",
        currency: "USD",
        total: 50,
        dueDate: null,
        payments: [],
      },
    ]);
    mocks.db.workspacePayment.findMany.mockResolvedValue([{ amount: 20, currency: "USD" }]);
    mocks.db.workspaceExpense.findMany.mockResolvedValue([
      { amount: 5, currency: "USD", status: "PAID" },
      { amount: 3, currency: "USD", status: "PENDING" },
    ]);
    mocks.db.workspaceAuditLog.findMany.mockResolvedValue([
      { id: "activity-1", action: "CLIENT_CREATED", actorEmail: "owner@example.test", targetType: "CLIENT", createdAt: new Date() },
    ]);
    mocks.db.tx.workspaceInvoice.findFirst.mockResolvedValue({
      id: "c1234567890123456789012345",
      number: "INV-1",
      status: "SENT",
      payments: [],
    });
    mocks.db.tx.workspaceInvoice.update.mockResolvedValue({
      id: "c1234567890123456789012345",
      number: "INV-1",
      status: "CANCELLED",
    });
    mocks.db.tx.workspaceAuditLog.create.mockResolvedValue({ id: "audit-1" });
    mocks.db.$transaction.mockImplementation(async (callback: (tx: typeof mocks.db.tx) => unknown) => callback(mocks.db.tx));
  });

  it("returns KPI counts, currency-separated finance and recent activity", async () => {
    const response = await getWorkspaceResource(new Request("http://localhost"), overviewContext);
    const body = await response?.json();

    expect(response?.status).toBe(200);
    expect(body.summary).toMatchObject({
      clients: 2,
      projects: 2,
      activeProjects: 1,
      completedProjects: 1,
      invoices: 1,
      openInvoices: 1,
      overdueInvoices: 0,
    });
    expect(body.reports).toEqual([
      expect.objectContaining({
        currency: "USD",
        revenue: 20,
        receivables: 80,
        expenses: 5,
        netCash: 15,
      }),
    ]);
    expect(body.recentActivity).toHaveLength(1);
  });

  it("cancels an unpaid invoice and writes an audit event in the same transaction", async () => {
    const response = await updateWorkspaceResource(patchRequest({ id: "c1234567890123456789012345", status: "CANCELLED" }), invoiceContext);
    const body = await response?.json();

    expect(response?.status).toBe(200);
    expect(body.invoice.status).toBe("CANCELLED");
    expect(mocks.db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.db.tx.workspaceInvoice.update).toHaveBeenCalledWith({
      where: { id: "c1234567890123456789012345" },
      data: { status: "CANCELLED" },
    });
    expect(mocks.db.tx.workspaceAuditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: "INVOICE_CANCELLED", targetId: "c1234567890123456789012345" }),
    }));
  });

  it("refuses to cancel an invoice that already has payments", async () => {
    mocks.db.tx.workspaceInvoice.findFirst.mockResolvedValue({
      id: "c1234567890123456789012345",
      number: "INV-1",
      status: "PARTIAL",
      payments: [{ amount: 20 }],
    });

    const response = await updateWorkspaceResource(patchRequest({ id: "c1234567890123456789012345", status: "CANCELLED" }), invoiceContext);

    expect(response?.status).toBe(409);
    expect(mocks.db.tx.workspaceInvoice.update).not.toHaveBeenCalled();
    expect(mocks.db.tx.workspaceAuditLog.create).not.toHaveBeenCalled();
  });

  it("requires an owner or admin to cancel an invoice", async () => {
    mocks.db.workspaceMember.findUnique.mockResolvedValue({ workspaceId: "workspace-1", role: "MEMBER" });

    const response = await updateWorkspaceResource(patchRequest({ id: "c1234567890123456789012345", status: "CANCELLED" }), invoiceContext);

    expect(response?.status).toBe(403);
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });
});
