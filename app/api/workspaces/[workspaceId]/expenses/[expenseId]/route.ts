import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isWorkspaceEntitled } from "@/lib/business-manager-access";

type Context = { params: Promise<{ workspaceId: string; expenseId: string }> };
const schema = z.object({
  title: z.string().trim().min(1).max(180).optional(),
  category: z.string().trim().min(1).max(100).optional(),
  amount: z.number().finite().positive().max(999999999).optional(),
  currency: z.enum(["USD", "EUR", "GBP", "SAR", "AED", "SDG", "EGP"]).optional(),
  status: z.enum(["PAID", "PENDING"]).optional(),
  spentAt: z.string().datetime().optional(),
  note: z.string().trim().max(1000).nullable().optional()
}).strict().refine(value => Object.keys(value).length > 0);

export async function PATCH(request: Request, context: Context) {
  const { workspaceId, expenseId } = await context.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 });
  const membership = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: user.id } },
    select: { role: true }
  });
  if (!membership) return NextResponse.json({ error: "لا تملك صلاحية الوصول إلى مساحة العمل هذه." }, { status: 404 });
  if (!(await isWorkspaceEntitled(workspaceId))) return NextResponse.json({ error: "ترخيص مساحة العمل غير نشط." }, { status: 402 });
  if (membership.role === "MEMBER") return NextResponse.json({ error: "تعديل المصروفات متاح للمالك والمدير فقط." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "تحقق من بيانات المصروف." }, { status: 400 });

  const existing = await db.workspaceExpense.findFirst({ where: { id: expenseId, workspaceId } });
  if (!existing) return NextResponse.json({ error: "المصروف غير موجود." }, { status: 404 });
  const data = {
    ...parsed.data,
    spentAt: parsed.data.spentAt ? new Date(parsed.data.spentAt) : undefined
  };
  const expense = await db.$transaction(async tx => {
    const updated = await tx.workspaceExpense.update({ where: { id: expenseId }, data });
    await tx.workspaceAuditLog.create({
      data: {
        workspaceId, actorUserId: user.id, actorEmail: user.email,
        action: "EXPENSE_UPDATED", targetType: "EXPENSE", targetId: expenseId,
        details: { title: updated.title, amount: Number(updated.amount), currency: updated.currency, status: updated.status }
      }
    });
    return updated;
  });
  return NextResponse.json({ expense: { ...expense, amount: Number(expense.amount) } });
}
