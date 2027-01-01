import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-auth';
import { IMAGE_URL_RE } from '@/lib/validators';
import { FREE_WORKBOOK_PRODUCT_SLUG } from '@/lib/product-slugs';
const patchSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(), nameAr: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().min(2).max(5000).optional(), descriptionAr: z.string().trim().min(2).max(5000).optional(),
  priceCents: z.number().int().min(0).max(100000000).optional(), category: z.string().trim().min(2).max(80).optional(),
  imageUrl: z.string().regex(IMAGE_URL_RE).nullable().optional(), fileKey: z.string().trim().max(500).nullable().optional(),
  active: z.boolean().optional(), featured: z.boolean().optional()
});
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin(request); if (denied) return denied;
  const { id } = await params;
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid update', details: parsed.error.flatten() }, { status: 400 });
  const existing = await db.product.findUnique({ where: { id }, select: { slug: true, priceCents: true } });
  if (!existing) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  if (
    existing.slug === FREE_WORKBOOK_PRODUCT_SLUG
    && (parsed.data.priceCents ?? existing.priceCents) !== 0
  ) {
    return NextResponse.json({ error: 'The HADAF free workbook must remain priced at zero.' }, { status: 409 });
  }
  try { const product = await db.product.update({ where: { id }, data: parsed.data }); return NextResponse.json({ product }, { headers: { 'Cache-Control': 'no-store' } }); }
  catch { return NextResponse.json({ error: 'Product not found or update failed' }, { status: 404 }); }
}
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin(request); if (denied) return denied;
  const { id } = await params;
  try { const product = await db.product.update({ where: { id }, data: { active: false } }); return NextResponse.json({ product }); }
  catch { return NextResponse.json({ error: 'Product not found' }, { status: 404 }); }
}
