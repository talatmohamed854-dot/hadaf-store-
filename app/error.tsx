'use client';
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <main className="checkout-page"><div className="checkout-card"><h1>حدث خطأ / Something went wrong</h1><p>حاول مرة أخرى أو تواصل مع الدعم. / Please try again or contact support.</p><button className="button primary" onClick={reset}>Retry</button></div></main>;
}
