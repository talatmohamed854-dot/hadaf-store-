import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isWorkspaceEntitled } from "@/lib/business-manager-access";
import { getWorkspaceInvoiceDisplayStatus, isWorkspaceInvoiceOverdue } from "@/lib/workspace-invoices";

type Context = { params: Promise<{ workspaceId: string; resource: string }> };

async function authorizedWorkspace(workspaceId: string) {
  const user = await getSessionUser();
  if (!user) return { response: NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 }) };
  const membership = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: user.id } },
    select: { workspaceId: true, role: true }
  });
  if (!membership) return { response: NextResponse.json({ error: "لا تملك صلاحية الوصول إلى مساحة العمل هذه." }, { status: 404 }) };
  if (!(await isWorkspaceEntitled(workspaceId))) {
    return { response: NextResponse.json({ error: "ترخيص مساحة العمل غير نشط؛ يلزم وجود طلب مدفوع للمنتج." }, { status: 402 }) };
  }
  return { membership, user };
}

const clientSchema = z.object({
  name: z.string().trim().min(1).max(180),
  email: z.string().trim().email().max(254).optional(),
  phone: z.string().trim().max(40).optional(),
  company: z.string().trim().max(160).optional()
});
const projectSchema = z.object({
  name: z.string().trim().min(1).max(180),
  description: z.string().trim().max(5000).optional(),
  budget: z.number().finite().min(0).max(999999999).default(0),
  clientId: z.string().cuid().optional(),
  dueDate: z.string().datetime().optional()
});
const invoiceSchema = z.object({
  clientId: z.string().cuid(),
  number: z.string().trim().min(1).max(40),
  subtotal: z.number().finite().positive().max(999999999),
  tax: z.number().finite().min(0).max(999999999).default(0),
  currency: z.enum(["USD", "EUR", "GBP", "SAR", "AED", "SDG", "EGP"]).default("USD"),
  dueDate: z.string().date().optional()
});
const paymentSchema = z.object({
  invoiceId: z.string().cuid().optional(),
  amount: z.number().finite().positive().max(999999999),
  currency: z.enum(["USD", "EUR", "GBP", "SAR", "AED", "SDG", "EGP"]).default("USD"),
  method: z.enum(["BANK_TRANSFER", "CASH", "CARD", "OTHER"]).default("OTHER"),
  note: z.string().trim().max(1000).optional()
});
const expenseSchema = z.object({
  title: z.string().trim().min(1).max(180),
  category: z.string().trim().min(1).max(100),
  amount: z.number().finite().positive().max(999999999),
  currency: z.enum(["USD", "EUR", "GBP", "SAR", "AED", "SDG", "EGP"]).default("USD"),
  status: z.enum(["PAID", "PENDING"]).default("PAID"),
  spentAt: z.string().datetime().optional(),
  note: z.string().trim().max(1000).optional()
});

export async function GET(_request: Request, context: Context) {
  const { workspaceId, resource } = await context.params;
  const access = await authorizedWorkspace(workspaceId);
  if ("response" in access) return access.response;

  if (resource === "clients") {
    const clients = await db.workspaceClient.findMany({
      where: { workspaceId, archivedAt: null },
      select: { id: true, name: true, email: true, phone: true, company: true, createdAt: true },
      orderBy: { createdAt: "desc" }
    });
    return NextResponse.json({ clients });
  }
  if (resource === "projects") {
    const projects = await db.workspaceProject.findMany({
      where: { workspaceId },
      include: { client: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" }
    });
    return NextResponse.json({ projects: projects.map(p => ({ ...p, budget: Number(p.budget) })) });
  }
  if (resource === "invoices") {
    const invoices = await db.workspaceInvoice.findMany({
      where: { workspaceId },
      include: { client: { select: { id: true, name: true } }, payments: { select: { amount: true } } },
      orderBy: { createdAt: "desc" }
    });
    return NextResponse.json({ invoices: invoices.map(i => { const paid = i.payments.reduce((sum, p) => sum + Number(p.amount), 0); return { ...i, status: getWorkspaceInvoiceDisplayStatus(i.status, i.dueDate, Number(i.total), paid), subtotal: Number(i.subtotal), tax: Number(i.tax), total: Number(i.total), payments: i.payments.map(p => ({ amount: Number(p.amount) })) }; }) });
  }
  if (resource === "payments") {
    const payments = await db.workspacePayment.findMany({
      where: { workspaceId },
      include: { invoice: { select: { id: true, number: true } } },
      orderBy: { paidAt: "desc" }
    });
    return NextResponse.json({ payments: payments.map(p => ({ ...p, amount: Number(p.amount) })) });
  }
  if (resource === "expenses") {
    const expenses = await db.workspaceExpense.findMany({ where: { workspaceId }, orderBy: { spentAt: "desc" } });
    return NextResponse.json({ expenses: expenses.map(e => ({ ...e, amount: Number(e.amount) })) });
  }
  if (resource === "overview") {
    const [clientCount, projectRows, invoices, payments, expenses, activity] = await Promise.all([
      db.workspaceClient.count({ where: { workspaceId, archivedAt: null } }),
      db.workspaceProject.findMany({ where: { workspaceId }, select: { status: true } }),
      db.workspaceInvoice.findMany({ where: { workspaceId }, include: { payments: { select: { amount: true } } } }),
      db.workspacePayment.findMany({ where: { workspaceId }, select: { amount: true, currency: true } }),
      db.workspaceExpense.findMany({ where: { workspaceId }, select: { amount: true, currency: true, status: true } }),
      access.membership.role === "OWNER" || access.membership.role === "ADMIN"
        ? db.workspaceAuditLog.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" }, take: 6, select: { id: true, action: true, actorEmail: true, targetType: true, createdAt: true } })
        : Promise.resolve([])
    ]);
    const now = new Date();
    const activeProjects = projectRows.filter(p => p.status === "ACTIVE" || p.status === "IN_PROGRESS").length;
    const completedProjects = projectRows.filter(p => p.status === "COMPLETED").length;
    const validInvoices = invoices.filter(i => i.status !== "CANCELLED");
    const overdueInvoices = validInvoices.filter(i => isWorkspaceInvoiceOverdue(
      i.status, i.dueDate, Number(i.total), i.payments.reduce((sum, p) => sum + Number(p.amount), 0), now
    )).length;
    const currencies = Array.from(new Set([
      ...validInvoices.map(i => i.currency),
      ...payments.map(p => p.currency),
      ...expenses.map(e => e.currency)
    ]));
    const reports = currencies.map(currency => {
      const currencyInvoices = validInvoices.filter(i => i.currency === currency);
      const currencyPayments = payments.filter(p => p.currency === currency);
      const currencyExpenses = expenses.filter(e => e.currency === currency && e.status === "PAID");
      const revenue = currencyPayments.reduce((sum, p) => sum + Number(p.amount), 0);
      const receivables = currencyInvoices.reduce((sum, i) => {
        const paid = i.payments.reduce((total, p) => total + Number(p.amount), 0);
        return sum + Math.max(0, Number(i.total) - paid);
      }, 0);
      const expenseTotal = currencyExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
      return {
        currency, revenue, receivables, expenses: expenseTotal, netCash: revenue - expenseTotal,
        overdueCount: currencyInvoices.filter(i => isWorkspaceInvoiceOverdue(
          i.status, i.dueDate, Number(i.total), i.payments.reduce((sum, p) => sum + Number(p.amount), 0), now
        )).length
      };
    });
    return NextResponse.json({
      summary: {
        clients: clientCount, projects: projectRows.length, activeProjects, completedProjects,
        invoices: validInvoices.length,
        openInvoices: validInvoices.filter(i => ["SENT", "PARTIAL"].includes(i.status)).length,
        overdueInvoices
      },
      reports,
      recentActivity: activity
    }, { headers: { "Cache-Control": "no-store" } });
  }
  if (resource === "reports") {
    const [invoices, payments, expenses] = await Promise.all([
      db.workspaceInvoice.findMany({ where: { workspaceId, status: { not: "CANCELLED" } }, include: { payments: { select: { amount: true } } } }),
      db.workspacePayment.findMany({ where: { workspaceId }, select: { amount: true, currency: true } }),
      db.workspaceExpense.findMany({ where: { workspaceId, status: "PAID" }, select: { amount: true, currency: true } })
    ]);
    const currencies = Array.from(new Set([...invoices.map(i => i.currency), ...payments.map(p => p.currency), ...expenses.map(e => e.currency)]));
    const now = new Date();
    const reports = currencies.map(currency => {
      const currencyInvoices = invoices.filter(i => i.currency === currency);
      const currencyPayments = payments.filter(p => p.currency === currency);
      const currencyExpenses = expenses.filter(e => e.currency === currency);
      const revenue = currencyPayments.reduce((sum, p) => sum + Number(p.amount), 0);
      const receivables = currencyInvoices.reduce((sum, i) => {
        const paid = i.payments.reduce((s, p) => s + Number(p.amount), 0);
        return sum + Math.max(0, Number(i.total) - paid);
      }, 0);
      const expenseTotal = currencyExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
      const overdueCount = currencyInvoices.filter(i => isWorkspaceInvoiceOverdue(
        i.status, i.dueDate, Number(i.total), i.payments.reduce((sum, payment) => sum + Number(payment.amount), 0), now
      )).length;
      return { currency, revenue, receivables, expenses: expenseTotal, netCash: revenue - expenseTotal, overdueCount, invoiceCount: currencyInvoices.length };
    });
    return NextResponse.json({ reports });
  }

  return NextResponse.json({ error: "المورد المطلوب غير مدعوم." }, { status: 404 });
}

export async function PATCH(request: Request, context: Context) {
  const { workspaceId, resource } = await context.params;
  const access = await authorizedWorkspace(workspaceId);
  if ("response" in access) return access.response;
  if (resource !== "invoices") return NextResponse.json({ error: "المورد لا يدعم التعديل بهذه الطريقة." }, { status: 404 });
  if (access.membership.role === "MEMBER") {
    return NextResponse.json({ error: "إلغاء الفواتير متاح للمالك والمدير فقط." }, { status: 403 });
  }
  const schema = z.object({ id: z.string().cuid(), status: z.literal("CANCELLED") });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "بيانات إلغاء الفاتورة غير صالحة." }, { status: 400 });

  let result: { error: string; status: number } | { invoice: { id: string; number: string; status: string }; alreadyCancelled: boolean };
  try {
    result = await db.$transaction(async tx => {
      const invoice = await tx.workspaceInvoice.findFirst({
        where: { id: parsed.data.id, workspaceId },
        include: { payments: { select: { amount: true } } }
      });
      if (!invoice) return { error: "الفاتورة غير موجودة في مساحة العمل.", status: 404 };
      if (invoice.status === "CANCELLED") return { invoice, alreadyCancelled: true };
      const paid = invoice.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
      if (paid > 0 || invoice.status === "PAID") {
        return { error: "لا يمكن إلغاء فاتورة لها دفعات مسجلة.", status: 409 };
      }
      const updated = await tx.workspaceInvoice.update({ where: { id: invoice.id }, data: { status: "CANCELLED" } });
      await tx.workspaceAuditLog.create({
        data: {
          workspaceId, actorUserId: access.user.id, actorEmail: access.user.email,
          action: "INVOICE_CANCELLED", targetType: "INVOICE", targetId: invoice.id,
          details: { number: invoice.number, previousStatus: invoice.status }
        }
      });
      return { invoice: updated, alreadyCancelled: false };
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
    if (code === "P2034") {
      return NextResponse.json({ error: "تزامنت عملية دفع مع إلغاء الفاتورة. حدّث البيانات وحاول مجدداً." }, { status: 409 });
    }
    return NextResponse.json({ error: "تعذر إلغاء الفاتورة بأمان. حاول مجدداً." }, { status: 500 });
  }
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({
    success: true, alreadyCancelled: result.alreadyCancelled,
    invoice: { id: result.invoice.id, number: result.invoice.number, status: result.invoice.status }
  });
}

export async function POST(request: Request, context: Context) {
  const { workspaceId, resource } = await context.params;
  const access = await authorizedWorkspace(workspaceId);
  if ("response" in access) return access.response;
  const body = await request.json().catch(() => null);

  if (resource === "clients") {
    const parsed = clientSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "تحقق من بيانات العميل." }, { status: 400 });
    const client = await db.$transaction(async tx => {
      const created = await tx.workspaceClient.create({ data: { workspaceId, ...parsed.data } });
      await tx.workspaceAuditLog.create({ data: { workspaceId, actorUserId: access.user.id, actorEmail: access.user.email, action: "CLIENT_CREATED", targetType: "CLIENT", targetId: created.id, details: { name: created.name } } });
      return created;
    });
    return NextResponse.json({ client }, { status: 201 });
  }
  if (resource === "projects") {
    const parsed = projectSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "تحقق من بيانات المشروع." }, { status: 400 });
    if (parsed.data.clientId) {
      const client = await db.workspaceClient.findFirst({ where: { id: parsed.data.clientId, workspaceId, archivedAt: null }, select: { id: true } });
      if (!client) return NextResponse.json({ error: "العميل المحدد غير موجود في مساحة العمل." }, { status: 400 });
    }
    const project = await db.$transaction(async tx => {
      const created = await tx.workspaceProject.create({
        data: { workspaceId, name: parsed.data.name, description: parsed.data.description, budget: parsed.data.budget, clientId: parsed.data.clientId, dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : undefined },
        include: { client: { select: { id: true, name: true } } }
      });
      await tx.workspaceAuditLog.create({ data: { workspaceId, actorUserId: access.user.id, actorEmail: access.user.email, action: "PROJECT_CREATED", targetType: "PROJECT", targetId: created.id, details: { name: created.name, clientId: created.clientId } } });
      return created;
    });
    return NextResponse.json({ project: { ...project, budget: Number(project.budget) } }, { status: 201 });
  }
  if (resource === "invoices") {
    const parsed = invoiceSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "تحقق من بيانات الفاتورة." }, { status: 400 });
    const client = await db.workspaceClient.findFirst({ where: { id: parsed.data.clientId, workspaceId, archivedAt: null }, select: { id: true } });
    if (!client) return NextResponse.json({ error: "العميل غير موجود في مساحة العمل." }, { status: 400 });
    const total = Math.round((parsed.data.subtotal + parsed.data.tax) * 100) / 100;
    if (!Number.isFinite(total) || total <= 0) return NextResponse.json({ error: "إجمالي الفاتورة غير صالح." }, { status: 400 });
    try {
      const invoice = await db.$transaction(async tx => {
        const created = await tx.workspaceInvoice.create({
          data: { workspaceId, clientId: parsed.data.clientId, number: parsed.data.number, subtotal: parsed.data.subtotal, tax: parsed.data.tax, total, currency: parsed.data.currency, status: "SENT", dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate + "T00:00:00.000Z") : undefined },
          include: { client: { select: { id: true, name: true } }, payments: true }
        });
        await tx.workspaceAuditLog.create({ data: { workspaceId, actorUserId: access.user.id, actorEmail: access.user.email, action: "INVOICE_CREATED", targetType: "INVOICE", targetId: created.id, details: { number: created.number, currency: created.currency, total: Number(created.total) } } });
        return created;
      });
      return NextResponse.json({ invoice: { ...invoice, subtotal: Number(invoice.subtotal), tax: Number(invoice.tax), total: Number(invoice.total) } }, { status: 201 });
    } catch {
      return NextResponse.json({ error: "تعذر إنشاء الفاتورة؛ تحقق من رقمها وحاول مجدداً." }, { status: 409 });
    }
  }
  if (resource === "payments") {
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "تحقق من بيانات الدفعة." }, { status: 400 });
    if (parsed.data.invoiceId) {
      try {
        const result = await db.$transaction(async tx => {
          const invoice = await tx.workspaceInvoice.findFirst({
            where: { id: parsed.data.invoiceId, workspaceId, currency: parsed.data.currency, status: { not: "CANCELLED" } }
          });
          if (!invoice) return { error: "الفاتورة غير موجودة أو عملتها لا تطابق عملة الدفعة." as const };
          const paidAggregate = await tx.workspacePayment.aggregate({
            where: { invoiceId: invoice.id },
            _sum: { amount: true }
          });
          const alreadyPaid = Number(paidAggregate._sum.amount ?? 0);
          const remaining = Math.max(0, Number(invoice.total) - alreadyPaid);
          if (parsed.data.amount > remaining + 0.000001) {
            return { error: "قيمة الدفعة تتجاوز المبلغ المتبقي على الفاتورة." as const };
          }
          const payment = await tx.workspacePayment.create({
            data: { workspaceId, invoiceId: invoice.id, amount: parsed.data.amount, currency: parsed.data.currency, method: parsed.data.method, note: parsed.data.note }
          });
          const newPaid = alreadyPaid + parsed.data.amount;
          await tx.workspaceInvoice.update({
            where: { id: invoice.id },
            data: { status: newPaid >= Number(invoice.total) - 0.000001 ? "PAID" : "PARTIAL" }
          });
          await tx.workspaceAuditLog.create({
            data: { workspaceId, actorUserId: access.user.id, actorEmail: access.user.email, action: "PAYMENT_RECORDED", targetType: "PAYMENT", targetId: payment.id, details: { invoiceId: invoice.id, currency: payment.currency, amount: Number(payment.amount) } }
          });
          return { payment };
        }, { isolationLevel: "Serializable" });
        if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
        return NextResponse.json({ payment: { ...result.payment, amount: Number(result.payment.amount) } }, { status: 201 });
      } catch (error) {
        const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
        if (code === "P2034") return NextResponse.json({ error: "تزامنت دفعة أخرى مع هذه العملية. أعد المحاولة بعد تحديث الفاتورة." }, { status: 409 });
        return NextResponse.json({ error: "تعذر تسجيل الدفعة بأمان. حاول مجدداً." }, { status: 500 });
      }
    }
    try {
      const payment = await db.$transaction(async tx => {
        const created = await tx.workspacePayment.create({
          data: { workspaceId, amount: parsed.data.amount, currency: parsed.data.currency, method: parsed.data.method, note: parsed.data.note }
        });
        await tx.workspaceAuditLog.create({
          data: { workspaceId, actorUserId: access.user.id, actorEmail: access.user.email, action: "PAYMENT_RECORDED", targetType: "PAYMENT", targetId: created.id, details: { currency: created.currency, amount: Number(created.amount), standalone: true } }
        });
        return created;
      });
      return NextResponse.json({ payment: { ...payment, amount: Number(payment.amount) } }, { status: 201 });
    } catch {
      return NextResponse.json({ error: "تعذر تسجيل الدفعة." }, { status: 500 });
    }
  }
  if (resource === "expenses") {
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "تحقق من بيانات المصروف." }, { status: 400 });
    const expense = await db.$transaction(async tx => {
      const created = await tx.workspaceExpense.create({
        data: { workspaceId, title: parsed.data.title, category: parsed.data.category, amount: parsed.data.amount, currency: parsed.data.currency, status: parsed.data.status, spentAt: parsed.data.spentAt ? new Date(parsed.data.spentAt) : undefined, note: parsed.data.note }
      });
      await tx.workspaceAuditLog.create({ data: { workspaceId, actorUserId: access.user.id, actorEmail: access.user.email, action: "EXPENSE_CREATED", targetType: "EXPENSE", targetId: created.id, details: { title: created.title, currency: created.currency, amount: Number(created.amount) } } });
      return created;
    });
    return NextResponse.json({ expense: { ...expense, amount: Number(expense.amount) } }, { status: 201 });
  }
  return NextResponse.json({ error: "المورد المطلوب غير مدعوم." }, { status: 404 });
}
