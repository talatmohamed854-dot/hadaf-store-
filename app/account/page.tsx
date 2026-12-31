'use client';
import { useEffect, useState } from 'react';
import AuthForm from '@/components/AuthForm';
import { Lang, readLang } from '@/lib/i18n';
import { BUSINESS_MANAGER_PRODUCT_SLUG, FREE_WORKBOOK_PRODUCT_SLUG } from '@/lib/product-slugs';

type Order = { publicRef: string; status: string; currency: string; totalCents: number; createdAt: string; items: { quantity: number; product: { name: string; nameAr: string; slug: string } }[] };
type Link = { productName: string; url: string };
const t = {
  ar: { h1: 'حسابي', out: 'تسجيل الخروج', orders: 'طلباتي', none: 'لا توجد طلبات بعد.', shop: 'تصفح المنتجات', pay: 'إكمال الدفع', links: 'احصل على روابط تنزيل الملفات', openWorkspace: 'فتح مساحة العمل', linksTitle: 'روابط التحميل (تظهر الآن فقط)', track: 'تتبع / دفع', st: { PENDING: 'بانتظار الدفع', PAID: 'مدفوع', FAILED: 'فشل', REFUNDED: 'مسترد' } as Record<string, string>, loading: 'جارٍ التحميل…', fail: 'تعذرت العملية.' },
  en: { h1: 'My account', out: 'Sign out', orders: 'My orders', none: 'No orders yet.', shop: 'Browse products', pay: 'Complete payment', links: 'Get file download links', openWorkspace: 'Open workspace', linksTitle: 'Download links (shown now only)', track: 'Track / pay', st: { PENDING: 'Awaiting payment', PAID: 'Paid', FAILED: 'Failed', REFUNDED: 'Refunded' } as Record<string, string>, loading: 'Loading…', fail: 'Something went wrong.' },
} as const;

export default function AccountPage() {
  const [lang, setLang] = useState<Lang>('en');
  const [user, setUser] = useState<{ email: string; role: string } | null | undefined>(undefined);
  const [orders, setOrders] = useState<Order[]>([]);
  const [links, setLinks] = useState<Link[] | null>(null);
  const [error, setError] = useState('');
  const s = t[lang];
  async function loadOrders() { const r = await fetch('/api/account/orders'); if (r.ok) setOrders((await r.json()).orders ?? []); }
  useEffect(() => {
    setLang(readLang());
    fetch('/api/auth/me').then(r => r.json()).then(d => { setUser(d.user); if (d.user) loadOrders(); }).catch(() => setUser(null));
  }, []);
  async function logout() { await fetch('/api/auth/logout', { method: 'POST' }); setUser(null); setOrders([]); }
  async function getLinks(ref: string) {
    setError(''); setLinks(null);
    const r = await fetch(`/api/account/orders/${encodeURIComponent(ref)}/links`, { method: 'POST' });
    const d = await r.json();
    if (!r.ok) { setError(d.error || s.fail); return; }
    setLinks(d.links);
  }
  return <main className="checkout-page" dir={lang === 'ar' ? 'rtl' : 'ltr'}><a href="/" className="checkout-brand">{lang === 'ar' ? '← متجر هدف' : '← HADAF Store'}</a>
    <div className="checkout-card">
      {user === undefined ? <p>{s.loading}</p> : user === null ? <AuthForm lang={lang} onDone={u => { setUser(u); loadOrders(); }} /> : <>
        <div className="account-head"><div><div className="eyebrow">{user.email}</div><h1>{s.h1}</h1></div><button className="auth-switch" onClick={logout}>{s.out}</button></div>
        {user.role === 'ADMIN' && <p><a className="button primary" href="/admin">Admin dashboard ↗</a></p>}
        <h2>{s.orders}</h2>
        {error && <p role="alert" className="checkout-error">{error}</p>}
        {links && <div className="admin-links pay-box"><strong>{s.linksTitle}</strong>{links.map((l, i) => <p key={i}>{l.productName}<br/><code dir="ltr">{l.url}</code></p>)}</div>}
        {orders.length === 0 ? <p>{s.none} <a href="/#products">{s.shop}</a></p> : <div className="checkout-lines">{orders.map(o => <div key={o.publicRef} className="account-order"><span><strong dir="ltr">{o.publicRef}</strong><br/><small>{o.items.map(i => `${lang === 'ar' ? i.product.nameAr : i.product.name} × ${i.quantity}`).join(' · ')}</small></span><span className="account-actions"><b>{(o.totalCents / 100).toFixed(2)} {o.currency}</b><small>{s.st[o.status] ?? o.status}</small>{o.status === 'PAID' && o.items.some(i => i.product.slug === BUSINESS_MANAGER_PRODUCT_SLUG) && <a className="admin-btn" href="/workspace">{s.openWorkspace}</a>}{o.status === 'PAID' && o.items.some(i => i.product.slug === FREE_WORKBOOK_PRODUCT_SLUG) && <button className="admin-btn" onClick={() => getLinks(o.publicRef)}>{s.links}</button>}{o.status === 'PENDING' && <a className="admin-btn" href="/orders">{s.track}</a>}</span></div>)}</div>}
      </>}
    </div></main>;
}
