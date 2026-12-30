import { NextResponse } from "next/server";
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
    select: { workspaceId: true }
  });
  if (!membership) return NextResponse.json({ error: "لا تملك صلاحية الوصول إلى مساحة العمل هذه." }, { status: 404 });
  if (!(await isWorkspaceEntitled(workspaceId))) {
    return NextResponse.json({ error: "ترخيص مساحة العمل غير نشط." }, { status: 402 });
  }
  const result = await db.workspaceClient.updateMany({
    where: { id: clientId, workspaceId, archivedAt: null },
    data: { archivedAt: new Date() }
  });
  if (!result.count) return NextResponse.json({ error: "العميل غير موجود." }, { status: 404 });
  await db.workspaceAuditLog.create({ data: { workspaceId, actorUserId: user.id, actorEmail: user.email, action: "CLIENT_ARCHIVED", targetType: "CLIENT", targetId: clientId } });
  return NextResponse.json({ success: true });
}
