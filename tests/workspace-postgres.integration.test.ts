import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

const accessMocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  hasBusinessManagerAccess: vi.fn(),
  hasBusinessManagerPurchase: vi.fn(),
  isWorkspaceEntitled: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  getSessionUser: accessMocks.getSessionUser,
}));

vi.mock("@/lib/business-manager-access", () => ({
  hasBusinessManagerAccess: accessMocks.hasBusinessManagerAccess,
  hasBusinessManagerPurchase: accessMocks.hasBusinessManagerPurchase,
  isWorkspaceEntitled: accessMocks.isWorkspaceEntitled,
}));

import { db } from "@/lib/db";
import { GET as getWorkspaces, POST as createWorkspace } from "@/app/api/workspaces/route";
import {
  GET as getWorkspaceResource,
  POST as createWorkspaceResource,
} from "@/app/api/workspaces/[workspaceId]/[resource]/route";
import { POST as createInvitation } from "@/app/api/workspaces/[workspaceId]/team/route";
import {
  DELETE as archiveClient,
  PATCH as updateClient,
} from "@/app/api/workspaces/[workspaceId]/clients/[clientId]/route";
import { PATCH as updateProject } from "@/app/api/workspaces/[workspaceId]/projects/[projectId]/route";
import { PATCH as updateMember } from "@/app/api/workspaces/[workspaceId]/team/[memberId]/route";

const enabled = process.env.CI_WORKSPACE_DB_TEST === "1";
const workspaceIds: string[] = [];
const userIds: string[] = [];
let owner: { id: string; email: string };
let collaborator: { id: string; email: string };

const jsonRequest = (body: unknown, method = "POST") =>
  new Request("http://localhost/api/test", {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

const workspaceContext = (workspaceId: string, resource: string) => ({
  params: Promise.resolve({ workspaceId, resource }),
});

const teamContext = (workspaceId: string) => ({
  params: Promise.resolve({ workspaceId }),
});

const memberContext = (workspaceId: string, memberId: string) => ({
  params: Promise.resolve({ workspaceId, memberId }),
});

describe.skipIf(!enabled)("workspace API with disposable PostgreSQL", () => {
  beforeAll(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? "");
    const databaseName = databaseUrl.pathname.startsWith("/") ? databaseUrl.pathname.slice(1) : databaseUrl.pathname;
    if (databaseUrl.hostname !== "127.0.0.1" || databaseName !== "hadaf_ci") {
      throw new Error(
        "Refusing workspace integration tests: DATABASE_URL must target the disposable local hadaf_ci database.",
      );
    }
    await db.$connect();
    const suffix = randomUUID();

    const ownerRecord = await db.user.create({
      data: {
        email: `workspace-owner-${suffix}@example.test`,
        passwordHash: "ci-only-not-a-login-credential",
      },
      select: { id: true, email: true },
    });
    owner = ownerRecord;
    userIds.push(owner.id);

    const collaboratorRecord = await db.user.create({
      data: {
        email: `workspace-member-${suffix}@example.test`,
        passwordHash: "ci-only-not-a-login-credential",
      },
      select: { id: true, email: true },
    });
    collaborator = collaboratorRecord;
    userIds.push(collaborator.id);

    accessMocks.getSessionUser.mockResolvedValue({
      ...owner,
      role: "CUSTOMER",
    });
    accessMocks.hasBusinessManagerAccess.mockResolvedValue(true);
    accessMocks.hasBusinessManagerPurchase.mockResolvedValue(true);
    accessMocks.isWorkspaceEntitled.mockResolvedValue(true);
  });

  afterAll(async () => {
    if (workspaceIds.length) {
      await db.workspace.deleteMany({
        where: { id: { in: workspaceIds } },
      });
    }
    if (userIds.length) {
      await db.user.deleteMany({
        where: { id: { in: userIds } },
      });
    }
    await db.$disconnect();
  });

  it("provisions a workspace and completes a tenant-isolated business workflow", async () => {
    // Billing entitlement is mocked only for this isolated test. No Order or
    // payment record is created, and this test cannot access a hosted database.
    const provisionResponse = await createWorkspace(
      jsonRequest({ name: "CI Functional Workspace", currency: "USD" }),
    );
    expect(provisionResponse!.status).toBe(201);
    const provisioned = await provisionResponse!.json();
    const workspaceId = provisioned.workspace.id as string;
    workspaceIds.push(workspaceId);

    const ownerMembership = await db.workspaceMember.findUnique({
      where: {
        workspaceId_userId: { workspaceId, userId: owner.id },
      },
    });
    expect(ownerMembership?.role).toBe("OWNER");

    const workspaceListResponse = await getWorkspaces();
    expect(workspaceListResponse!.status).toBe(200);
    const workspaceList = await workspaceListResponse!.json();
    expect(workspaceList.workspaces).toEqual([
      expect.objectContaining({
        id: workspaceId,
        name: "CI Functional Workspace",
        role: "OWNER",
      }),
    ]);

    // A second tenant and client are used to prove that cross-workspace
    // references and reads cannot leak into the current workspace.
    const foreignWorkspace = await db.workspace.create({
      data: {
        name: "CI Foreign Workspace",
        currency: "EUR",
        ownerId: collaborator.id,
        members: { create: { userId: collaborator.id, role: "OWNER" } },
      },
    });
    workspaceIds.push(foreignWorkspace.id);

    const foreignClient = await db.workspaceClient.create({
      data: {
        workspaceId: foreignWorkspace.id,
        name: "Foreign Tenant Client",
        email: "foreign-client@example.test",
      },
    });

    const clientCreateResponse = await createWorkspaceResource(
      jsonRequest({
        name: "Example Client",
        email: "client@example.test",
        company: "Example Studio",
      }),
      workspaceContext(workspaceId, "clients"),
    );
    expect(clientCreateResponse!.status).toBe(201);
    const client = (await clientCreateResponse!.json()).client;
    expect(client).toMatchObject({
      workspaceId,
      name: "Example Client",
      email: "client@example.test",
    });

    const projectCreateResponse = await createWorkspaceResource(
      jsonRequest({
        name: "Website Project",
        description: "Synthetic CI integration fixture",
        budget: 250,
        clientId: client.id,
      }),
      workspaceContext(workspaceId, "projects"),
    );
    expect(projectCreateResponse!.status).toBe(201);
    const project = (await projectCreateResponse!.json()).project;
    expect(project).toMatchObject({
      workspaceId,
      clientId: client.id,
      name: "Website Project",
      budget: 250,
    });

    const foreignReferenceResponse = await createWorkspaceResource(
      jsonRequest({
        name: "Invalid Cross-Tenant Project",
        budget: 10,
        clientId: foreignClient.id,
      }),
      workspaceContext(workspaceId, "projects"),
    );
    expect(foreignReferenceResponse!.status).toBe(400);

    const invoiceCreateResponse = await createWorkspaceResource(
      jsonRequest({
        clientId: client.id,
        number: "CI-INV-001",
        subtotal: 100,
        tax: 10,
        currency: "USD",
        dueDate: "2099-12-31",
      }),
      workspaceContext(workspaceId, "invoices"),
    );
    expect(invoiceCreateResponse!.status).toBe(201);
    const invoice = (await invoiceCreateResponse!.json()).invoice;
    expect(invoice).toMatchObject({
      workspaceId,
      clientId: client.id,
      number: "CI-INV-001",
      subtotal: 100,
      tax: 10,
      total: 110,
      status: "SENT",
    });

    const duplicateInvoiceResponse = await createWorkspaceResource(
      jsonRequest({
        clientId: client.id,
        number: "CI-INV-001",
        subtotal: 50,
        tax: 0,
        currency: "USD",
      }),
      workspaceContext(workspaceId, "invoices"),
    );
    expect(duplicateInvoiceResponse!.status).toBe(409);

    const paymentResponse = await createWorkspaceResource(
      jsonRequest({
        invoiceId: invoice.id,
        amount: 40,
        currency: "USD",
        method: "BANK_TRANSFER",
        note: "Synthetic partial payment",
      }),
      workspaceContext(workspaceId, "payments"),
    );
    expect(paymentResponse!.status).toBe(201);
    expect((await paymentResponse!.json()).payment.amount).toBe(40);

    const overpaymentResponse = await createWorkspaceResource(
      jsonRequest({
        invoiceId: invoice.id,
        amount: 71,
        currency: "USD",
        method: "BANK_TRANSFER",
      }),
      workspaceContext(workspaceId, "payments"),
    );
    expect(overpaymentResponse!.status).toBe(400);
    expect(
      await db.workspacePayment.count({ where: { workspaceId, invoiceId: invoice.id } }),
    ).toBe(1);

    const expenseResponse = await createWorkspaceResource(
      jsonRequest({
        title: "Software Subscription",
        category: "Software",
        amount: 15,
        currency: "USD",
        status: "PAID",
      }),
      workspaceContext(workspaceId, "expenses"),
    );
    expect(expenseResponse!.status).toBe(201);

    const pendingExpenseResponse = await createWorkspaceResource(
      jsonRequest({
        title: "Pending Service",
        category: "Operations",
        amount: 7,
        currency: "USD",
        status: "PENDING",
      }),
      workspaceContext(workspaceId, "expenses"),
    );
    expect(pendingExpenseResponse!.status).toBe(201);

    const [clientsResponse, projectsResponse, invoicesResponse, paymentsResponse, expensesResponse] =
      await Promise.all([
        getWorkspaceResource(new Request("http://localhost"), workspaceContext(workspaceId, "clients")),
        getWorkspaceResource(new Request("http://localhost"), workspaceContext(workspaceId, "projects")),
        getWorkspaceResource(new Request("http://localhost"), workspaceContext(workspaceId, "invoices")),
        getWorkspaceResource(new Request("http://localhost"), workspaceContext(workspaceId, "payments")),
        getWorkspaceResource(new Request("http://localhost"), workspaceContext(workspaceId, "expenses")),
      ]);

    expect((await clientsResponse!.json()).clients).toHaveLength(1);
    expect((await projectsResponse!.json()).projects).toHaveLength(1);
    const listedInvoices = (await invoicesResponse!.json()).invoices;
    expect(listedInvoices).toHaveLength(1);
    expect(listedInvoices[0]).toMatchObject({ status: "PARTIAL", total: 110 });
    expect((await paymentsResponse!.json()).payments).toHaveLength(1);
    expect((await expensesResponse!.json()).expenses).toHaveLength(2);

    const overviewResponse = await getWorkspaceResource(
      new Request("http://localhost"),
      workspaceContext(workspaceId, "overview"),
    );
    expect(overviewResponse!.status).toBe(200);
    const overview = await overviewResponse!.json();
    expect(overview.summary).toMatchObject({
      clients: 1,
      projects: 1,
      activeProjects: 1,
      invoices: 1,
      openInvoices: 1,
      overdueInvoices: 0,
    });
    expect(overview.reports).toEqual([
      expect.objectContaining({
        currency: "USD",
        revenue: 40,
        receivables: 70,
        expenses: 15,
        netCash: 25,
      }),
    ]);

    const reportsResponse = await getWorkspaceResource(
      new Request("http://localhost"),
      workspaceContext(workspaceId, "reports"),
    );
    const reports = await reportsResponse!.json();
    expect(reports.reports).toEqual([
      expect.objectContaining({
        currency: "USD",
        revenue: 40,
        receivables: 70,
        expenses: 15,
        netCash: 25,
      }),
    ]);

    const foreignReadResponse = await getWorkspaceResource(
      new Request("http://localhost"),
      workspaceContext(foreignWorkspace.id, "clients"),
    );
    expect(foreignReadResponse!.status).toBe(404);

    // Team writes use the real PostgreSQL membership and audit records.
    const memberMembership = await db.workspaceMember.create({
      data: {
        workspaceId,
        userId: collaborator.id,
        role: "MEMBER",
      },
    });

    accessMocks.getSessionUser.mockResolvedValue({
      ...collaborator,
      role: "CUSTOMER",
    });
    const memberInviteResponse = await createInvitation(
      jsonRequest({ email: "blocked-invite@example.test", role: "MEMBER" }),
      teamContext(workspaceId),
    );
    expect(memberInviteResponse!.status).toBe(403);

    accessMocks.getSessionUser.mockResolvedValue({
      ...owner,
      role: "CUSTOMER",
    });
    const ownerInviteResponse = await createInvitation(
      jsonRequest({ email: `invite-${randomUUID()}@example.test`, role: "MEMBER" }),
      teamContext(workspaceId),
    );
    expect(ownerInviteResponse!.status).toBe(201);
    const invitationBody = await ownerInviteResponse!.json();
    expect(invitationBody.delivery).toBe("MANUAL_LINK");
    expect(invitationBody.invitePath).toMatch(/^\/workspace\/accept-invitation\?token=[a-f0-9]{64}$/);
    const storedInvitation = await db.workspaceInvitation.findUnique({
      where: { id: invitationBody.invitation.id },
    });
    expect(storedInvitation?.tokenHash).toMatch(/^[a-f0-9]{64}$/);

    const roleUpdateResponse = await updateMember(
      jsonRequest({ role: "ADMIN" }, "PATCH"),
      memberContext(workspaceId, memberMembership.id),
    );
    expect(roleUpdateResponse!.status).toBe(200);
    const updatedMembership = await db.workspaceMember.findUnique({
      where: { id: memberMembership.id },
    });
    expect(updatedMembership?.role).toBe("ADMIN");

    const projectUpdateResponse = await updateProject(
      jsonRequest({ status: "COMPLETED" }, "PATCH"),
      { params: Promise.resolve({ workspaceId, projectId: project.id }) },
    );
    expect(projectUpdateResponse!.status).toBe(200);
    expect((await projectUpdateResponse!.json()).project.status).toBe("COMPLETED");

    const overviewAfterProjectUpdate = await getWorkspaceResource(
      new Request("http://localhost"),
      workspaceContext(workspaceId, "overview"),
    );
    expect((await overviewAfterProjectUpdate!.json()).summary).toMatchObject({
      activeProjects: 0,
      completedProjects: 1,
    });

    const clientUpdateResponse = await updateClient(
      jsonRequest({ company: "Updated Example Studio" }, "PATCH"),
      { params: Promise.resolve({ workspaceId, clientId: client.id }) },
    );
    expect(clientUpdateResponse!.status).toBe(200);
    expect((await clientUpdateResponse!.json()).client.company).toBe("Updated Example Studio");

    const archiveResponse = await archiveClient(
      new Request("http://localhost", { method: "DELETE" }),
      { params: Promise.resolve({ workspaceId, clientId: client.id }) },
    );
    expect(archiveResponse!.status).toBe(200);
    const clientsAfterArchive = await getWorkspaceResource(
      new Request("http://localhost"),
      workspaceContext(workspaceId, "clients"),
    );
    expect((await clientsAfterArchive!.json()).clients).toHaveLength(0);

    // Archiving is soft-delete: existing project and invoice history stays readable.
    const invoicesAfterArchive = await getWorkspaceResource(
      new Request("http://localhost"),
      workspaceContext(workspaceId, "invoices"),
    );
    expect((await invoicesAfterArchive!.json()).invoices).toHaveLength(1);

    const auditActions = await db.workspaceAuditLog.findMany({
      where: { workspaceId },
      select: { action: true },
    });
    const actions = auditActions.map((entry) => entry.action);
    for (const action of [
      "WORKSPACE_CREATED",
      "CLIENT_CREATED",
      "PROJECT_CREATED",
      "INVOICE_CREATED",
      "PAYMENT_RECORDED",
      "EXPENSE_CREATED",
      "PROJECT_UPDATED",
      "CLIENT_UPDATED",
      "CLIENT_ARCHIVED",
      "INVITATION_CREATED",
      "MEMBER_ROLE_CHANGED",
    ]) {
      expect(actions).toContain(action);
    }

    // The suite uses mocked billing entitlement, not a fabricated paid order.
    expect(await db.order.count({ where: { userId: owner.id } })).toBe(0);
  });
});
