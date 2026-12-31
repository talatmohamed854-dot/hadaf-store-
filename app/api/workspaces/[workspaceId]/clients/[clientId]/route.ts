import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isWorkspaceEntitled } from "@/lib/business-manager-access";

type Context = { params: Promise<{ workspaceId: string; clientId: string }> };

export async function DELETE(_request: Request, context: Context) {
  const { workspaceId, clientId } = await context.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 });
  const membership = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: user.id } },
    select: { role: true }
  });
  if (!membership) return NextResponse.json({ error: "لا تملك صلاحية الوصول إلى مساحة العمل هذه." }, { status: 404 });
  if (!(await isWorkspaceEntitled(workspaceId))) {
    return NextResponse.json({ error: "ترخيص مساحة العمل غير نشط." }, { status: 402 });
  }
  if (membership.role === "MEMBER") {
    return NextResponse.json({ error: "أرشفة العملاء متاحة للمالك والمدير فقط." }, { status: 403 });
  }

  const result = await db.$transaction(async tx => {
    const archived = await tx.workspaceClient.updateMany({
      where: { id: clientId, workspaceId, archivedAt: null },
      data: { archivedAt: new Date() }
    });
    if (!archived.count) return { count: 0 };
    await tx.workspaceAuditLog.create({
      data: {
        workspaceId, actorUserId: user.id, actorEmail: user.email,
        action: "CLIENT_ARCHIVED", targetType: "CLIENT", targetId: clientId
      }
    });
    return { count: archived.count };
  });

  if (!result.count) return NextResponse.json({ error: "العميل غير موجود." }, { status: 404 });
  return NextResponse.json({ success: true });
}

export async function PATCH(request: Request, context: Context) {
  const { workspaceId, clientId } = await context.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 });
  const membership = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: user.id } },
    select: { role: true }
  });
  if (!membership) return NextResponse.json({ error: "لا تملك صلاحية الوصول إلى مساحة العمل هذه." }, { status: 404 });
  if (!(await isWorkspaceEntitled(workspaceId))) return NextResponse.json({ error: "ترخيص مساحة العمل غير نشط." }, { status: 402 });
  if (membership.role === "MEMBER") return NextResponse.json({ error: "تعديل بيانات العملاء متاح للمالك والمدير فقط." }, { status: 403 });

  const schema = z.object({
    name: z.string().trim().min(1).max(180).optional(),
    email: z.string().trim().email().max(254).nullable().optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    company: z.string().trim().max(160).nullable().optional()
  }).strict().refine(value => Object.keys(value).length > 0);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "تحقق من بيانات العميل." }, { status: 400 });

  const existing = await db.workspaceClient.findFirst({
    where: { id: clientId, workspaceId, archivedAt: null },
    select: { id: true, name: true }
  });
  if (!existing) return NextResponse.json({ error: "العميل غير موجود." }, { status: 404 });
  const updated = await db.$transaction(async tx => {
    const client = await tx.workspaceClient.update({ where: { id: clientId }, data: parsed.data });
    await tx.workspaceAuditLog.create({
      data: {
        workspaceId, actorUserId: user.id, actorEmail: user.email,
        action: "CLIENT_UPDATED", targetType: "CLIENT", targetId: clientId,
        details: { previousName: existing.name, currentName: client.name }
      }
    });
    return client;
  });
  return NextResponse.json({ client: updated });
}
