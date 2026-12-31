'use client';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import PaymentBox, { Payment } from '@/components/PaymentBox';
import { Lang, readLang } from '@/lib/i18n';
import { BUSINESS_MANAGER_PRODUCT_SLUG, FREE_WORKBOOK_PRODUCT_SLUG } from '@/lib/product-slugs';

type Result = { publicRef: string; status: string; paymentProvider: string | null; currency: string; totalCents: number; createdAt: string; txId: boolean; items: { quantity: number; unitPriceCents: number; product: { name: string; nameAr: string; slug: string } }[] };
type Link = { productName: string; url: string };
const t = {
  ar: { eyebrow: 'دعم الطلبات', h1: 'تتبع طلبك', intro: 'أدخل رقم الطلب والبريد الإلكتروني المستخدم عند الشراء.', ref: 'رقم الطلب', email: 'البريد الإلكتروني', find: 'بحث عن الطلب', checking: 'جارٍ البحث…', order: 'الطلب', status: 'الحالة', total: 'الإجمالي', placed: 'تاريخ الطلب', paid: 'تم تأكيد الدفع. يمكنك الآن الدخول إلى المنتج أو تنزيل الملفات التابعة لطلبك.', managerReady: 'تم تأكيد الترخيص. مساحة عملك جاهزة.', openWorkspace: 'فتح مساحة العمل', freeReady: 'طلبك المجاني جاهز. يمكنك استخراج رابط تنزيل جديد من الأسفل.', getLinks: 'احصل على رابط التحميل', gettingLinks: 'جارٍ إنشاء الرابط…', linksTitle: 'رابط التحميل — احفظه ولا تشاركه', copy: 'نسخ', copied: 'تم النسخ ✓', open: 'تحميل', pending: 'بانتظار الدفع والتأكيد. تتحدث هذه الصفحة تلقائيًا، وسيظهر رابط التحميل هنا فور تأكيد الدفع.', failed: 'لم يتم تأكيد الدفع لهذا الطلب. تواصل مع الدعم إن كنت قد دفعت.', refunded: 'تم استرداد هذا الطلب.', st: { PENDING: 'قيد الانتظار', PAID: 'مدفوع', FREE: 'طلب مجاني', FAILED: 'فشل', REFUNDED: 'مسترد' } as Record<string, string>, nf: 'لم يتم العثور على الطلب.', fail: 'تعذرت العملية.' },
  en: { eyebrow: 'ORDER SUPPORT', h1: 'Track your order', intro: 'Enter the order reference and the email used at checkout.', ref: 'Order reference', email: 'Checkout email', find: 'Find order', checking: 'Checking…', order: 'Order', status: 'Status', total: 'Total', placed: 'Order placed', paid: 'Payment confirmed. You can now open your workspace or download the files in your order.', managerReady: 'Your Business Manager licence is active. Your workspace is ready.', openWorkspace: 'Open workspace', freeReady: 'Your free product is ready. Get a fresh download link below.', getLinks: 'Get my download link', gettingLinks: 'Creating your link…', linksTitle: 'Download link — keep it private', copy: 'Copy', copied: 'Copied ✓', open: 'Download', pending: 'Awaiting payment and confirmation. This page updates automatically and your download link appears here as soon as the payment is confirmed.', failed: 'Payment was not confirmed for this order. Contact support if you already paid.', refunded: 'This order was refunded.', st: { PENDING: 'PENDING', PAID: 'PAID', FREE: 'FREE ORDER', FAILED: 'FAILED', REFUNDED: 'REFUNDED' } as Record<string, string>, nf: 'Could not find order.', fail: 'Something went wrong.' },
} as const;

export default function OrderLookupPage() {
  const [lang, setLang] = useState<Lang>('en');
  const [reference, setReference] = useState(''); const [email, setEmail] = useState('');
  const [result, setResult] = useState<Result | null>(null); const [payment, setPayment] = useState<Payment | null>(null);
  const [links, setLinks] = useState<Link[] | null>(null); const [linksBusy, setLinksBusy] = useState(false);
  const [error, setError] = useState(''); const [loading, setLoading] = useState(false); const [copied, setCopied] = useState(-1);
  const cur = useRef({ ref: '', mail: '' });
  const wasPending = useRef(false);
  const s = t[lang];
  function toggleLanguage() { const next: Lang = lang === 'ar' ? 'en' : 'ar'; setLang(next); try { localStorage.setItem('hadaf-lang', next); } catch { /* ignore storage failures */ } }

  const getLinks = useCallback(async (ref: string, mail: string) => {
    setLinksBusy(true); setError('');
    try {
      const r = await fetch('/api/orders/links', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reference: ref, email: mail }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || t[readLang()].fail);
      setLinks(d.links);
    } catch (err) { setError(err instanceof Error ? err.message : t[readLang()].fail); }
    finally { setLinksBusy(false); }
  }, []);

  const lookup = useCallback(async (ref: string, mail: string, silent = false) => {
    if (!silent) { setLoading(true); setError(''); setResult(null); setPayment(null); setLinks(null); wasPending.current = false; }
    try {
      const r = await fetch('/api/orders/lookup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reference: ref, email: mail }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || t[readLang()].nf);
      setResult(d.order); setPayment(d.payment ?? null);
      cur.current = { ref, mail };
      try { localStorage.setItem('hadaf-last-order', JSON.stringify({ reference: ref, email: mail })); } catch { /* ignore */ }
      if (d.order.status === 'PENDING') wasPending.current = true;
      else if (d.order.status === 'PAID' && wasPending.current) {
        wasPending.current = false;
        if (d.order.items.some((item: Result['items'][number]) => item.product.slug === FREE_WORKBOOK_PRODUCT_SLUG)) getLinks(ref, mail);
      } // create download links only for downloadable products
    } catch (err) { if (!silent) setError(err instanceof Error ? err.message : t[readLang()].nf); }
    finally { if (!silent) setLoading(false); }
  }, [getLinks]);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  useEffect(() => {
    setLang(readLang());
    try {
      const o = JSON.parse(localStorage.getItem('hadaf-last-order') || 'null');
      if (o?.reference && o?.email) { setReference(o.reference); setEmail(o.email); lookup(o.reference, o.email); }
    } catch { /* ignore */ }
  }, [lookup]);

  const status = result?.status;
  useEffect(() => {
    if (status !== 'PENDING') return;
    const id = setInterval(() => { if (document.visibilityState === 'visible' && cur.current.ref) lookup(cur.current.ref, cur.current.mail, true); }, 20000);
    return () => clearInterval(id);
  }, [status, lookup]);

  function submit(e: FormEvent) { e.preventDefault(); lookup(reference.trim(), email.trim().toLowerCase()); }
  async function copy(url: string, i: number) { try { await navigator.clipboard.writeText(url); setCopied(i); setTimeout(() => setCopied(-1), 2000); } catch { /* ignore */ } }

  return <main className="lookup-page" dir={lang === 'ar' ? 'rtl' : 'ltr'}><div className="lookup-topbar"><a href="/" className="lookup-brand">HADAF <span>Digital Store</span></a><button type="button" className="lang" onClick={toggleLanguage}>{lang === 'ar' ? 'English' : 'عربي'}</button></div><section className="lookup-card"><p className="eyebrow">{s.eyebrow}</p><h1>{s.h1}</h1><p>{s.intro}</p>
    <form onSubmit={submit}><label htmlFor="ref">{s.ref}</label><input id="ref" dir="ltr" required minLength={6} maxLength={40} value={reference} onChange={e => setReference(e.target.value)} placeholder="HDF-XXXXXXXX"/><label htmlFor="email">{s.email}</label><input id="email" dir="ltr" type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/><button disabled={loading}>{loading ? s.checking : s.find}</button></form>
    {error && <p role="alert" className="lookup-error">{error}</p>}
    {result && <div className="lookup-result"><h2>{s.order} <span dir="ltr">{result.publicRef}</span></h2><p>{s.status}: <strong>{s.st[result.paymentProvider === 'FREE' ? 'FREE' : result.status] ?? result.status}</strong></p><p>{s.total}: <strong>{(result.totalCents / 100).toFixed(2)} {result.currency}</strong></p><ul>{result.items.map((i, n) => <li key={n}>{lang === 'ar' ? i.product.nameAr : i.product.name} × {i.quantity}</li>)}</ul><p className="lookup-small">{s.placed}: {new Date(result.createdAt).toLocaleString(lang === 'ar' ? 'ar' : 'en')}</p>
      {result.status === 'PAID' && <>
        {result.items.some(i => i.product.slug === BUSINESS_MANAGER_PRODUCT_SLUG) && <><p>{s.managerReady}</p><a className="button primary" href="/workspace">{s.openWorkspace}</a></>}
        {result.items.some(i => i.product.slug === FREE_WORKBOOK_PRODUCT_SLUG) && <>
          <p>{result.paymentProvider === 'FREE' ? s.freeReady : s.paid}</p>
          {!links && <button className="button primary" disabled={linksBusy} onClick={() => getLinks(cur.current.ref || reference.trim(), cur.current.mail || email.trim().toLowerCase())}>{linksBusy ? s.gettingLinks : s.getLinks}</button>}
          {links && <div className="pay-box"><strong>{s.linksTitle}</strong>{links.map((l, i) => <p key={i}>{l.productName}<br/><code dir="ltr">{l.url}</code><br/><a className="admin-btn" style={{ display: 'inline-block', marginTop: 8, marginInlineEnd: 8 }} href={l.url}>{s.open}</a><button type="button" className="admin-btn" onClick={() => copy(l.url, i)}>{copied === i ? s.copied : s.copy}</button></p>)}</div>}
        </>}
      </>}
      {result.status === 'FAILED' && <p>{s.failed}</p>}{result.status === 'REFUNDED' && <p>{s.refunded}</p>}
      {result.status === 'PENDING' && <>{payment ? <PaymentBox lang={lang} payment={payment} reference={result.publicRef} email={email.trim().toLowerCase()} totalCents={result.totalCents} currency={result.currency} alreadySubmitted={result.txId} /> : null}<p className="pay-done">{s.pending}</p></>}
    </div>}</section></main>;
}
