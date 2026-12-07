'use client';
import { FormEvent, useEffect, useState } from 'react';
import { Lang, readLang } from '@/lib/i18n';
const t = { ar: { h: 'استعادة كلمة المرور', email: 'البريد الإلكتروني', go: 'إرسال الرابط', done: 'إذا كان البريد مسجلًا فستصلك رسالة بالرابط خلال دقائق. تحقق من الرسائل غير المرغوب فيها.', back: '← تسجيل الدخول' }, en: { h: 'Reset your password', email: 'Email', go: 'Send link', done: 'If that email has an account, a reset link is on its way. Check your spam folder.', back: '← Sign in' } } as const;
export default function ForgotPage() {
  const [lang, setLang] = useState<Lang>('en'); const [email, setEmail] = useState(''); const [sent, setSent] = useState(false); const [busy, setBusy] = useState(false);
  useEffect(() => setLang(readLang()), []);
  const s = t[lang];
  async function submit(e: FormEvent) { e.preventDefault(); setBusy(true); await fetch('/api/auth/forgot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) }).catch(() => undefined); setSent(true); setBusy(false); }
  return <main className="checkout-page" dir={lang === 'ar' ? 'rtl' : 'ltr'}><a href="/login" className="checkout-brand">{s.back}</a><div className="checkout-card"><h1>{s.h}</h1>{sent ? <p className="pay-done">{s.done}</p> : <form onSubmit={submit} className="checkout-form"><label>{s.email}<input type="email" dir="ltr" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></label><button className="button primary" disabled={busy}>{s.go}</button></form>}</div></main>;
}
