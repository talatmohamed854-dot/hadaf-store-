import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasBusinessManagerAccess, hasBusinessManagerPurchase, isWorkspaceEntitled } from "@/lib/business-manager-access";

const createSchema = z.object({
  name: z.string().trim().min(2).max(120).default("مساحة عملي"),
  currency: z.enum(["USD", "EUR", "GBP", "SAR", "AED", "SDG", "EGP"]).default("USD")
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 });
  if (!(await hasBusinessManagerAccess(user))) {
    return NextResponse.json({ error: "يتطلب استخدام HADAF Business Manager شراء النسخة المدفوعة." }, { status: 402 });
  }
  const memberships = await db.workspaceMember.findMany({
    where: { userId: user.id },
    include: { workspace: { select: { id: true, name: true, currency: true, createdAt: true } } },
    orderBy: { createdAt: "asc" }
  });
  const entitled = await Promise.all(memberships.map(({ workspace }) => isWorkspaceEntitled(workspace.id)));
  const workspaces = memberships
    .filter((_, index) => entitled[index])
    .map(({ role, workspace }) => ({ ...workspace, role }));
  return NextResponse.json({ workspaces });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 });
  if (!(await hasBusinessManagerPurchase(user))) {
    return NextResponse.json({ error: "يلزم شراء HADAF Business Manager لإنشاء مساحة عمل." }, { status: 402 });
  }
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "بيانات مساحة العمل غير صالحة." }, { status: 400 });

  const workspace = await db.$transaction(async tx => {
    const created = await tx.workspace.create({
      data: {
        name: parsed.data.name,
        currency: parsed.data.currency,
        ownerId: user.id,
        members: { create: { userId: user.id, role: "OWNER" } }
      },
      select: { id: true, name: true, currency: true, createdAt: true }
    });
    await tx.workspaceAuditLog.create({
      data: {
        workspaceId: created.id,
        actorUserId: user.id,
        actorEmail: user.email,
        action: "WORKSPACE_CREATED",
        targetType: "WORKSPACE",
        targetId: created.id,
        details: { name: created.name, currency: created.currency }
      }
    });
    return created;
  });

  return NextResponse.json({ workspace }, { status: 201 });
}
