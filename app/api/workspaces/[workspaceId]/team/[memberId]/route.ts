import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isWorkspaceEntitled } from "@/lib/business-manager-access";

type Context = { params: Promise<{ workspaceId: string; memberId: string }> };
const schema = z.object({ role: z.enum(["ADMIN", "MEMBER"]) });

async function authorize(workspaceId: string) {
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
  if (membership.role !== "OWNER" && membership.role !== "ADMIN") {
    return { response: NextResponse.json({ error: "ليس لديك صلاحية إدارة أعضاء الفريق." }, { status: 403 }) };
  }
  return { user, membership };
}

export async function PATCH(request: Request, context: Context) {
  const { workspaceId, memberId } = await context.params;
  const auth = await authorize(workspaceId);
  if ("response" in auth) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "الدور المطلوب غير صالح." }, { status: 400 });
  const target = await db.workspaceMember.findFirst({ where: { id: memberId, workspaceId } });
  if (!target) return NextResponse.json({ error: "العضو غير موجود." }, { status: 404 });
  if (target.role === "OWNER") return NextResponse.json({ error: "لا يمكن تغيير دور مالك مساحة العمل." }, { status: 403 });
  if (auth.membership.role !== "OWNER" && (target.role === "ADMIN" || parsed.data.role === "ADMIN")) {
    return NextResponse.json({ error: "تغيير أدوار المديرين متاح لمالك مساحة العمل فقط." }, { status: 403 });
  }
  const updated = await db.$transaction(async tx => {
    const changed = await tx.workspaceMember.update({
      where: { id: memberId },
      data: { role: parsed.data.role },
      include: { user: { select: { email: true } } }
    });
    await tx.workspaceAuditLog.create({
      data: { workspaceId, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "MEMBER_ROLE_CHANGED", targetType: "MEMBER", targetId: target.userId, details: { email: changed.user.email, from: target.role, to: changed.role } }
    });
    return changed;
  });
  return NextResponse.json({ member: { id: updated.id, email: updated.user.email, role: updated.role } });
}

export async function DELETE(_request: Request, context: Context) {
  const { workspaceId, memberId } = await context.params;
  const auth = await authorize(workspaceId);
  if ("response" in auth) return auth.response;
  const target = await db.workspaceMember.findFirst({ where: { id: memberId, workspaceId }, include: { user: { select: { email: true } } } });
  if (!target) return NextResponse.json({ error: "العضو غير موجود." }, { status: 404 });
  if (target.role === "OWNER") return NextResponse.json({ error: "لا يمكن إزالة مالك مساحة العمل." }, { status: 403 });
  if (auth.membership.role !== "OWNER" && target.role !== "MEMBER") {
    return NextResponse.json({ error: "يمكن للمدير إزالة الأعضاء العاديين فقط." }, { status: 403 });
  }
  await db.$transaction(async tx => {
    await tx.workspaceAuditLog.create({
      data: { workspaceId, actorUserId: auth.user.id, actorEmail: auth.user.email, action: "MEMBER_REMOVED", targetType: "MEMBER", targetId: target.userId, details: { email: target.user.email, role: target.role } }
    });
    await tx.workspaceMember.delete({ where: { id: memberId } });
  });
  return NextResponse.json({ success: true });
}
