import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
async function main() {
  // Excel is the free trial product. Never recreate or reactivate the
  // historical paid workbook record; it is not the web application.
  const product = {
    slug: 'freelancer-business-manager-free',
    name: 'HADAF Free Business Manager',
    nameAr: 'مدير أعمال HADAF — النسخة المجانية',
    description: 'Try the core business-management workflow with the free Excel workbook. The paid web application is a separate product and license.',
    descriptionAr: 'جرّب أساسيات إدارة الأعمال باستخدام ملف Excel المجاني. تطبيق الويب المدفوع منتج مستقل بترخيص منفصل.',
    priceCents: 0,
    currency: 'USD',
    category: 'Free Trial',
    featured: true,
    active: true
  };
  await db.product.upsert({
    where: { slug: product.slug },
    // Preserve the uploaded private workbook pointer when re-seeding.
    update: product,
    create: { ...product, fileKey: null }
  });
}
main().finally(() => db.$disconnect());
