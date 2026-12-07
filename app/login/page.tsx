'use client';
import { useEffect, useState } from 'react';
import AuthForm from '@/components/AuthForm';
import { Lang, readLang } from '@/lib/i18n';

export default function LoginPage() {
  const [lang, setLang] = useState<Lang>('en');
  useEffect(() => setLang(readLang()), []);
  return <main className="checkout-page" dir={lang === 'ar' ? 'rtl' : 'ltr'}><a href="/" className="checkout-brand">{lang === 'ar' ? '← متجر هدف' : '← HADAF Store'}</a>
    <div className="checkout-card"><AuthForm lang={lang} onDone={u => { location.href = u.role === 'ADMIN' ? '/admin' : '/account'; }} /></div></main>;
}
