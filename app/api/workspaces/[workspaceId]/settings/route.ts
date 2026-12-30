import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isWorkspaceEntitled } from "@/lib/business-manager-access";

type Context = { params: Promise<{ workspaceId: string }> };
const schema = z.object({
  name: z.string().trim().min(2).max(120),
  currency: z.enum(["USD", "EUR", "GBP", "SAR", "AED", "SDG", "EGP"])
});

async function getAccess(workspaceId: string) {
  const user = await getSessionUser();
  if (!user) return { response: NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 }) };
  const membership = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: user.id } },
    select: { id: true, role: true }
  });
  if (!membership) return { response: NextResponse.json({ error: "لا تملك صلاحية الوصول." }, { status: 404 }) };
  if (!(await isWorkspaceEntitled(workspaceId))) {
    return { response: NextResponse.json({ error: "ترخيص مساحة العمل غير نشط." }, { status: 402 }) };
  }
  return { user, membership };
}

export async function GET(_request: Request, context: Context) {
  const { workspaceId } = await context.params;
  const access = await getAccess(workspaceId);
  if ("response" in access) return access.response;
  const workspace = await db.workspace.findUnique({
    where: { id: workspaceId },
    select: { id: true, name: true, currency: true, createdAt: true, updatedAt: true, ownerId: true }
  });
  if (!workspace) return NextResponse.json({ error: "مساحة العمل غير موجودة." }, { status: 404 });
  return NextResponse.json({ workspace, role: access.membership.role });
}

export async function PATCH(request: Request, context: Context) {
  const { workspaceId } = await context.params;
  const access = await getAccess(workspaceId);
  if ("response" in access) return access.response;
  if (access.membership.role !== "OWNER" && access.membership.role !== "ADMIN") {
    return NextResponse.json({ error: "تعديل إعدادات مساحة العمل متاح للمالك والمدير فقط." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "تحقق من اسم المساحة والعملة." }, { status: 400 });
  const before = await db.workspace.findUnique({ where: { id: workspaceId }, select: { name: true, currency: true } });
  if (!before) return NextResponse.json({ error: "مساحة العمل غير موجودة." }, { status: 404 });
  const workspace = await db.$transaction(async tx => {
    const updated = await tx.workspace.update({
      where: { id: workspaceId },
      data: { name: parsed.data.name, currency: parsed.data.currency },
      select: { id: true, name: true, currency: true, updatedAt: true }
    });
    await tx.workspaceAuditLog.create({
      data: {
        workspaceId, actorUserId: access.user.id, actorEmail: access.user.email,
        action: "WORKSPACE_SETTINGS_UPDATED", targetType: "WORKSPACE", targetId: workspaceId,
        details: { before, after: parsed.data }
      }
    });
    return updated;
  });
  return NextResponse.json({ workspace });
}
