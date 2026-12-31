import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = {
    workspaceInvitation: { upsert: vi.fn() },
    workspaceMember: { update: vi.fn(), delete: vi.fn() },
    workspaceAuditLog: { create: vi.fn() },
  };

  return {
    getSessionUser: vi.fn(),
    isWorkspaceEntitled: vi.fn(),
    db: {
      workspaceMember: { findUnique: vi.fn(), findFirst: vi.fn() },
      workspaceInvitation: { upsert: vi.fn() },
      workspaceAuditLog: { create: vi.fn() },
      user: { findUnique: vi.fn() },
      $transaction: vi.fn(),
      tx,
    },
  };
});

vi.mock("@/lib/auth", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/lib/business-manager-access", () => ({ isWorkspaceEntitled: mocks.isWorkspaceEntitled }));

import { POST as createInvitation } from "@/app/api/workspaces/[workspaceId]/team/route";
import { PATCH as updateMember, DELETE as removeMember } from "@/app/api/workspaces/[workspaceId]/team/[memberId]/route";

const teamContext = { params: Promise.resolve({ workspaceId: "workspace-1" }) };
const memberContext = { params: Promise.resolve({ workspaceId: "workspace-1", memberId: "member-1" }) };
const request = (method: string, body?: unknown) => new Request("http://localhost/api/workspaces/workspace-1/team", {
  method,
  headers: { "content-type": "application/json" },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});
function ensureResponse(response: Response | undefined): asserts response is Response {
  if (!response) throw new Error("Expected route handler to return a response.");
}

describe("HADAF workspace team permissions and audit integrity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSessionUser.mockResolvedValue({ id: "owner-1", email: "owner@example.test" });
    mocks.isWorkspaceEntitled.mockResolvedValue(true);
    mocks.db.workspaceMember.findUnique.mockResolvedValue({ id: "owner-membership", role: "OWNER" });
    mocks.db.workspaceMember.findFirst.mockResolvedValue({
      id: "member-1",
      workspaceId: "workspace-1",
      userId: "member-user-1",
      role: "MEMBER",
      user: { email: "member@example.test" },
    });
    mocks.db.user.findUnique.mockResolvedValue(null);
    mocks.db.tx.workspaceInvitation.upsert.mockResolvedValue({
      id: "invitation-1",
      email: "invitee@example.test",
      role: "MEMBER",
      expiresAt: new Date("2027-01-07T00:00:00.000Z"),
    });
    mocks.db.tx.workspaceMember.update.mockResolvedValue({
      id: "member-1",
      role: "ADMIN",
      user: { email: "member@example.test" },
    });
    mocks.db.tx.workspaceAuditLog.create.mockResolvedValue({ id: "audit-1" });
    mocks.db.tx.workspaceMember.delete.mockResolvedValue({ id: "member-1" });
    mocks.db.$transaction.mockImplementation(async (callback: (tx: typeof mocks.db.tx) => unknown) => callback(mocks.db.tx));
  });

  it("denies a regular member permission to create invitations", async () => {
    mocks.db.workspaceMember.findUnique.mockResolvedValue({ id: "member-membership", role: "MEMBER" });

    const response = await createInvitation(request("POST", { email: "invitee@example.test", role: "MEMBER" }), teamContext);
    ensureResponse(response);

    expect(response.status).toBe(403);
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });

  it("prevents an admin from inviting another admin", async () => {
    mocks.db.workspaceMember.findUnique.mockResolvedValue({ id: "admin-membership", role: "ADMIN" });

    const response = await createInvitation(request("POST", { email: "invitee@example.test", role: "ADMIN" }), teamContext);
    ensureResponse(response);

    expect(response.status).toBe(403);
    expect(mocks.db.user.findUnique).not.toHaveBeenCalled();
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });

  it("creates an owner invitation and its audit event in one transaction", async () => {
    const response = await createInvitation(request("POST", { email: "Invitee@Example.test", role: "ADMIN" }), teamContext);
    ensureResponse(response);
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(mocks.db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.db.tx.workspaceInvitation.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { workspaceId_email: { workspaceId: "workspace-1", email: "invitee@example.test" } },
      create: expect.objectContaining({ workspaceId: "workspace-1", role: "ADMIN" }),
      update: expect.objectContaining({ role: "ADMIN", acceptedAt: null }),
    }));
    expect(mocks.db.tx.workspaceAuditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        action: "INVITATION_CREATED",
        targetType: "INVITATION",
        targetId: "invitation-1",
        details: { email: "invitee@example.test", role: "ADMIN" },
      }),
    }));
    expect(body.invitePath).toMatch(/^\/workspace\/accept-invitation\?token=[a-f0-9]{64}$/);
    expect(body.delivery).toBe("MANUAL_LINK");
  });

  it("lets an owner change a member role with an atomic audit event", async () => {
    const response = await updateMember(request("PATCH", { role: "ADMIN" }), memberContext);
    ensureResponse(response);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.member).toEqual({ id: "member-1", email: "member@example.test", role: "ADMIN" });
    expect(mocks.db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.db.tx.workspaceMember.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "member-1" },
      data: { role: "ADMIN" },
    }));
    expect(mocks.db.tx.workspaceAuditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        action: "MEMBER_ROLE_CHANGED",
        targetType: "MEMBER",
        targetId: "member-user-1",
        details: { email: "member@example.test", from: "MEMBER", to: "ADMIN" },
      }),
    }));
  });

  it("prevents an admin from promoting a member to admin", async () => {
    mocks.db.workspaceMember.findUnique.mockResolvedValue({ id: "admin-membership", role: "ADMIN" });

    const response = await updateMember(request("PATCH", { role: "ADMIN" }), memberContext);
    ensureResponse(response);

    expect(response.status).toBe(403);
    expect(mocks.db.tx.workspaceMember.update).not.toHaveBeenCalled();
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });

  it("prevents an admin from changing an existing admin role", async () => {
    mocks.db.workspaceMember.findUnique.mockResolvedValue({ id: "admin-membership", role: "ADMIN" });
    mocks.db.workspaceMember.findFirst.mockResolvedValue({ id: "member-1", userId: "other-admin", role: "ADMIN" });

    const response = await updateMember(request("PATCH", { role: "MEMBER" }), memberContext);
    ensureResponse(response);

    expect(response.status).toBe(403);
    expect(mocks.db.tx.workspaceMember.update).not.toHaveBeenCalled();
  });

  it("prevents changing the workspace owner's role", async () => {
    mocks.db.workspaceMember.findFirst.mockResolvedValue({ id: "owner-membership", userId: "owner-1", role: "OWNER" });

    const response = await updateMember(request("PATCH", { role: "MEMBER" }), memberContext);
    ensureResponse(response);

    expect(response.status).toBe(403);
    expect(mocks.db.tx.workspaceMember.update).not.toHaveBeenCalled();
  });

  it("allows an admin to remove a regular member with an atomic audit event", async () => {
    mocks.db.workspaceMember.findUnique.mockResolvedValue({ id: "admin-membership", role: "ADMIN" });

    const response = await removeMember(request("DELETE"), memberContext);
    ensureResponse(response);

    expect(response.status).toBe(200);
    expect(mocks.db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.db.tx.workspaceAuditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: "MEMBER_REMOVED", targetId: "member-user-1" }),
    }));
    expect(mocks.db.tx.workspaceMember.delete).toHaveBeenCalledWith({ where: { id: "member-1" } });
  });

  it("prevents an admin from removing another admin", async () => {
    mocks.db.workspaceMember.findUnique.mockResolvedValue({ id: "admin-membership", role: "ADMIN" });
    mocks.db.workspaceMember.findFirst.mockResolvedValue({
      id: "other-admin-membership",
      userId: "other-admin",
      role: "ADMIN",
      user: { email: "other-admin@example.test" },
    });

    const response = await removeMember(request("DELETE"), memberContext);
    ensureResponse(response);

    expect(response.status).toBe(403);
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });
});
