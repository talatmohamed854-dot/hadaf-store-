import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isWorkspaceEntitled } from "@/lib/business-manager-access";

const schema = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) });
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "سجّل الدخول بالحساب المدعو أولاً." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "رابط الدعوة غير صالح." }, { status: 400 });
  const invitation = await db.workspaceInvitation.findUnique({
    where: { tokenHash: hash(parsed.data.token) },
    include: { workspace: { select: { id: true, name: true } } }
  });
  if (!invitation || invitation.acceptedAt || invitation.expiresAt <= new Date()) {
    return NextResponse.json({ error: "انتهت صلاحية الدعوة أو لم تعد متاحة." }, { status: 410 });
  }
  if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
    return NextResponse.json({ error: "يجب تسجيل الدخول بالبريد الإلكتروني الذي استقبل الدعوة." }, { status: 403 });
  }
  if (!(await isWorkspaceEntitled(invitation.workspaceId))) {
    return NextResponse.json({ error: "لم يعد ترخيص مساحة العمل نشطاً؛ تعذر قبول الدعوة." }, { status: 402 });
  }
  try {
    await db.$transaction(async tx => {
      await tx.workspaceMember.create({
        data: { workspaceId: invitation.workspaceId, userId: user.id, role: invitation.role }
      });
      await tx.workspaceInvitation.update({
        where: { id: invitation.id },
        data: { acceptedAt: new Date() }
      });
      await tx.workspaceAuditLog.create({
        data: { workspaceId: invitation.workspaceId, actorUserId: user.id, actorEmail: user.email, action: "INVITATION_ACCEPTED", targetType: "MEMBER", targetId: user.id, details: { email: user.email, role: invitation.role } }
      });
    });
  } catch {
    return NextResponse.json({ error: "تعذر قبول الدعوة؛ ربما أصبحت عضواً بالفعل." }, { status: 409 });
  }
  return NextResponse.json({ success: true, workspace: invitation.workspace });
}
