'use client';
import Link from 'next/link';
import { FormEvent, useState } from 'react';
import type { Lang } from '@/lib/i18n';

const t = {
  ar: { login: 'تسجيل الدخول', register: 'إنشاء حساب', hello: 'أهلًا بك!', noAcc: 'ليس لديك حساب؟', back: 'مرحبًا بعودتك!', haveAcc: 'لديك حساب بالفعل؟', email: 'البريد الإلكتروني', password: 'كلمة المرور', newPassword: 'كلمة المرور (10 أحرف على الأقل)', forgot: 'نسيت كلمة المرور؟', busy: 'جارٍ…', fail: 'تعذرت العملية.', guest: 'تريد الشراء فقط؟', guestLink: 'تصفّح المنتجات كضيف', staff: 'دخول الإدارة' },
  en: { login: 'Sign in', register: 'Create account', hello: 'Hello, Welcome!', noAcc: "Don't have an account?", back: 'Welcome Back!', haveAcc: 'Already have an account?', email: 'Email', password: 'Password', newPassword: 'Password (10+ characters)', forgot: 'Forgot password?', busy: 'Please wait…', fail: 'Something went wrong.', guest: 'Just want to buy?', guestLink: 'Browse products as a guest', staff: 'Staff sign-in' },
} as const;

const Mail = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7 8 6 8-6" /></svg>;
const Lock = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="3" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;

/** Login / registration card: a coloured panel slides across the card to switch between the two forms. */
export default function AuthCard({ lang, onDone, allowRegister = true, admin = false }: { lang: Lang; onDone: (user: { email: string; role: string }) => void; allowRegister?: boolean; admin?: boolean }) {
  const s = t[lang];
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const go = (m: 'login' | 'register') => { setMode(m); setError(''); setPassword(''); };

  async function submit(e: FormEvent, m: 'login' | 'register') {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const r = await fetch(`/api/auth/${m}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || s.fail);
      onDone(d.user);
    } catch (err) { setError(err instanceof Error ? err.message : s.fail); }
    finally { setBusy(false); }
  }

  const fields = (m: 'login' | 'register') => (<>
    <div className="auth-field"><input type="email" dir="ltr" required maxLength={254} autoComplete="email" aria-label={s.email} placeholder={s.email} value={email} onChange={e => setEmail(e.target.value)} /><Mail /></div>
    <div className="auth-field"><input type="password" dir="ltr" required minLength={m === 'register' ? 10 : 1} maxLength={128} autoComplete={m === 'login' ? 'current-password' : 'new-password'} aria-label={s.password} placeholder={m === 'register' ? s.newPassword : s.password} value={password} onChange={e => setPassword(e.target.value)} /><Lock /></div>
    {error && <p role="alert" className="auth-error">{error}</p>}
  </>);

  return (
    <div className="auth-wrap">
      <div className={`auth-card${mode === 'register' ? ' is-register' : ''}`}>
        <div className="auth-panel">
          <div className="auth-copy c-login" dir={dir}>
            <h2>{admin ? s.staff : s.hello}</h2>
            {allowRegister && <><p>{s.noAcc}</p><button type="button" onClick={() => go('register')}>{s.register}</button></>}
          </div>
          {allowRegister && <div className="auth-copy c-register" dir={dir}><h2>{s.back}</h2><p>{s.haveAcc}</p><button type="button" onClick={() => go('login')}>{s.login}</button></div>}
        </div>
        <form className="auth-form f-login" dir={dir} onSubmit={e => submit(e, 'login')} aria-hidden={mode === 'register'}>
          <h1>{s.login}</h1>
          {fields('login')}
          <div className="auth-links"><Link href="/forgot">{s.forgot}</Link></div>
          <button className="auth-submit" disabled={busy}>{busy ? s.busy : s.login}</button>
          {!admin && <p className="auth-guest">{s.guest} <Link href="/#products">{s.guestLink}</Link></p>}
        </form>
        {allowRegister && (
          <form className="auth-form f-register" dir={dir} onSubmit={e => submit(e, 'register')} aria-hidden={mode === 'login'}>
            <h1>{s.register}</h1>
            {fields('register')}
            <button className="auth-submit" disabled={busy}>{busy ? s.busy : s.register}</button>
            <p className="auth-guest">{s.guest} <Link href="/#products">{s.guestLink}</Link></p>
          </form>
        )}
      </div>
    </div>
  );
}
