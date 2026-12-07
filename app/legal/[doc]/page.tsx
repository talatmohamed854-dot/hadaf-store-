import { notFound } from 'next/navigation';
import { LEGAL } from '@/components/LegalContent';
import { getSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params; const d = LEGAL[doc];
  return { title: d ? `${d.titleEn} — HADAF` : 'HADAF' };
}

export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  const d = LEGAL[doc];
  if (!d) notFound();
  const cfg = await getSettings();
  const swap = (x: string) => x.replace('@HDEWN', cfg.telegram).replace('0910153123', cfg.whatsapp);
  return <main className="legal-page"><a href="/" className="checkout-brand">← HADAF Store</a>
    <article className="legal-card" dir="rtl" lang="ar"><h1>{d.titleAr}</h1>{d.ar.map(b => <section key={b.h}><h2>{b.h}</h2>{b.p.map((x, i) => <p key={i}>{swap(x)}</p>)}</section>)}</article>
    <article className="legal-card" dir="ltr" lang="en"><h1>{d.titleEn}</h1>{d.en.map(b => <section key={b.h}><h2>{b.h}</h2>{b.p.map((x, i) => <p key={i}>{swap(x)}</p>)}</section>)}</article>
  </main>;
}
