'use client';
import { useState } from 'react';

type Props = { productId: string; arabic: boolean };
type CartLine = { productId: string; quantity: number };

export default function ProductDetailActions({ productId, arabic }: Props) {
  const [added, setAdded] = useState(false);
  function addToCart() {
    let cart: CartLine[] = [];
    try {
      const saved = JSON.parse(localStorage.getItem('hadaf-cart') || '[]');
      if (Array.isArray(saved)) cart = saved.filter((line): line is CartLine =>
        Boolean(line && typeof line.productId === 'string' && Number.isInteger(line.quantity) && line.quantity > 0)
      );
    } catch {
      cart = [];
    }
    const existing = cart.find((line) => line.productId === productId);
    if (existing) existing.quantity = Math.min(10, existing.quantity + 1);
    else cart.push({ productId, quantity: 1 });
    localStorage.setItem('hadaf-cart', JSON.stringify(cart));
    setAdded(true);
  }
  return (
    <div className="product-detail-actions">
      <button className="button primary" type="button" onClick={addToCart}>
        {added ? (arabic ? 'أُضيف إلى السلة ✓' : 'Added to cart ✓') : (arabic ? 'أضف إلى السلة' : 'Add to cart')}
      </button>
      <a className="text-link" href="/checkout">{arabic ? 'الانتقال إلى الدفع' : 'Go to checkout'} →</a>
    </div>
  );
}
