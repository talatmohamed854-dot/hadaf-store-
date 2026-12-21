'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { readLang, type Lang } from '@/lib/i18n';

const icon = (d: ReactNode) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const ITEMS: { id: string; href: string; ar: string; en: string; icon: ReactNode }[] = [
  { id: 'home', href: '/#top', ar: 'الرئيسية', en: 'Home', icon: icon(<><path d="M3 11.5 12 4l9 7.5" /><path d="M5 10.5V20h14v-9.5" /><path d="M10 20v-5h4v5" /></>) },
  { id: 'shop', href: '/#products', ar: 'المنتجات', en: 'Shop', icon: icon(<><path d="M6 8h12l-1 12H7L6 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>) },
  { id: 'cart', href: '/checkout', ar: 'السلة', en: 'Cart', icon: icon(<><circle cx="9" cy="20" r="1.4" /><circle cx="17" cy="20" r="1.4" /><path d="M3 4h2.5l2.2 11h10l2-8H7" /></>) },
  { id: 'orders', href: '/orders', ar: 'طلباتي', en: 'Orders', icon: icon(<><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2V3Z" /><path d="M9 8h6M9 12h6" /></>) },
  { id: 'account', href: '/account', ar: 'حسابي', en: 'Account', icon: icon(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></>) },
];

/** Floating pill navigation with a sliding highlight (bottom on phones, top on desktop). */
export default function FluidNav() {
  const pathname = usePathname() || '/';
  const [lang, setLang] = useState<Lang>('en');
  const [count, setCount] = useState(0);
  const [spy, setSpy] = useState<'home' | 'shop'>('home');
  const [pill, setPill] = useState({ x: 0, w: 0, ready: false });
  const refs = useRef<(HTMLAnchorElement | null)[]>([]);

  useEffect(() => {
    const tick = () => {
      setLang(readLang());
      try {
        const c = JSON.parse(localStorage.getItem('hadaf-cart') || '[]');
        setCount(Array.isArray(c) ? c.reduce((n: number, x: { quantity?: number }) => n + (Number(x?.quantity) || 0), 0) : 0);
      } catch { setCount(0); }
    };
    tick();
    const id = setInterval(tick, 1200);
    window.addEventListener('storage', tick);
    return () => { clearInterval(id); window.removeEventListener('storage', tick); };
  }, []);

  useEffect(() => {
    if (pathname !== '/') return;
    const onScroll = () => {
      const p = document.getElementById('products');
      setSpy(p && p.getBoundingClientRect().top < window.innerHeight * 0.5 ? 'shop' : 'home');
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);

  const active = pathname === '/' ? spy
    : pathname.startsWith('/checkout') ? 'cart'
    : pathname.startsWith('/orders') ? 'orders'
    : /^\/(account|login|reset|forgot)/.test(pathname) ? 'account' : '';

  const place = useCallback(() => {
    const el = refs.current[ITEMS.findIndex(i => i.id === active)];
    if (!el) { setPill(p => ({ ...p, ready: false })); return; }
    setPill({ x: el.offsetLeft, w: el.offsetWidth, ready: true });
  }, [active]);

  useEffect(() => { place(); }, [place, lang, count]);
  useEffect(() => {
    window.addEventListener('resize', place);
    const fonts = (document as Document & { fonts?: { ready?: Promise<unknown> } }).fonts;
    fonts?.ready?.then(place);
    return () => window.removeEventListener('resize', place);
  }, [place]);

  if (pathname.startsWith('/admin')) return null;
  return (
    <nav className="fnav" aria-label="Main" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="fnav-bar">
        <span className="fnav-pill" aria-hidden="true" style={{ transform: `translateX(${pill.x}px)`, width: pill.w, opacity: pill.ready ? 1 : 0 }} />
        {ITEMS.map((it, i) => (
          <Link key={it.id} href={it.href} ref={(el: HTMLAnchorElement | null) => { refs.current[i] = el; }} className={active === it.id ? 'on' : ''} aria-current={active === it.id ? 'page' : undefined}>
            {it.icon}<span>{lang === 'ar' ? it.ar : it.en}</span>
            {it.id === 'cart' && count > 0 && <b>{count}</b>}
          </Link>
        ))}
      </div>
    </nav>
  );
}
