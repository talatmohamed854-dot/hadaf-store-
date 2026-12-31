'use client';
import { useEffect, useMemo, useState } from 'react';
import PaymentBox, { Payment } from '@/components/PaymentBox';
import { Lang, readLang } from '@/lib/i18n';
import { BUSINESS_MANAGER_PRODUCT_SLUG } from '@/lib/product-slugs';

type Product = { id: string; slug: string; name: string; nameAr: string; priceCents: number; currency: string };
type CartLine = { productId: string; quantity: number };
type OrderInfo = { publicRef: string; status: string; totalCents: number; currency: string; email: string };
type DownloadInfo = { productName: string; url: string };
const t = {
  ar: { back: '← متجر هدف', eyebrow: 'إتمام الطلب', h1: 'أكمل طلبك', h1done: 'تم إنشاء الطلب', empty: 'سلتك فارغة.', browse: 'تصفح المنتجات', remove: 'إزالة', decrease: 'تقليل الكمية', increase: 'زيادة الكمية', total: 'الإجمالي', email: 'البريد الإلكتروني لاستلام المنتج', note: 'الدفع بعملة USDT. بعد إنشاء الطلب ستظهر لك تعليمات الدفع.', appNote: 'ترخيص تطبيق الويب يرتبط بحساب HADAF. سجّل الدخول أولاً ليتم تفعيل الترخيص في حسابك بعد تأكيد الدفع.', signIn: 'تسجيل الدخول أو إنشاء حساب', freeNote: 'هذا المنتج مجاني. سيظهر رابط التنزيل مباشرة بعد إتمام الطلب.', create: 'إنشاء الطلب ودفع USDT', getFree: 'احصل على النسخة المجانية', creating: 'جارٍ إنشاء الطلب…', ref: 'رقم الطلب', saveRef: 'احفظ رقم الطلب لمتابعة حالته.', track: 'تتبع الطلب', download: 'تنزيل المنتج', downloadHelp: 'رابط التنزيل محدود الصلاحية وعدد مرات الاستخدام.', load: 'تعذر تحميل المنتجات. حدّث الصفحة.', fail: 'تعذر إنشاء الطلب.' },
  en: { back: '← HADAF Store', eyebrow: 'CHECKOUT', h1: 'Complete your order', h1done: 'Order created', empty: 'Your cart is empty.', browse: 'Browse products', remove: 'Remove', decrease: 'Decrease quantity', increase: 'Increase quantity', total: 'Total', email: 'Email for delivery', note: 'Payment is in USDT. Payment instructions appear after the order is created.', appNote: 'The web-app license is linked to your HADAF account. Sign in first so access can be activated on your account after payment is confirmed.', signIn: 'Sign in or create an account', freeNote: 'This product is free. Your download link will appear as soon as the order is complete.', create: 'Create order & pay with USDT', getFree: 'Get free version', creating: 'Creating order…', ref: 'Order reference', saveRef: 'Save this reference to track your order.', track: 'Track order', download: 'Download product', downloadHelp: 'The download link has a limited validity period and download count.', load: 'Could not load products. Refresh and try again.', fail: 'Could not create order.' },
} as const;

export default function CheckoutPage() {
  const [lang, setLang] = useState<Lang>('en');
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<OrderInfo | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [downloads, setDownloads] = useState<DownloadInfo[]>([]);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const s = t[lang];
  function toggleLanguage() { const next: Lang = lang === 'ar' ? 'en' : 'ar'; setLang(next); try { localStorage.setItem('hadaf-lang', next); } catch { /* ignore storage failures */ } }
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  useEffect(() => {
    setLang(readLang());
    try {
      const raw = localStorage.getItem('hadaf-cart');
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) setCart(parsed.filter((x): x is CartLine => x && typeof x.productId === 'string' && Number.isInteger(x.quantity) && x.quantity > 0));
    } catch { setCart([]); }
    fetch('/api/products', { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error('Product list unavailable'); return r.json(); })
      .then(data => {
        if (!Array.isArray(data.products)) throw new Error('Invalid product list');
        const activeProducts: Product[] = data.products;
        setProducts(activeProducts);
        const activeIds = new Set(activeProducts.map(product => product.id));
        setCart(current => {
          const next = current.filter(line => activeIds.has(line.productId));
          try { localStorage.setItem('hadaf-cart', JSON.stringify(next)); } catch { /* ignore storage failures */ }
          return next;
        });
      })
      .catch(() => setError(t[readLang()].load));
  }, []);
  const lines = useMemo(() => cart.map(c => ({ ...c, product: products.find(p => p.id === c.productId) })).filter(c => c.product), [cart, products]);
  const total = lines.reduce((sum, line) => sum + line.product!.priceCents * line.quantity, 0);
  const includesBusinessManager = lines.some(line => line.product?.slug === BUSINESS_MANAGER_PRODUCT_SLUG);
  const name = (p: Product) => (lang === 'ar' ? p.nameAr : p.name);
  function updateQuantity(productId: string, quantity: number) {
    const next = cart.map(line => line.productId === productId ? { ...line, quantity: Math.max(1, Math.min(10, quantity)) } : line);
    setCart(next);
    try { localStorage.setItem('hadaf-cart', JSON.stringify(next)); } catch { /* ignore storage failures */ }
  }
  function removeItem(productId: string) {
    const next = cart.filter(line => line.productId !== productId);
    setCart(next);
    try { localStorage.setItem('hadaf-cart', JSON.stringify(next)); } catch { /* ignore storage failures */ }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(''); setNeedsSignIn(false);
    try {
      const response = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, items: lines.map(({ productId, quantity }) => ({ productId, quantity })) }) });
      const data = await response.json();
      if (response.status === 401 && includesBusinessManager) setNeedsSignIn(true);
      if (!response.ok) throw new Error(data.error || s.fail);
      setOrder(data.order); setPayment(data.payment ?? null); setDownloads(Array.isArray(data.downloads) ? data.downloads : []);
      try { localStorage.setItem('hadaf-last-order', JSON.stringify({ reference: data.order.publicRef, email: data.order.email || email.trim().toLowerCase() })); } catch { /* ignore */ }
      localStorage.removeItem('hadaf-cart'); setCart([]);
    } catch (e) { setError(e instanceof Error ? e.message : s.fail); }
    finally { setBusy(false); }
  }
  return <main className="checkout-page" dir={lang === 'ar' ? 'rtl' : 'ltr'}><div className="checkout-topbar"><a href="/" className="checkout-brand">{s.back}</a><button type="button" className="lang" onClick={toggleLanguage}>{lang === 'ar' ? 'English' : 'عربي'}</button></div><div className="checkout-card"><div className="eyebrow">{s.eyebrow}</div><h1>{order ? s.h1done : s.h1}</h1>
    {order ? <section className="order-result"><dl><dt>{s.ref}</dt><dd dir="ltr">{order.publicRef}</dd><dt>{s.total}</dt><dd>{(order.totalCents / 100).toFixed(2)} {order.currency}</dd></dl><p>{s.saveRef}</p>
      {downloads.length > 0 && <div className="free-downloads"><p>{s.downloadHelp}</p>{downloads.map((item, index) => <p key={index}><a className="button primary" href={item.url}>{s.download}: {item.productName}</a></p>)}</div>}
      {payment && <PaymentBox lang={lang} payment={payment} reference={order.publicRef} email={email.trim().toLowerCase()} totalCents={order.totalCents} currency={order.currency} />}
      <a className="button primary" href="/orders">{s.track}</a></section> : <>
      {lines.length ? <div className="checkout-lines">{lines.map(line => <div className="checkout-line" key={line.productId}><div className="checkout-line-main"><span>{name(line.product!)}</span><strong>{((line.product!.priceCents * line.quantity) / 100).toFixed(2)} {line.product!.currency}</strong></div><div className="checkout-line-controls"><button type="button" aria-label={s.decrease} disabled={line.quantity <= 1} onClick={() => updateQuantity(line.productId, line.quantity - 1)}>−</button><span>{line.quantity}</span><button type="button" aria-label={s.increase} disabled={line.quantity >= 10} onClick={() => updateQuantity(line.productId, line.quantity + 1)}>+</button><button type="button" className="checkout-remove" onClick={() => removeItem(line.productId)}>{s.remove}</button></div></div>)}<div className="checkout-total"><span>{s.total}</span><strong>{(total / 100).toFixed(2)} {lines[0]?.product?.currency ?? 'USD'}</strong></div></div> : <p>{s.empty} <a href="/#products">{s.browse}</a></p>}
      {lines.length > 0 && <form onSubmit={submit} className="checkout-form"><label>{s.email}<input type="email" dir="ltr" required maxLength={254} autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label><p className="checkout-note">{total === 0 ? s.freeNote : includesBusinessManager ? s.appNote : s.note}</p>{error && <p role="alert" className="checkout-error">{error}</p>}{needsSignIn && <p className="checkout-note"><a className="text-link" href="/login?returnTo=%2Fcheckout">{s.signIn} →</a></p>}<button className="button primary" disabled={busy || !lines.length}>{busy ? s.creating : total === 0 ? s.getFree : s.create}</button></form>}
    </>}</div></main>;
}
