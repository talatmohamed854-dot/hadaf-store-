import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
const db = new PrismaClient();

/** Runs on every start. Idempotent: creates the first admin and the first product only if they do not exist yet. */
async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password && password.length >= 12) {
    const existing = await db.user.findUnique({ where: { email } });
    if (!existing) { await db.user.create({ data: { email, passwordHash: await bcrypt.hash(password, 12), role: 'ADMIN' } }); console.log(`Admin created: ${email}`); }
    else if (existing.role !== 'ADMIN') { await db.user.update({ where: { email }, data: { role: 'ADMIN' } }); console.log(`Admin role granted: ${email}`); }
  }
  const slug = 'freelancer-business-manager';
  if (!(await db.product.findUnique({ where: { slug } }))) {
    await db.product.create({ data: {
      slug, name: 'Freelancer Business Manager', nameAr: 'مدير أعمال المستقل',
      description: 'A Google Sheets workspace for managing clients, projects, invoices, expenses and payment follow-ups. Includes a bilingual access and usage guide.',
      descriptionAr: 'نموذج Google Sheets لإدارة العملاء والمشاريع والفواتير والمصروفات ومتابعة مواعيد التحصيل، مع صفحة وصول وتعليمات باللغتين.',
      priceCents: 1200, currency: 'USD', category: 'Templates', featured: true, active: true,
      // Product delivery must be uploaded to private storage after bootstrap.
      fileKey: null,
    } });
    console.log('First product created without a delivery file; upload its private file before enabling sales.');
  }
}
main().catch(e => { console.error('Bootstrap failed:', e.message); process.exit(1); }).finally(() => db.$disconnect());
