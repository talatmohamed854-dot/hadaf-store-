import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";

type Context = { params: Promise<{ workspaceId: string; resource: string }> };

async function authorizedWorkspace(workspaceId: string) {
  const user = await getSessionUser();
  if (!user) return { response: NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 }) };
  const membership = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: user.id } },
    select: { workspaceId: true, role: true }
  });
  if (!membership) return { response: NextResponse.json({ error: "لا تملك صلاحية الوصول إلى مساحة العمل هذه." }, { status: 404 }) };
  return { membership };
}

const clientSchema = z.object({
  name: z.string().trim().min(1).max(180),
  email: z.string().trim().email().max(254).optional(),
  phone: z.string().trim().max(40).optional(),
  company: z.string().trim().max(160).optional()
});
const projectSchema = z.object({
  name: z.string().trim().min(1).max(180),
  description: z.string().trim().max(5000).optional(),
  budget: z.number().finite().min(0).max(999999999).default(0),
  clientId: z.string().cuid().optional(),
  dueDate: z.string().datetime().optional()
});

export async function GET(_request: Request, context: Context) {
  const { workspaceId, resource } = await context.params;
  const access = await authorizedWorkspace(workspaceId);
  if ("response" in access) return access.response;

  if (resource === "clients") {
    const clients = await db.workspaceClient.findMany({
      where: { workspaceId, archivedAt: null },
      select: { id: true, name: true, email: true, phone: true, company: true, createdAt: true },
      orderBy: { createdAt: "desc" }
    });
    return NextResponse.json({ clients });
  }
  if (resource === "projects") {
    const projects = await db.workspaceProject.findMany({
      where: { workspaceId },
      include: { client: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" }
    });
    return NextResponse.json({ projects: projects.map(p => ({ ...p, budget: Number(p.budget) })) });
  }
  return NextResponse.json({ error: "المورد المطلوب غير مدعوم." }, { status: 404 });
}

export async function POST(request: Request, context: Context) {
  const { workspaceId, resource } = await context.params;
  const access = await authorizedWorkspace(workspaceId);
  if ("response" in access) return access.response;
  const body = await request.json().catch(() => null);

  if (resource === "clients") {
    const parsed = clientSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "تحقق من بيانات العميل." }, { status: 400 });
    const client = await db.workspaceClient.create({ data: { workspaceId, ...parsed.data } });
    return NextResponse.json({ client }, { status: 201 });
  }
  if (resource === "projects") {
    const parsed = projectSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "تحقق من بيانات المشروع." }, { status: 400 });
    if (parsed.data.clientId) {
      const client = await db.workspaceClient.findFirst({ where: { id: parsed.data.clientId, workspaceId, archivedAt: null }, select: { id: true } });
      if (!client) return NextResponse.json({ error: "العميل المحدد غير موجود في مساحة العمل." }, { status: 400 });
    }
    const project = await db.workspaceProject.create({
      data: {
        workspaceId,
        name: parsed.data.name,
        description: parsed.data.description,
        budget: parsed.data.budget,
        clientId: parsed.data.clientId,
        dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : undefined
      },
      include: { client: { select: { id: true, name: true } } }
    });
    return NextResponse.json({ project: { ...project, budget: Number(project.budget) } }, { status: 201 });
  }
  return NextResponse.json({ error: "المورد المطلوب غير مدعوم." }, { status: 404 });
}
