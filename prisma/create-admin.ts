import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
const db = new PrismaClient();
/** Usage: ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='long password' npm run admin:create */
async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 12) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters).');
  const passwordHash = await bcrypt.hash(password, 12);
  await db.user.upsert({ where: { email }, update: { passwordHash, role: 'ADMIN' }, create: { email, passwordHash, role: 'ADMIN' } });
  console.log(`Admin account ready: ${email}`);
}
main().catch(e => { console.error(e.message); process.exit(1); }).finally(() => db.$disconnect());
