'use client';
import { useEffect, useState } from 'react';
import { readLang, saveLang, type Lang } from '@/lib/i18n';

type Props = {
  productId: string;
  name: string;
  nameAr: string;
  description: string;
  descriptionAr: string;
  category: string;
  price: string;
  isFree: boolean;
  isBusinessManager: boolean;
};

type CartLine = { productId: string; quantity: number };

export default function ProductDetailCopy({ productId, name, nameAr, description, descriptionAr, category, price, isFree, isBusinessManager }: Props) {
  const [lang, setLang] = useState<Lang>('en');
  const [added, setAdded] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  useEffect(() => {
    setLang(readLang());
    try {
      const saved = JSON.parse(localStorage.getItem('hadaf-cart') || '[]');
      if (Array.isArray(saved)) setCartCount(saved.reduce((sum, line) => sum + (line && typeof line.productId === 'string' && Number.isInteger(line.quantity) && line.quantity > 0 ? line.quantity : 0), 0));
    } catch { setCartCount(0); }
  }, []);

  function toggleLanguage() {
    const next: Lang = lang === 'ar' ? 'en' : 'ar';
    setLang(next);
    saveLang(next);
  }

  function addToCart() {
    let cart: CartLine[] = [];
    try {
      const saved = JSON.parse(localStorage.getItem('hadaf-cart') || '[]');
      if (Array.isArray(saved)) cart = saved.filter((line): line is CartLine =>
        Boolean(line && typeof line.productId === 'string' && Number.isInteger(line.quantity) && line.quantity > 0)
      );
    } catch { cart = []; }
    const existing = cart.find((line) => line.productId === productId);
    if (existing) existing.quantity = Math.min(10, existing.quantity + 1);
    else cart.push({ productId, quantity: 1 });
    try { localStorage.setItem('hadaf-cart', JSON.stringify(cart)); } catch { /* storage may be unavailable */ }
    setCartCount(cart.reduce((sum, line) => sum + line.quantity, 0));
    setAdded(true);
  }

  const ar = lang === 'ar';
  return (
    <div className="product-detail-copy" dir={ar ? 'rtl' : 'ltr'}>
      <div className="product-detail-toolbar">
        <p className="eyebrow">{category}</p>
        <button className="lang" type="button" onClick={toggleLanguage}>{ar ? 'English' : 'عربي'}</button>
      </div>
      <h1>{ar ? nameAr : name}</h1>
      <p className="product-detail-description">{ar ? descriptionAr : description}</p>
      <div className="product-detail-price" dir="ltr">{price}</div>
      <div className="product-detail-actions">
        <button className="button primary" type="button" onClick={addToCart}>
          {isFree ? (ar ? 'احصل على النسخة المجانية' : 'Get free version') : isBusinessManager ? (added ? (ar ? 'أُضيف ترخيص التطبيق إلى السلة ✓' : 'App license added ✓') : (ar ? 'شراء التطبيق' : 'Buy the web app')) : added ? (ar ? 'أُضيف إلى السلة ✓' : 'Added to cart ✓') : (ar ? 'أضف إلى السلة' : 'Add to cart')}
        </button>
        {cartCount > 0 && <a className="text-link" href="/checkout">{ar ? `إتمام الشراء · السلة (${cartCount})` : `Go to checkout · Cart (${cartCount})`} →</a>}
      </div>
      <p className="product-detail-note">{isFree ? (ar ? 'تجربة مجانية بملف Excel · يظهر رابط التنزيل مباشرة بعد إنشاء الطلب.' : 'Free Excel trial · Your download link appears immediately after the order is created.') : isBusinessManager ? (ar ? 'تطبيق ويب مدفوع بسعر لمرة واحدة · يُربط الترخيص بحساب HADAF بعد تأكيد الدفع.' : 'One-time web-app license · Access is linked to your HADAF account after payment confirmation.') : (ar ? 'منتج رقمي · يتم التسليم عبر الإنترنت بعد تأكيد الدفع.' : 'Digital product · Online delivery after payment confirmation.')}</p>
      <a className="text-link" href="/orders">{ar ? 'تتبع الطلب' : 'Track an order'} →</a>
    </div>
  );
}
