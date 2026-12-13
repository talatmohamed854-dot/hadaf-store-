import "server-only";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceAccess } from "@/lib/workspace-access";

/**
 * Workspace-scoped overview data. All monetary figures are restricted to the
 * workspace's configured currency; no foreign-exchange conversion is implied.
 */
export async function getWorkspaceOverview(
  authenticatedUserId: string | null,
  requestedWorkspaceId: string
) {
  const access = await requireWorkspaceAccess(authenticatedUserId, requestedWorkspaceId);
  const workspace = await prisma.workspace.findUnique({
    where: { id: access.workspaceId },
    select: { currency: true }
  });
  if (!workspace) throw new Error("WORKSPACE_NOT_FOUND");

  const now = new Date();
  const [payments, invoices, expenses, activeProjects] = await Promise.all([
    prisma.payment.findMany({
      where: { workspaceId: access.workspaceId, currency: workspace.currency },
      select: { amount: true }
    }),
    prisma.invoice.findMany({
      where: {
        workspaceId: access.workspaceId,
        currency: workspace.currency,
        status: { not: "CANCELLED" }
      },
      include: {
        client: { select: { name: true } },
        payments: { select: { amount: true } }
      },
      orderBy: { createdAt: "desc" }
    }),
    prisma.expense.findMany({
      where: {
        workspaceId: access.workspaceId,
        currency: workspace.currency,
        status: "PAID"
      },
      select: { amount: true }
    }),
    prisma.project.count({
      where: { workspaceId: access.workspaceId, status: "ACTIVE" }
    })
  ]);

  const paidForInvoice = (invoice: (typeof invoices)[number]) =>
    invoice.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
  const revenue = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
  const receivables = invoices.reduce(
    (sum, invoice) => sum + Math.max(0, Number(invoice.total) - paidForInvoice(invoice)),
    0
  );
  const expenseTotal = expenses.reduce((sum, expense) => sum + Number(expense.amount), 0);
  const overdueCount = invoices.filter((invoice) =>
    invoice.dueDate &&
    invoice.dueDate.getTime() < now.getTime() &&
    Number(invoice.total) - paidForInvoice(invoice) > 0
  ).length;

  return {
    currency: workspace.currency,
    revenue: money(revenue),
    receivables: money(receivables),
    expenses: money(expenseTotal),
    netCash: money(revenue - expenseTotal),
    overdueCount,
    activeProjects,
    invoiceCount: invoices.length,
    recentInvoices: invoices.slice(0, 5).map((invoice) => ({
      id: invoice.number,
      client: invoice.client.name,
      dueDate: invoice.dueDate?.toISOString() ?? null,
      total: Number(invoice.total),
      paid: money(paidForInvoice(invoice)),
      status: invoice.status
    }))
  };
}

function money(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
