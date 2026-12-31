import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isWorkspaceEntitled } from "@/lib/business-manager-access";

type Context = { params: Promise<{ workspaceId: string; projectId: string }> };
const schema = z.object({
  status: z.enum(["ACTIVE", "IN_PROGRESS", "COMPLETED", "ON_HOLD", "CANCELLED"]).optional(),
  name: z.string().trim().min(1).max(180).optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  budget: z.number().finite().min(0).max(999999999).optional(),
  clientId: z.string().cuid().nullable().optional(),
  dueDate: z.string().datetime().nullable().optional()
}).strict().refine(value => Object.keys(value).length > 0);

export async function PATCH(request: Request, context: Context) {
  const { workspaceId, projectId } = await context.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 });
  const membership = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: user.id } },
    select: { role: true }
  });
  if (!membership) return NextResponse.json({ error: "لا تملك صلاحية الوصول إلى مساحة العمل هذه." }, { status: 404 });
  if (!(await isWorkspaceEntitled(workspaceId))) return NextResponse.json({ error: "ترخيص مساحة العمل غير نشط." }, { status: 402 });
  if (membership.role === "MEMBER") return NextResponse.json({ error: "تعديل المشروعات متاح للمالك والمدير فقط." }, { status: 403 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "تحقق من بيانات المشروع." }, { status: 400 });
  if (parsed.data.clientId) {
    const client = await db.workspaceClient.findFirst({
      where: { id: parsed.data.clientId, workspaceId, archivedAt: null },
      select: { id: true }
    });
    if (!client) return NextResponse.json({ error: "العميل المحدد غير موجود في مساحة العمل." }, { status: 400 });
  }
  const existing = await db.workspaceProject.findFirst({
    where: { id: projectId, workspaceId },
    select: { id: true, name: true, status: true }
  });
  if (!existing) return NextResponse.json({ error: "المشروع غير موجود." }, { status: 404 });
  const data = {
    ...parsed.data,
    dueDate: parsed.data.dueDate === null ? null : parsed.data.dueDate ? new Date(parsed.data.dueDate) : undefined
  };
  const project = await db.$transaction(async tx => {
    const updated = await tx.workspaceProject.update({
      where: { id: projectId },
      data,
      include: { client: { select: { id: true, name: true } } }
    });
    await tx.workspaceAuditLog.create({
      data: {
        workspaceId, actorUserId: user.id, actorEmail: user.email,
        action: "PROJECT_UPDATED", targetType: "PROJECT", targetId: projectId,
        details: { before: { name: existing.name, status: existing.status }, after: { name: updated.name, status: updated.status } }
      }
    });
    return updated;
  });
  return NextResponse.json({ project: { ...project, budget: Number(project.budget) } });
}
