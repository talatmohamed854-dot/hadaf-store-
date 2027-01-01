// Usage: BASE_URL=https://your-domain npm run smoke   (checks a running deployment)
const base = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
let failed = 0;
async function check(name, fn) { try { await fn(); console.log('PASS', name); } catch (e) { failed++; console.log('FAIL', name, '-', e.message); } }
const ok = (c, m) => { if (!c) throw new Error(m); };
await check('health is ok', async () => { const r = await fetch(`${base}/api/health`); ok(r.status === 200, `status ${r.status}`); });
await check('products list loads', async () => { const r = await fetch(`${base}/api/products`); const d = await r.json(); ok(r.ok && Array.isArray(d.products) && d.products.length > 0, 'no products'); });
if (process.env.EXPECT_STAGING_CATALOG === '1') {
  await check('staging catalog keeps Excel trial free and paid SKUs hidden', async () => {
    const r = await fetch(`${base}/api/products`);
    const d = await r.json();
    ok(r.ok && Array.isArray(d.products), 'catalog request failed');
    const free = d.products.find(p => p.slug === 'freelancer-business-manager-free');
    ok(Boolean(free), 'free Excel trial is missing from the active catalog');
    ok(free.priceCents === 0, `free Excel trial price is ${free.priceCents}, expected 0`);
    ok(!d.products.some(p => p.slug === 'hadaf-business-manager'), 'paid web app is visible before launch approval');
    ok(!d.products.some(p => p.slug === 'freelancer-business-manager'), 'legacy workbook is visible for purchase');
  });
}
await check('security headers present', async () => { const r = await fetch(base); ok(r.headers.get('x-content-type-options') === 'nosniff', 'missing nosniff'); ok(r.headers.get('x-frame-options') === 'DENY', 'missing X-Frame-Options'); });
await check('admin API rejects anonymous', async () => { const r = await fetch(`${base}/api/admin/orders`); ok(r.status === 401, `status ${r.status}`); });
await check('checkout rejects invalid body', async () => { const r = await fetch(`${base}/api/checkout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); ok(r.status === 400 || r.status === 503, `status ${r.status}`); });
await check('webhook rejects unsigned call', async () => { const r = await fetch(`${base}/api/payments/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); ok([400, 401, 503].includes(r.status), `status ${r.status}`); });
await check('download endpoint rejects unknown token', async () => { const r = await fetch(`${base}/api/download/${'A'.repeat(43)}`); ok(r.status === 410, `status ${r.status}`); });
await check('public media endpoint rejects unknown id', async () => { const r = await fetch(`${base}/api/media/abcdefghij`); ok(r.status === 404, `status ${r.status}`); });
await check('robots and sitemap served', async () => { for (const p of ['/robots.txt', '/sitemap.xml']) { const r = await fetch(base + p); ok(r.ok, `${p} ${r.status}`); } });
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed'); process.exit(failed ? 1 : 0);
