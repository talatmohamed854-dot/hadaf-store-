import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();

async function main() {
  // Keep delivery files in private database storage. Never seed a filesystem path
  // that depends on a file being committed or bundled with the public app.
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
    active: true
  };

  await db.product.upsert({
    where: { slug: product.slug },
    // Deliberately omit fileKey on update so re-seeding cannot overwrite
    // an uploaded private key (for example, db:<StoredFile id>).
    update: product,
    create: { ...product, fileKey: null }
  });
}

main().finally(() => db.$disconnect());
