'use client';
import { FormEvent, useEffect, useState } from 'react';
import { Lang, readLang } from '@/lib/i18n';
const t = { ar: { h: 'كلمة مرور جديدة', pw: 'كلمة المرور الجديدة (10 أحرف على الأقل)', go: 'حفظ', done: 'تم تغيير كلمة المرور.', login: 'تسجيل الدخول', bad: 'تعذرت العملية.' }, en: { h: 'Choose a new password', pw: 'New password (at least 10 characters)', go: 'Save', done: 'Your password was changed.', login: 'Sign in', bad: 'Something went wrong.' } } as const;
export default function ResetPage() {
  const [lang, setLang] = useState<Lang>('en'); const [token, setToken] = useState(''); const [password, setPassword] = useState('');
  const [done, setDone] = useState(false); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { setLang(readLang()); setToken(new URLSearchParams(location.search).get('token') ?? ''); }, []);
  const s = t[lang];
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { const r = await fetch('/api/auth/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error || s.bad); setDone(true); }
    catch (err) { setError(err instanceof Error ? err.message : s.bad); } finally { setBusy(false); }
  }
  return <main className="checkout-page" dir={lang === 'ar' ? 'rtl' : 'ltr'}><div className="checkout-card"><h1>{s.h}</h1>{done ? <><p className="pay-done">{s.done}</p><a className="button primary" href="/login">{s.login}</a></> : <form onSubmit={submit} className="checkout-form"><label>{s.pw}<input type="password" dir="ltr" required minLength={10} maxLength={128} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></label>{error && <p role="alert" className="checkout-error">{error}</p>}<button className="button primary" disabled={busy || !token}>{s.go}</button></form>}</div></main>;
}
