import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isWorkspaceEntitled } from "@/lib/business-manager-access";

type Context = { params: Promise<{ workspaceId: string }> };
const inviteSchema = z.object({
  email: z.string().trim().email().max(254),
  role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER")
});
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

async function access(workspaceId: string) {
  const user = await getSessionUser();
  if (!user) return { response: NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 }) };
  const membership = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: user.id } },
    include: { workspace: { select: { ownerId: true } } }
  });
  if (!membership) return { response: NextResponse.json({ error: "لا تملك صلاحية الوصول." }, { status: 404 }) };
  if (!(await isWorkspaceEntitled(workspaceId))) {
    return { response: NextResponse.json({ error: "ترخيص مساحة العمل غير نشط." }, { status: 402 }) };
  }
  return { user, membership };
}

export async function GET(_request: Request, context: Context) {
  const { workspaceId } = await context.params;
  const result = await access(workspaceId);
  if ("response" in result) return result.response;
  const [members, invitations, auditLogs] = await Promise.all([
    db.workspaceMember.findMany({ where: { workspaceId }, include: { user: { select: { id: true, email: true } } }, orderBy: { createdAt: "asc" } }),
    db.workspaceInvitation.findMany({ where: { workspaceId, acceptedAt: null, expiresAt: { gt: new Date() } }, select: { id: true, email: true, role: true, expiresAt: true, createdAt: true }, orderBy: { createdAt: "desc" } }),
    result.membership.role === "OWNER" || result.membership.role === "ADMIN"
      ? db.workspaceAuditLog.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" }, take: 50 })
      : Promise.resolve([])
  ]);
  return NextResponse.json({
    members: members.map(m => ({ id: m.id, userId: m.userId, email: m.user.email, role: m.role, createdAt: m.createdAt })),
    invitations,
    auditLogs
  });
}

export async function POST(request: Request, context: Context) {
  const { workspaceId } = await context.params;
  const result = await access(workspaceId);
  if ("response" in result) return result.response;
  if (result.membership.role !== "OWNER" && result.membership.role !== "ADMIN") {
    return NextResponse.json({ error: "يقتصر إرسال الدعوات على مالك المساحة والمدير." }, { status: 403 });
  }
  const parsed = inviteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "بيانات الدعوة غير صالحة." }, { status: 400 });
  if (result.membership.role !== "OWNER" && parsed.data.role === "ADMIN") return NextResponse.json({ error: "يمكن لمالك مساحة العمل فقط دعوة مدير جديد." }, { status: 403 });
  const email = parsed.data.email.toLowerCase();
  const existingUser = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existingUser) {
    const existingMember = await db.workspaceMember.findUnique({ where: { workspaceId_userId: { workspaceId, userId: existingUser.id } } });
    if (existingMember) return NextResponse.json({ error: "هذا المستخدم عضو بالفعل في مساحة العمل." }, { status: 409 });
  }
  const rawToken = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const invitation = await db.$transaction(async tx => {
    const created = await tx.workspaceInvitation.upsert({
      where: { workspaceId_email: { workspaceId, email } },
      create: { workspaceId, email, role: parsed.data.role, tokenHash: hash(rawToken), expiresAt },
      update: { role: parsed.data.role, tokenHash: hash(rawToken), expiresAt, acceptedAt: null }
    });
    await tx.workspaceAuditLog.create({
      data: { workspaceId, actorUserId: result.user.id, actorEmail: result.user.email, action: "INVITATION_CREATED", targetType: "INVITATION", targetId: created.id, details: { email, role: parsed.data.role } }
    });
    return created;
  });
  return NextResponse.json({
    invitation: { id: invitation.id, email, role: invitation.role, expiresAt },
    invitePath: "/workspace/accept-invitation?token=" + rawToken,
    delivery: "MANUAL_LINK"
  }, { status: 201 });
}
