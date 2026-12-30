import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = {
    workspaceClient: { create: vi.fn() },
    workspaceAuditLog: { create: vi.fn() },
    workspaceMember: { create: vi.fn() },
    workspaceInvitation: { update: vi.fn() }
  };
  return {
    getSessionUser: vi.fn(),
    db: {
      workspaceMember: { findUnique: vi.fn(), findFirst: vi.fn() },
      workspace: { findFirst: vi.fn(), create: vi.fn() },
      order: { findFirst: vi.fn() },
      workspaceClient: { findMany: vi.fn() },
      workspaceInvitation: { findUnique: vi.fn() },
      user: { findUnique: vi.fn() },
      workspaceAuditLog: { create: vi.fn() },
      $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
      tx
    }
  };
});

vi.mock("@/lib/auth", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("@/lib/db", () => ({ db: mocks.db }));

import { GET as getWorkspaceResource, POST as createWorkspaceResource } from "@/app/api/workspaces/[workspaceId]/[resource]/route";
import { POST as createWorkspace } from "@/app/api/workspaces/route";
import { POST as createTeamInvitation } from "@/app/api/workspaces/[workspaceId]/team/route";
import { POST as acceptWorkspaceInvitation } from "@/app/api/workspace-invitations/accept/route";

const context = (workspaceId = "workspace-1", resource = "clients") => ({
  params: Promise.resolve({ workspaceId, resource })
});
const jsonRequest = (body: unknown) => new Request("http://localhost/api/test", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body)
});
const responseBody = (response: Response) => response.json();

describe("workspace API authorization and audit invariants", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSessionUser.mockResolvedValue({ id: "user-1", email: "owner@example.test" });
    mocks.db.workspaceMember.findUnique.mockResolvedValue({ workspaceId: "workspace-1", role: "OWNER" });
    mocks.db.workspace.findFirst.mockResolvedValue({ id: "workspace-1" });
    mocks.db.order.findFirst.mockResolvedValue({ id: "paid-order-1" });
    mocks.db.$transaction.mockImplementation(async callback => callback(mocks.db.tx));
    mocks.db.tx.workspaceClient.create.mockResolvedValue({ id: "client-1", name: "Client A", workspaceId: "workspace-1" });
    mocks.db.tx.workspaceAuditLog.create.mockResolvedValue({ id: "audit-1" });
  });

  it("rejects unauthenticated workspace reads", async () => {
    mocks.getSessionUser.mockResolvedValue(null);
    const response = await getWorkspaceResource(new Request("http://localhost"), context());
    expect(response?.status).toBe(401);
    expect(mocks.db.workspaceClient.findMany).not.toHaveBeenCalled();
  });

  it("does not query tenant data when the user is not a workspace member", async () => {
    mocks.db.workspaceMember.findUnique.mockResolvedValue(null);
    const response = await getWorkspaceResource(new Request("http://localhost"), context());
    expect(response?.status).toBe(404);
    expect(mocks.db.workspaceClient.findMany).not.toHaveBeenCalled();
  });

  it("denies data access when the workspace owner has no active paid entitlement", async () => {
    mocks.db.workspace.findFirst.mockResolvedValue(null);
    const response = await getWorkspaceResource(new Request("http://localhost"), context());
    expect(response?.status).toBe(402);
    expect(mocks.db.workspaceClient.findMany).not.toHaveBeenCalled();
    expect(mocks.db.workspace.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: "workspace-1",
        owner: expect.any(Object)
      })
    }));
  });

  it("does not allow an unlicensed account to create a workspace", async () => {
    mocks.db.order.findFirst.mockResolvedValue(null);
    const response = await createWorkspace(jsonRequest({ name: "New workspace", currency: "USD" }));
    expect(response?.status).toBe(402);
    expect(mocks.db.workspace.create).not.toHaveBeenCalled();
    expect(mocks.db.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        status: "PAID",
        userId: "user-1"
      })
    }));
  });

  it("creates a client and its audit event in the same transaction", async () => {
    const response = await createWorkspaceResource(
      jsonRequest({ name: "Client A", email: "client@example.test" }),
      context()
    );
    expect(response?.status).toBe(201);
    expect(mocks.db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.db.tx.workspaceClient.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ workspaceId: "workspace-1", name: "Client A", email: "client@example.test" })
    });
    expect(mocks.db.tx.workspaceAuditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        workspaceId: "workspace-1",
        actorUserId: "user-1",
        action: "CLIENT_CREATED",
        targetId: "client-1"
      })
    }));
  });

  it("prevents a regular member from inviting an ADMIN", async () => {
    mocks.db.workspaceMember.findUnique.mockResolvedValue({ workspaceId: "workspace-1", role: "MEMBER" });
    const response = await createTeamInvitation(
      jsonRequest({ email: "new-admin@example.test", role: "ADMIN" }),
      { params: Promise.resolve({ workspaceId: "workspace-1" }) }
    );
    expect(response?.status).toBe(403);
    expect(mocks.db.user.findUnique).not.toHaveBeenCalled();
    expect(mocks.db.workspaceInvitation.findUnique).not.toHaveBeenCalled();
  });

  it("rejects invitation acceptance when the signed-in email does not match", async () => {
    mocks.db.workspaceInvitation.findUnique.mockResolvedValue({
      id: "invite-1",
      workspaceId: "workspace-1",
      email: "invited@example.test",
      role: "MEMBER",
      tokenHash: "hash",
      expiresAt: new Date(Date.now() + 60_000),
      acceptedAt: null,
      workspace: { id: "workspace-1", name: "Workspace" }
    });
    const response = await acceptWorkspaceInvitation(
      jsonRequest({ token: "a".repeat(64) })
    );
    expect(response?.status).toBe(403);
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });
});
