'use client';
import { useEffect, useState } from 'react';

type Props = { productId: string; arabic?: boolean };
type CartLine = { productId: string; quantity: number };

export default function ProductDetailActions({ productId, arabic = false }: Props) {
  const [isArabic, setIsArabic] = useState(arabic);
  const [added, setAdded] = useState(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem('hadaf-lang');
      setIsArabic(saved ? saved === 'ar' : navigator.language.toLowerCase().startsWith('ar'));
    } catch { /* keep server-provided language */ }
  }, []);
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
    setAdded(true);
  }
  return (
    <div className="product-detail-actions">
      <button className="button primary" type="button" onClick={addToCart}>
        {added ? (isArabic ? 'أُضيف إلى السلة ✓' : 'Added to cart ✓') : (isArabic ? 'أضف إلى السلة' : 'Add to cart')}
      </button>
      <a className="text-link" href="/checkout">{isArabic ? 'الانتقال إلى الدفع' : 'Go to checkout'} →</a>
    </div>
  );
}
