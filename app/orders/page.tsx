'use client';
import { FormEvent, useEffect, useState } from 'react';
import PaymentBox, { Payment } from '@/components/PaymentBox';
import { Lang, readLang } from '@/lib/i18n';

type Result = { publicRef: string; status: string; currency: string; totalCents: number; createdAt: string; txId: boolean; items: { quantity: number; unitPriceCents: number; product: { name: string; nameAr: string } }[] };
const t = {
  ar: { eyebrow: 'دعم الطلبات', h1: 'تتبع طلبك', intro: 'أدخل رقم الطلب والبريد الإلكتروني المستخدم عند الشراء.', ref: 'رقم الطلب', email: 'البريد الإلكتروني', find: 'بحث عن الطلب', checking: 'جارٍ البحث…', order: 'الطلب', status: 'الحالة', total: 'الإجمالي', placed: 'تاريخ الطلب', paid: 'تم تأكيد الدفع. يصلك رابط التحميل عبر البريد الإلكتروني أو عبر قناة الدعم. إذا لم يصلك، تواصل معنا وسنعيد إرساله.', pending: 'بانتظار الدفع والتأكيد.', failed: 'لم يتم تأكيد الدفع لهذا الطلب. تواصل مع الدعم إن كنت قد دفعت.', refunded: 'تم استرداد هذا الطلب.', st: { PENDING: 'قيد الانتظار', PAID: 'مدفوع', FAILED: 'فشل', REFUNDED: 'مسترد' } as Record<string, string>, nf: 'لم يتم العثور على الطلب.' },
  en: { eyebrow: 'ORDER SUPPORT', h1: 'Track your order', intro: 'Enter the order reference and the email used at checkout.', ref: 'Order reference', email: 'Checkout email', find: 'Find order', checking: 'Checking…', order: 'Order', status: 'Status', total: 'Total', placed: 'Order placed', paid: 'Payment confirmed. Your download link is sent by email or through our support channel. If you did not receive it, contact us and we will resend it.', pending: 'Awaiting payment and confirmation.', failed: 'Payment was not confirmed for this order. Contact support if you already paid.', refunded: 'This order was refunded.', st: { PENDING: 'PENDING', PAID: 'PAID', FAILED: 'FAILED', REFUNDED: 'REFUNDED' } as Record<string, string>, nf: 'Could not find order.' },
} as const;

export default function OrderLookupPage() {
  const [lang, setLang] = useState<Lang>('en');
  const [reference, setReference] = useState(''); const [email, setEmail] = useState('');
  const [result, setResult] = useState<Result | null>(null); const [payment, setPayment] = useState<Payment | null>(null);
  const [error, setError] = useState(''); const [loading, setLoading] = useState(false);
  useEffect(() => setLang(readLang()), []);
  const s = t[lang];
  async function submit(e: FormEvent) {
    e.preventDefault(); setLoading(true); setError(''); setResult(null); setPayment(null);
    try {
      const r = await fetch('/api/orders/lookup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reference, email }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || s.nf);
      setResult(d.order); setPayment(d.payment ?? null);
    } catch (err) { setError(err instanceof Error ? err.message : s.nf); }
    finally { setLoading(false); }
  }
  return <main className="lookup-page" dir={lang === 'ar' ? 'rtl' : 'ltr'}><a href="/" className="lookup-brand">HADAF <span>Digital Store</span></a><section className="lookup-card"><p className="eyebrow">{s.eyebrow}</p><h1>{s.h1}</h1><p>{s.intro}</p>
    <form onSubmit={submit}><label htmlFor="ref">{s.ref}</label><input id="ref" dir="ltr" required minLength={6} maxLength={40} value={reference} onChange={e => setReference(e.target.value)} placeholder="HDF-XXXXXXXX"/><label htmlFor="email">{s.email}</label><input id="email" dir="ltr" type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/><button disabled={loading}>{loading ? s.checking : s.find}</button></form>
    {error && <p role="alert" className="lookup-error">{error}</p>}
    {result && <div className="lookup-result"><h2>{s.order} <span dir="ltr">{result.publicRef}</span></h2><p>{s.status}: <strong>{s.st[result.status] ?? result.status}</strong></p><p>{s.total}: <strong>{(result.totalCents / 100).toFixed(2)} {result.currency}</strong></p><ul>{result.items.map((i, n) => <li key={n}>{lang === 'ar' ? i.product.nameAr : i.product.name} × {i.quantity}</li>)}</ul><p className="lookup-small">{s.placed}: {new Date(result.createdAt).toLocaleString()}</p>
      {result.status === 'PAID' && <p>{s.paid}</p>}{result.status === 'FAILED' && <p>{s.failed}</p>}{result.status === 'REFUNDED' && <p>{s.refunded}</p>}
      {result.status === 'PENDING' && (payment ? <PaymentBox lang={lang} payment={payment} reference={result.publicRef} email={email.trim().toLowerCase()} totalCents={result.totalCents} currency={result.currency} alreadySubmitted={result.txId} /> : <p>{s.pending}</p>)}
    </div>}</section></main>;
}
