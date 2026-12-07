import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
async function main() {
  // Seed only the verified product supplied by the store owner. Avoid publishing mock products as purchasable items.
  const product = {
    slug: 'freelancer-business-manager',
    name: 'Freelancer Business Manager',
    nameAr: 'مدير أعمال المستقل',
    description: 'A Google Sheets workspace for managing clients, projects, invoices, expenses and payment follow-ups. Includes a bilingual access and usage guide.',
    descriptionAr: 'نموذج Google Sheets لإدارة العملاء والمشاريع والفواتير والمصروفات ومتابعة مواعيد التحصيل، مع صفحة وصول وتعليمات باللغتين.',
    priceCents: 1200,
    currency: 'USD',
    category: 'Templates',
    featured: true,
    active: true,
    fileKey: 'freelancer-business-manager-access.html'
  };
  await db.product.upsert({ where: { slug: product.slug }, update: product, create: product });
}
main().finally(() => db.$disconnect());
