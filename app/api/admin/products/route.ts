import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-auth';
import { IMAGE_URL_RE } from '@/lib/validators';
const productSchema = z.object({
  slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(160), nameAr: z.string().trim().min(2).max(160),
  description: z.string().trim().min(2).max(5000), descriptionAr: z.string().trim().min(2).max(5000),
  priceCents: z.number().int().min(0).max(100000000), currency: z.string().trim().length(3).default('USD'),
  category: z.string().trim().min(2).max(80), imageUrl: z.string().regex(IMAGE_URL_RE).optional().nullable(),
  fileKey: z.string().trim().max(500).optional().nullable(), active: z.boolean().default(true), featured: z.boolean().default(false)
});
export async function GET(request: NextRequest) {
  const denied = await requireAdmin(request); if (denied) return denied;
  const products = await db.product.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
  return NextResponse.json({ products }, { headers: { 'Cache-Control': 'no-store' } });
}
export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request); if (denied) return denied;
  const parsed = productSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid product data', details: parsed.error.flatten() }, { status: 400 });
  try {
    const product = await db.product.create({ data: parsed.data });
    return NextResponse.json({ product }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Could not create product. Check whether the slug already exists.' }, { status: 409 });
  }
}
