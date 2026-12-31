import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = {
    workspaceMember: { create: vi.fn() },
    workspaceInvitation: { update: vi.fn() },
    workspaceAuditLog: { create: vi.fn() }
  };
  return {
    getSessionUser: vi.fn(),
    isWorkspaceEntitled: vi.fn(),
    db: {
      workspaceInvitation: { findUnique: vi.fn() },
      $transaction: vi.fn(),
      tx
    }
  };
});

vi.mock("@/lib/auth", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("@/lib/business-manager-access", () => ({ isWorkspaceEntitled: mocks.isWorkspaceEntitled }));
vi.mock("@/lib/db", () => ({ db: mocks.db }));

import { POST as acceptWorkspaceInvitation } from "@/app/api/workspace-invitations/accept/route";

const token = "a".repeat(64);
const invitedUser = { id: "member-1", email: "member@example.test" };
const invitation = () => ({
  id: "invitation-1",
  workspaceId: "workspace-1",
  email: "member@example.test",
  role: "MEMBER",
  tokenHash: "hashed-token",
  expiresAt: new Date(Date.now() + 60_000),
  acceptedAt: null,
  workspace: { id: "workspace-1", name: "HADAF Workspace" }
});
const request = () => new Request("http://localhost/api/workspace-invitations/accept", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ token })
});

describe("workspace invitation acceptance entitlement and audit integrity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSessionUser.mockResolvedValue(invitedUser);
    mocks.isWorkspaceEntitled.mockResolvedValue(true);
    mocks.db.workspaceInvitation.findUnique.mockResolvedValue(invitation());
    mocks.db.$transaction.mockImplementation(async (callback: (client: typeof mocks.db.tx) => unknown) => callback(mocks.db.tx));
    mocks.db.tx.workspaceMember.create.mockResolvedValue({ id: "membership-1" });
    mocks.db.tx.workspaceInvitation.update.mockResolvedValue({ id: "invitation-1", acceptedAt: new Date() });
    mocks.db.tx.workspaceAuditLog.create.mockResolvedValue({ id: "audit-1" });
  });

  it("requires sign-in before looking up an invitation", async () => {
    mocks.getSessionUser.mockResolvedValue(null);

    const response = await acceptWorkspaceInvitation(request());

    expect(response?.status).toBe(401);
    expect(mocks.db.workspaceInvitation.findUnique).not.toHaveBeenCalled();
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });

  it("rejects an invitation addressed to a different account", async () => {
    mocks.getSessionUser.mockResolvedValue({ ...invitedUser, email: "other@example.test" });

    const response = await acceptWorkspaceInvitation(request());

    expect(response?.status).toBe(403);
    expect(mocks.isWorkspaceEntitled).not.toHaveBeenCalled();
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });

  it("does not accept an invitation after the workspace owner's paid entitlement expires or is removed", async () => {
    mocks.isWorkspaceEntitled.mockResolvedValue(false);

    const response = await acceptWorkspaceInvitation(request());

    expect(response?.status).toBe(402);
    expect(mocks.isWorkspaceEntitled).toHaveBeenCalledWith("workspace-1");
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
    expect(mocks.db.tx.workspaceMember.create).not.toHaveBeenCalled();
    expect(mocks.db.tx.workspaceInvitation.update).not.toHaveBeenCalled();
    expect(mocks.db.tx.workspaceAuditLog.create).not.toHaveBeenCalled();
  });

  it("accepts a valid invitation and creates membership, marks it accepted, and audits atomically", async () => {
    const response = await acceptWorkspaceInvitation(request());
    const body = await response?.json();

    expect(response?.status).toBe(200);
    expect(body).toMatchObject({
      success: true,
      workspace: { id: "workspace-1", name: "HADAF Workspace" }
    });
    expect(mocks.isWorkspaceEntitled).toHaveBeenCalledWith("workspace-1");
    expect(mocks.db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.db.tx.workspaceMember.create).toHaveBeenCalledWith({
      data: { workspaceId: "workspace-1", userId: "member-1", role: "MEMBER" }
    });
    expect(mocks.db.tx.workspaceInvitation.update).toHaveBeenCalledWith({
      where: { id: "invitation-1" },
      data: { acceptedAt: expect.any(Date) }
    });
    expect(mocks.db.tx.workspaceAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId: "workspace-1",
        actorUserId: "member-1",
        actorEmail: "member@example.test",
        action: "INVITATION_ACCEPTED",
        targetType: "MEMBER",
        targetId: "member-1",
        details: { email: "member@example.test", role: "MEMBER" }
      })
    });
  });

  it("rejects an expired or previously accepted invitation without writing data", async () => {
    mocks.db.workspaceInvitation.findUnique.mockResolvedValue({
      ...invitation(),
      expiresAt: new Date(Date.now() - 60_000)
    });

    const response = await acceptWorkspaceInvitation(request());

    expect(response?.status).toBe(410);
    expect(mocks.isWorkspaceEntitled).not.toHaveBeenCalled();
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });
});
