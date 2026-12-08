'use client';
import { FormEvent, useState } from 'react';
import type { Lang } from '@/lib/i18n';

export type Payment = { asset: string; network: string; address: string };
const t = {
  ar: {
    title: 'طريقة الدفع', send: 'أرسل بالضبط', to: 'إلى العنوان التالي', net: 'الشبكة', copy: 'نسخ العنوان', copied: 'تم النسخ ✓',
    warn: 'تأكد من اختيار شبكة', warn2: 'فقط. الإرسال عبر شبكة أخرى قد يؤدي إلى فقدان المبلغ. تحمّل رسوم التحويل بحيث يصل المبلغ كاملًا.',
    txLabel: 'رقم العملية (TXID) بعد الإرسال', txHint: '64 حرفًا وقد يبدأ بـ 0x. تجده في سجل السحب في محفظتك.', submit: 'إرسال رقم العملية', sending: 'جارٍ الإرسال…',
    done: 'تم استلام رقم العملية. سنراجع الإيداع ونرسل لك رابط التحميل بعد التأكيد (عادةً خلال وقت قصير). يمكنك متابعة الطلب من صفحة تتبع الطلب.',
    bad: 'تعذر إرسال رقم العملية.',
  },
  en: {
    title: 'How to pay', send: 'Send exactly', to: 'to this address', net: 'Network', copy: 'Copy address', copied: 'Copied ✓',
    warn: 'Make sure you select the', warn2: 'network only. Sending on another network can lose your funds. Cover the transfer fee so the full amount arrives.',
    txLabel: 'Transaction hash (TXID) after sending', txHint: '64 characters, may start with 0x. Find it in your wallet’s withdrawal history.', submit: 'Submit transaction hash', sending: 'Submitting…',
    done: 'Transaction hash received. We will verify the deposit and send your download link once confirmed. You can follow the order on the order tracking page.',
    bad: 'Could not submit the transaction hash.',
  },
} as const;

export default function PaymentBox({ lang, payment, reference, email, totalCents, currency, alreadySubmitted }: { lang: Lang; payment: Payment; reference: string; email: string; totalCents: number; currency: string; alreadySubmitted?: boolean }) {
  const s = t[lang];
  const [tx, setTx] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(Boolean(alreadySubmitted));
  const [copied, setCopied] = useState(false);
  const amount = (totalCents / 100).toFixed(2);
  async function copy() { try { await navigator.clipboard.writeText(payment.address); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ } }
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const r = await fetch('/api/orders/payment', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reference, email, txId: tx.trim() }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || s.bad);
      setSent(true);
    } catch (err) { setError(err instanceof Error ? err.message : s.bad); }
    finally { setBusy(false); }
  }
  return <section className="pay-box" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
    <h2>{s.title}</h2>
    <p>{s.send} <strong>{amount} {payment.asset}</strong> {s.to}:</p>
    <div className="pay-address"><code dir="ltr">{payment.address}</code><button type="button" onClick={copy}>{copied ? s.copied : s.copy}</button></div>
    <p className="pay-warn">{s.net}: <strong>{payment.network}</strong>. {s.warn} <strong>{payment.network}</strong> {s.warn2} <small>({currency})</small></p>
    {sent ? <p className="pay-done">{s.done}</p> : <form onSubmit={submit} className="checkout-form">
      <label>{s.txLabel}<input dir="ltr" required pattern="(0x)?[0-9a-fA-F]{64}" minLength={64} maxLength={66} value={tx} onChange={e => setTx(e.target.value)} placeholder="a1b2…"/></label>
      <p className="checkout-note">{s.txHint}</p>
      {error && <p role="alert" className="checkout-error">{error}</p>}
      <button className="button primary" disabled={busy}>{busy ? s.sending : s.submit}</button>
    </form>}
  </section>;
}
