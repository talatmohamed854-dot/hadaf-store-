import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isWorkspaceEntitled } from "@/lib/business-manager-access";

type Context = { params: Promise<{ workspaceId: string; invitationId: string }> };

export async function DELETE(_request: Request, context: Context) {
  const { workspaceId, invitationId } = await context.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 });
  const membership = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: user.id } },
    select: { role: true }
  });
  if (!membership || (membership.role !== "OWNER" && membership.role !== "ADMIN")) {
    return NextResponse.json({ error: "لا تملك صلاحية إلغاء الدعوات." }, { status: 403 });
  }
  if (!(await isWorkspaceEntitled(workspaceId))) {
    return NextResponse.json({ error: "ترخيص مساحة العمل غير نشط." }, { status: 402 });
  }
  const invitation = await db.workspaceInvitation.findFirst({ where: { id: invitationId, workspaceId, acceptedAt: null } });
  if (!invitation) return NextResponse.json({ error: "الدعوة غير موجودة أو تم قبولها." }, { status: 404 });
  await db.$transaction(async tx => {
    await tx.workspaceAuditLog.create({
      data: { workspaceId, actorUserId: user.id, actorEmail: user.email, action: "INVITATION_REVOKED", targetType: "INVITATION", targetId: invitation.id, details: { email: invitation.email, role: invitation.role } }
    });
    await tx.workspaceInvitation.delete({ where: { id: invitation.id } });
  });
  return NextResponse.json({ success: true });
}
