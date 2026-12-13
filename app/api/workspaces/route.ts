import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";

const createSchema = z.object({
  name: z.string().trim().min(2).max(120).default("مساحة عملي"),
  currency: z.enum(["USD", "EUR", "GBP", "SAR", "AED", "SDG", "EGP"]).default("USD")
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 });
  const memberships = await db.workspaceMember.findMany({
    where: { userId: user.id },
    include: { workspace: { select: { id: true, name: true, currency: true, createdAt: true } } },
    orderBy: { createdAt: "asc" }
  });
  return NextResponse.json({ workspaces: memberships.map(({ role, workspace }) => ({ ...workspace, role })) });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "بيانات مساحة العمل غير صالحة." }, { status: 400 });
  const workspace = await db.workspace.create({
    data: {
      name: parsed.data.name,
      currency: parsed.data.currency,
      ownerId: user.id,
      members: { create: { userId: user.id, role: "OWNER" } }
    },
    select: { id: true, name: true, currency: true, createdAt: true }
  });
  await db.workspaceAuditLog.create({ data: { workspaceId: workspace.id, actorUserId: user.id, actorEmail: user.email, action: "WORKSPACE_CREATED", targetType: "WORKSPACE", targetId: workspace.id, details: { name: workspace.name, currency: workspace.currency } } });
  return NextResponse.json({ workspace }, { status: 201 });
}
