'use client';
import { FormEvent, useState } from 'react';
import type { Lang } from '@/lib/i18n';

const t = {
  ar: { login: 'تسجيل الدخول', register: 'إنشاء حساب', email: 'البريد الإلكتروني', password: 'كلمة المرور', hint: '10 أحرف على الأقل', go: 'متابعة', busy: 'جارٍ…', switchToReg: 'ليس لديك حساب؟ أنشئ حسابًا', switchToLogin: 'لديك حساب؟ سجّل الدخول', fail: 'تعذرت العملية.', forgot: 'نسيت كلمة المرور؟' },
  en: { login: 'Sign in', register: 'Create account', email: 'Email', password: 'Password', hint: 'At least 10 characters', go: 'Continue', busy: 'Please wait…', switchToReg: 'No account? Create one', switchToLogin: 'Have an account? Sign in', fail: 'Something went wrong.', forgot: 'Forgot password?' },
} as const;

export default function AuthForm({ lang, onDone, allowRegister = true }: { lang: Lang; onDone: (user: { email: string; role: string }) => void; allowRegister?: boolean }) {
  const s = t[lang];
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const r = await fetch(`/api/auth/${mode}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || s.fail);
      onDone(d.user);
    } catch (err) { setError(err instanceof Error ? err.message : s.fail); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="checkout-form" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
    <h2>{mode === 'login' ? s.login : s.register}</h2>
    <label>{s.email}<input type="email" dir="ltr" required maxLength={254} autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
    <label>{s.password}<input type="password" dir="ltr" required minLength={mode === 'register' ? 10 : 1} maxLength={128} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} /></label>
    {mode === 'register' && <p className="checkout-note">{s.hint}</p>}
    {error && <p role="alert" className="checkout-error">{error}</p>}
    <button className="button primary" disabled={busy}>{busy ? s.busy : s.go}</button>
    {mode === 'login' && <a className="auth-switch" href="/forgot">{s.forgot}</a>}
    {allowRegister && <button type="button" className="auth-switch" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>{mode === 'login' ? s.switchToReg : s.switchToLogin}</button>}
  </form>;
}
