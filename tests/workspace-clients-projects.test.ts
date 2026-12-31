import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = {
    workspaceClient: { updateMany: vi.fn() },
    workspaceAuditLog: { create: vi.fn() }
  };
  return {
    getSessionUser: vi.fn(),
    isWorkspaceEntitled: vi.fn(),
    db: {
      workspaceMember: { findUnique: vi.fn() },
      workspaceClient: { findFirst: vi.fn() },
      $transaction: vi.fn(),
      tx
    }
  };
});

vi.mock("@/lib/auth", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("@/lib/business-manager-access", () => ({ isWorkspaceEntitled: mocks.isWorkspaceEntitled }));
vi.mock("@/lib/db", () => ({ db: mocks.db }));

import { DELETE as archiveClient } from "@/app/api/workspaces/[workspaceId]/clients/[clientId]/route";
import { POST as createWorkspaceResource } from "@/app/api/workspaces/[workspaceId]/[resource]/route";
import { PATCH as updateProject } from "@/app/api/workspaces/[workspaceId]/projects/[projectId]/route";

const clientContext = {
  params: Promise.resolve({ workspaceId: "workspace-1", clientId: "client-1" })
};
const projectContext = {
  params: Promise.resolve({ workspaceId: "workspace-1", projectId: "project-1" })
};
const resourceContext = {
  params: Promise.resolve({ workspaceId: "workspace-1", resource: "projects" })
};
const jsonRequest = (body: unknown, method = "POST") => new Request("http://localhost/api/test", {
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body)
});

describe("workspace client and project data integrity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSessionUser.mockResolvedValue({ id: "owner-1", email: "owner@example.test" });
    mocks.isWorkspaceEntitled.mockResolvedValue(true);
    mocks.db.workspaceMember.findUnique.mockResolvedValue({ role: "OWNER" });
    mocks.db.workspaceClient.findFirst.mockResolvedValue(null);
    mocks.db.$transaction.mockImplementation(async (callback: (client: typeof mocks.db.tx) => unknown) => callback(mocks.db.tx));
    mocks.db.tx.workspaceClient.updateMany.mockResolvedValue({ count: 1 });
    mocks.db.tx.workspaceAuditLog.create.mockResolvedValue({ id: "audit-1" });
  });

  it("archives a client and records the audit event in one transaction", async () => {
    const response = await archiveClient(new Request("http://localhost", { method: "DELETE" }), clientContext);

    expect(response?.status).toBe(200);
    expect(mocks.db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.db.tx.workspaceClient.updateMany).toHaveBeenCalledWith({
      where: { id: "client-1", workspaceId: "workspace-1", archivedAt: null },
      data: { archivedAt: expect.any(Date) }
    });
    expect(mocks.db.tx.workspaceAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId: "workspace-1",
        actorUserId: "owner-1",
        actorEmail: "owner@example.test",
        action: "CLIENT_ARCHIVED",
        targetType: "CLIENT",
        targetId: "client-1"
      })
    });
  });

  it("does not create an audit event when the client is not found", async () => {
    mocks.db.tx.workspaceClient.updateMany.mockResolvedValue({ count: 0 });

    const response = await archiveClient(new Request("http://localhost", { method: "DELETE" }), clientContext);

    expect(response?.status).toBe(404);
    expect(mocks.db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.db.tx.workspaceAuditLog.create).not.toHaveBeenCalled();
  });

  it("prevents regular members from archiving clients", async () => {
    mocks.db.workspaceMember.findUnique.mockResolvedValue({ role: "MEMBER" });

    const response = await archiveClient(new Request("http://localhost", { method: "DELETE" }), clientContext);

    expect(response?.status).toBe(403);
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });

  it("rejects a project linked to a client outside the current workspace", async () => {
    const response = await createWorkspaceResource(
      jsonRequest({ name: "Project A", clientId: "c1234567890123456789012345", budget: 100 }),
      resourceContext
    );

    expect(response?.status).toBe(400);
    expect(mocks.db.workspaceClient.findFirst).toHaveBeenCalledWith({
      where: { id: "c1234567890123456789012345", workspaceId: "workspace-1", archivedAt: null },
      select: { id: true }
    });
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });

  it("prevents regular members from modifying project records", async () => {
    mocks.db.workspaceMember.findUnique.mockResolvedValue({ role: "MEMBER" });

    const response = await updateProject(
      jsonRequest({ status: "COMPLETED" }, "PATCH"),
      projectContext
    );

    expect(response?.status).toBe(403);
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });
});
