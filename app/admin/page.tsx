'use client';
import { useEffect, useState } from 'react';
import AuthForm from '@/components/AuthForm';

type Order = { publicRef: string; email: string; status: string; currency: string; totalCents: number; createdAt: string; txId: string | null; items: { product: { slug: string; fileKey: string | null } }[] };
type Product = { id: string; slug: string; name: string; nameAr: string; description: string; descriptionAr: string; priceCents: number; currency: string; category: string; imageUrl: string | null; fileKey: string | null; active: boolean; featured: boolean };
type Links = { ref: string; email?: string; emailed?: boolean; links: { productName: string; url: string }[] };
type Settings = { storeName: string; telegram: string; whatsapp: string; supportEmail: string; announcementAr: string; announcementEn: string; deliveryDays: string; deliveryMaxDownloads: string };
type PaymentInfo = { asset: string; network: string; addressTail: string } | null;
const emptyProduct = { id: '', slug: '', name: '', nameAr: '', description: '', descriptionAr: '', price: '12.00', category: 'Templates', imageUrl: '', fileKey: '', active: true, featured: false };

async function api(path: string, init?: RequestInit) {
  const r = await fetch(path, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) }, cache: 'no-store' });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Request failed');
  return d;
}

export default function AdminPage() {
  const [me, setMe] = useState<{ email: string; role: string } | null | undefined>(undefined);
  const [tab, setTab] = useState<'orders' | 'products' | 'settings'>('orders');
  const [orders, setOrders] = useState<Order[]>([]); const [products, setProducts] = useState<Product[]>([]);
  const [filter, setFilter] = useState(''); const [links, setLinks] = useState<Links | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null); const [payment, setPayment] = useState<PaymentInfo>(null);
  const [form, setForm] = useState(emptyProduct);
  const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);

  async function loadAll(f = filter) {
    const [o, p, s] = await Promise.all([api(`/api/admin/orders${f ? `?status=${f}` : ''}`), api('/api/admin/products'), api('/api/admin/settings')]);
    setOrders(o.orders ?? []); setProducts(p.products ?? []); setSettings(s.settings); setPayment(s.payment);
  }
  useEffect(() => { fetch('/api/auth/me').then(r => r.json()).then(d => { setMe(d.user); if (d.user?.role === 'ADMIN') loadAll().catch(e => setMessage(e.message)); }).catch(() => setMe(null)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function run(fn: () => Promise<void>) { setBusy(true); setMessage(''); try { await fn(); } catch (e) { setMessage(e instanceof Error ? e.message : 'Failed'); } finally { setBusy(false); } }

  const act = (ref: string, action: 'confirm' | 'reject' | 'reissue') => {
    const q = action === 'confirm' ? `Confirm payment for ${ref}? Only after you verified the USDT deposit (amount, network, TXID) in Binance.` : action === 'reject' ? `Reject order ${ref}?` : `Create new download links for ${ref}?`;
    if (!window.confirm(q)) return;
    run(async () => {
      setLinks(null);
      const d = await api(`/api/admin/orders/${encodeURIComponent(ref)}/${action}`, { method: 'POST' });
      if (Array.isArray(d.links) && d.links.length) setLinks({ ref, email: d.email, emailed: d.emailed, links: d.links });
      setMessage(action === 'reject' ? `Order ${ref} rejected.` : d.alreadyProcessed ? `Order ${ref} was already paid.` : `Done for ${ref}.`);
      await loadAll();
    });
  };
  const editProduct = (p: Product) => setForm({ id: p.id, slug: p.slug, name: p.name, nameAr: p.nameAr, description: p.description, descriptionAr: p.descriptionAr, price: (p.priceCents / 100).toFixed(2), category: p.category, imageUrl: p.imageUrl ?? '', fileKey: p.fileKey ?? '', active: p.active, featured: p.featured });
  const saveProduct = (e: React.FormEvent) => { e.preventDefault(); run(async () => {
    const priceCents = Math.round(parseFloat(form.price) * 100);
    if (!Number.isFinite(priceCents) || priceCents < 0) throw new Error('Invalid price');
    const body = { name: form.name, nameAr: form.nameAr, description: form.description, descriptionAr: form.descriptionAr, priceCents, category: form.category, imageUrl: form.imageUrl || null, fileKey: form.fileKey || null, active: form.active, featured: form.featured };
    if (form.id) await api(`/api/admin/products/${form.id}`, { method: 'PATCH', body: JSON.stringify(body) });
    else await api('/api/admin/products', { method: 'POST', body: JSON.stringify({ ...body, slug: form.slug, currency: 'USD' }) });
    setForm(emptyProduct); setMessage('Product saved.'); await loadAll();
  }); };
  const upload = (file: File | undefined) => { if (!file) return; run(async () => {
    const fd = new FormData(); fd.append('file', file);
    const r = await fetch('/api/admin/upload', { method: 'POST', body: fd }); const d = await r.json();
    if (!r.ok) throw new Error(d.error || 'Upload failed');
    setForm(f => ({ ...f, fileKey: d.fileKey })); setMessage(`Uploaded: ${d.fileKey}`);
  }); };
  const uploadImage = (file: File | undefined) => { if (!file) return; run(async () => {
    const fd = new FormData(); fd.append('file', file); fd.append('kind', 'image');
    const r = await fetch('/api/admin/upload', { method: 'POST', body: fd }); const d = await r.json();
    if (!r.ok) throw new Error(d.error || 'Upload failed');
    setForm(f => ({ ...f, imageUrl: d.url })); setMessage('Image uploaded. Save the product to apply it.');
  }); };
  const importGoogleSheet = () => {
    if (!window.confirm('Import the linked Google Sheets workbook and replace the file attached to the FREE HADAF product? The old file will be retained for rollback.')) return;
    run(async () => {
      const result = await api('/api/admin/import-google-sheet', { method: 'POST' });
      if (result.product?.id) setForm(f => f.id === result.product.id ? { ...f, fileKey: result.product.fileKey ?? '' } : f);
      await loadAll();
      setMessage(`Imported ${result.fileName} (${result.sizeBytes} bytes) and attached it to the free product.`);
    });
  };
  const saveSettings = (e: React.FormEvent) => { e.preventDefault(); if (!settings) return; run(async () => { const d = await api('/api/admin/settings', { method: 'PUT', body: JSON.stringify(settings) }); setSettings(d.settings); setMessage('Settings saved.'); }); };
  const [resetEmail, setResetEmail] = useState(''); const [resetUrl, setResetUrl] = useState('');
  const makeReset = (e: React.FormEvent) => { e.preventDefault(); run(async () => { const d = await api('/api/admin/users/reset-link', { method: 'POST', body: JSON.stringify({ email: resetEmail }) }); setResetUrl(d.url); setMessage('Reset link created (valid 1 hour). Send it to the customer.'); }); };
  const logout = async () => { await fetch('/api/auth/logout', { method: 'POST' }); setMe(null); };
  const setS = (k: keyof Settings, v: string) => setSettings(s => (s ? { ...s, [k]: v } : s));

  if (me === undefined) return <main className="admin-shell"><p>Loading…</p></main>;
  if (!me || me.role !== 'ADMIN') return <main className="checkout-page"><a href="/" className="checkout-brand">← HADAF Store</a><div className="checkout-card"><div className="eyebrow">ADMIN</div>{me && <p className="checkout-error">This account is not an administrator.</p>}<AuthForm lang="en" allowRegister={false} onDone={u => { setMe(u); if (u.role === 'ADMIN') loadAll().catch(e => setMessage(e.message)); }} /></div></main>;

  return <main className="admin-shell">
    <header className="admin-head"><a href="/" className="brand">HADAF <span>ADMIN</span></a><span>{me.email} · <button className="auth-switch" onClick={logout}>Sign out</button></span></header>
    <div className="admin-tabs">{(['orders', 'products', 'settings'] as const).map(x => <button key={x} className={tab === x ? 'on' : ''} onClick={() => setTab(x)}>{x}</button>)}</div>
    {message && <p role="status" className="admin-message">{message}</p>}
    {links && <section className="admin-panel admin-links"><h2>Download links — {links.ref}</h2><p className="muted">{links.emailed ? `Also emailed to ${links.email}.` : `Not emailed. Send these to ${links.email ?? 'the customer'} by Telegram/WhatsApp/email.`} Shown only once.</p>{links.links.map((l, i) => <p key={i}><strong>{l.productName}</strong><code>{l.url}</code></p>)}<button className="admin-btn" onClick={() => navigator.clipboard?.writeText(links.links.map(l => `${l.productName}\n${l.url}`).join('\n\n'))}>Copy all</button> {links.email && <a className="admin-btn" style={{ display: 'inline-block', marginInlineStart: 8 }} href={`mailto:${links.email}?subject=${encodeURIComponent('HADAF — ' + links.ref)}&body=${encodeURIComponent(links.links.map(l => `${l.productName}\n${l.url}`).join('\n\n'))}`}>Email the customer</a>}</section>}

    {tab === 'orders' && <section className="admin-panel"><h2>Orders <span>{orders.length}</span></h2>
      <div className="admin-filters">{['', 'PENDING', 'PAID', 'FAILED'].map(f => <button key={f || 'all'} className={filter === f ? 'on' : ''} onClick={() => { setFilter(f); run(() => loadAll(f)); }}>{f || 'ALL'}</button>)}</div>
      <div className="admin-table-wrap"><table><thead><tr><th>Reference</th><th>Total</th><th>Status</th><th>TXID</th><th>Actions</th></tr></thead><tbody>{orders.map(o => <tr key={o.publicRef}><td>{o.publicRef}<small>{o.email}</small></td><td>{(o.totalCents / 100).toFixed(2)} {o.currency}</td><td>{o.status}</td><td>{o.txId ? <code title={o.txId}>{o.txId.slice(0, 10)}…{o.txId.slice(-6)}</code> : '—'}</td><td className="admin-actions">{o.status === 'PENDING' && <><button onClick={() => act(o.publicRef, 'confirm')} disabled={busy}>Confirm paid</button><button className="danger" onClick={() => act(o.publicRef, 'reject')} disabled={busy}>Reject</button></>}{o.status === 'PAID' && o.items.some(i => i.product.slug !== 'freelancer-business-manager' && Boolean(i.product.fileKey)) && <button onClick={() => act(o.publicRef, 'reissue')} disabled={busy}>New links</button>}</td></tr>)}</tbody></table></div>
      <p className="admin-note">Check in Binance → Wallet → Transaction History → Deposit that the full amount arrived on the right network before pressing “Confirm paid”. One TXID can confirm only one order.</p></section>}

    {tab === 'products' && <section className="admin-grid">
      <article className="admin-panel"><h2>Products <span>{products.length}</span></h2><div className="admin-actions" style={{ marginBottom: 12 }}><button type="button" className="admin-btn" disabled={busy} onClick={importGoogleSheet}>Import Google Sheets workbook into free product</button></div><div className="admin-table-wrap"><table><thead><tr><th>Product</th><th>Price</th><th>File</th><th>Status</th><th /></tr></thead><tbody>{products.map(p => <tr key={p.id}><td>{p.name}<small>{p.slug}</small></td><td>{(p.priceCents / 100).toFixed(2)} {p.currency}</td><td>{p.fileKey ? '✓' : '—'}</td><td>{p.active ? 'Active' : 'Hidden'}</td><td><button className="admin-btn" onClick={() => editProduct(p)}>Edit</button></td></tr>)}</tbody></table></div></article>
      <article className="admin-panel"><h2>{form.id ? 'Edit product' : 'New product'}</h2><form className="admin-form" onSubmit={saveProduct}>
        {!form.id && <label>Slug (a-z, 0-9, -)<input required pattern="[a-z0-9-]+" value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} /></label>}
        <label>Name (EN)<input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
        <label>الاسم (AR)<input required dir="rtl" value={form.nameAr} onChange={e => setForm({ ...form, nameAr: e.target.value })} /></label>
        <label>Description (EN)<textarea required rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
        <label>الوصف (AR)<textarea required dir="rtl" rows={3} value={form.descriptionAr} onChange={e => setForm({ ...form, descriptionAr: e.target.value })} /></label>
        <label>Price (USD)<input required inputMode="decimal" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} /></label>
        <label>Category<input required value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} /></label>
        <label>Product image (shown in the store)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => uploadImage(e.target.files?.[0])} /><small>{form.imageUrl ? `Current: ${form.imageUrl}` : 'No image — a default card is shown.'}</small></label>
        <label>Private file (delivered after payment)<input type="file" onChange={e => upload(e.target.files?.[0])} /><small>{form.fileKey ? `Current: ${form.fileKey}` : 'No file attached — checkout is blocked until one is set.'}</small></label>
        <label className="admin-check"><input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} /> Visible in store</label>
        <label className="admin-check"><input type="checkbox" checked={form.featured} onChange={e => setForm({ ...form, featured: e.target.checked })} /> Featured</label>
        <div className="admin-actions"><button className="admin-btn" disabled={busy}>Save product</button>{form.id && <button type="button" className="admin-btn danger" onClick={() => setForm(emptyProduct)}>Cancel</button>}</div></form></article></section>}

    {tab === 'settings' && settings && <section className="admin-grid">
      <article className="admin-panel"><h2>Store &amp; delivery</h2><form className="admin-form" onSubmit={saveSettings}>
        <label>Store name<input value={settings.storeName} onChange={e => setS('storeName', e.target.value)} /></label>
        <label>Telegram<input dir="ltr" value={settings.telegram} onChange={e => setS('telegram', e.target.value)} /></label>
        <label>WhatsApp<input dir="ltr" value={settings.whatsapp} onChange={e => setS('whatsapp', e.target.value)} /></label>
        <label>Support email (optional)<input dir="ltr" value={settings.supportEmail} onChange={e => setS('supportEmail', e.target.value)} /></label>
        <label>Announcement bar (AR)<input dir="rtl" value={settings.announcementAr} onChange={e => setS('announcementAr', e.target.value)} /></label>
        <label>Announcement bar (EN)<input value={settings.announcementEn} onChange={e => setS('announcementEn', e.target.value)} /></label>
        <label>Download link validity (days)<input type="number" min={1} max={365} value={settings.deliveryDays} onChange={e => setS('deliveryDays', e.target.value)} /></label>
        <label>Max downloads per link<input type="number" min={1} max={50} value={settings.deliveryMaxDownloads} onChange={e => setS('deliveryMaxDownloads', e.target.value)} /></label>
        <button className="admin-btn" disabled={busy}>Save settings</button></form></article>
      <article className="admin-panel"><h2>Customer password reset</h2><form className="admin-form" onSubmit={makeReset}><label>Customer email<input dir="ltr" type="email" required value={resetEmail} onChange={e => setResetEmail(e.target.value)} /></label><button className="admin-btn" disabled={busy}>Create reset link</button></form>{resetUrl && <code style={{display:'block',overflowWrap:'anywhere',marginTop:10}}>{resetUrl}</code>}</article>
      <article className="admin-panel"><h2>Payment</h2>{payment ? <p>Mode: manual {payment.asset} on <strong>{payment.network}</strong>.<br/>Receiving address ends with <code>…{payment.addressTail}</code>.</p> : <p className="checkout-error">CRYPTO_WALLET_ADDRESS is not set — checkout is disabled.</p>}<p className="muted">The wallet address can only be changed in the server environment, so a stolen admin login cannot redirect customer payments.</p></article></section>}
  </main>;
}
