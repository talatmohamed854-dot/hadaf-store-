import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = {
    workspace: { create: vi.fn() },
    workspaceAuditLog: { create: vi.fn() }
  };
  return {
    getSessionUser: vi.fn(),
    db: {
      order: { findFirst: vi.fn() },
      $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
      tx
    }
  };
});

vi.mock("@/lib/auth", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("@/lib/db", () => ({ db: mocks.db }));

import { POST as createWorkspace } from "@/app/api/workspaces/route";

const jsonRequest = (body: unknown) => new Request("http://localhost/api/workspaces", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body)
});

describe("workspace provisioning entitlement and audit integrity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSessionUser.mockResolvedValue({ id: "owner-1", email: "owner@example.test" });
    mocks.db.order.findFirst.mockResolvedValue({ id: "paid-order-1" });
    mocks.db.tx.workspace.create.mockResolvedValue({
      id: "workspace-1",
      name: "Studio",
      currency: "USD",
      createdAt: new Date("2026-12-31T00:00:00.000Z")
    });
    mocks.db.tx.workspaceAuditLog.create.mockResolvedValue({ id: "audit-1" });
    mocks.db.$transaction.mockImplementation(async (callback: (client: typeof mocks.db.tx) => unknown) => callback(mocks.db.tx));
  });

  it("requires authentication before checking paid entitlement", async () => {
    mocks.getSessionUser.mockResolvedValue(null);

    const response = await createWorkspace(jsonRequest({ name: "Studio", currency: "USD" }));

    expect(response?.status).toBe(401);
    expect(mocks.db.order.findFirst).not.toHaveBeenCalled();
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });

  it("does not create a workspace for a user without the paid web-app SKU", async () => {
    mocks.db.order.findFirst.mockResolvedValue(null);

    const response = await createWorkspace(jsonRequest({ name: "Studio", currency: "USD" }));

    expect(response?.status).toBe(402);
    expect(mocks.db.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        status: "PAID",
        userId: "owner-1",
        items: {
          some: {
            product: { is: { slug: "hadaf-business-manager" } }
          }
        }
      }),
      select: { id: true }
    }));
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });

  it("creates the workspace, owner membership and audit event in one transaction", async () => {
    const response = await createWorkspace(jsonRequest({ name: "Studio", currency: "USD" }));
    const body = await response?.json();

    expect(response?.status).toBe(201);
    expect(body.workspace).toMatchObject({ id: "workspace-1", name: "Studio", currency: "USD" });
    expect(mocks.db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.db.tx.workspace.create).toHaveBeenCalledWith({
      data: {
        name: "Studio",
        currency: "USD",
        ownerId: "owner-1",
        members: { create: { userId: "owner-1", role: "OWNER" } }
      },
      select: { id: true, name: true, currency: true, createdAt: true }
    });
    expect(mocks.db.tx.workspaceAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId: "workspace-1",
        actorUserId: "owner-1",
        actorEmail: "owner@example.test",
        action: "WORKSPACE_CREATED",
        targetType: "WORKSPACE",
        targetId: "workspace-1",
        details: { name: "Studio", currency: "USD" }
      })
    });
  });
});
