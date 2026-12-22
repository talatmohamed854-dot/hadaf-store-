'use client';
import { useState } from 'react';

type Props = { images: string[]; productName: string };

export default function ProductDetailGallery({ images, productName }: Props) {
  const [active, setActive] = useState(0);
  const current = images[active] || images[0];
  return (
    <div className="detail-gallery">
      <div className="detail-gallery-main">
        <img src={current} alt={productName} fetchPriority="high" decoding="async" />
      </div>
      {images.length > 1 && (
        <div className="detail-gallery-thumbs" role="group" aria-label="Product image gallery">
          {images.map((src, index) => (
            <button key={src} type="button" className={active === index ? 'selected' : ''} aria-label={`View product image ${index + 1}`} aria-pressed={active === index} onClick={() => setActive(index)}>
              <img src={src} alt="" loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
