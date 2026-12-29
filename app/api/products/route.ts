import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
export const dynamic = 'force-dynamic';
export const revalidate = 0;
export async function GET() {
  try {
    const products = await db.product.findMany({ where: { active: true }, orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }], select: { id:true,slug:true,name:true,nameAr:true,description:true,descriptionAr:true,priceCents:true,currency:true,category:true,imageUrl:true,featured:true } });
    return NextResponse.json({ products }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Service temporarily unavailable' }, { status: 503 });
  }
}
