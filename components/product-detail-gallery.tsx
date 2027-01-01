'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { readLang, type Lang } from '@/lib/i18n';

type Props = {
  images: string[];
  productName: string;
  imageAlt: { ar: string; en: string }[];
};

export default function ProductDetailGallery({ images, productName, imageAlt }: Props) {
  const [active, setActive] = useState(0);
  const [lang, setLang] = useState<Lang>('en');
  const thumbRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = images[active] || images[0];
  const labels = imageAlt[active] || imageAlt[0];
  const isArabic = lang === 'ar';

  useEffect(() => {
    setLang(readLang());
    const syncLanguage = () => setLang(readLang());
    window.addEventListener('hadaf-language-change', syncLanguage);
    window.addEventListener('storage', syncLanguage);
    return () => {
      window.removeEventListener('hadaf-language-change', syncLanguage);
      window.removeEventListener('storage', syncLanguage);
    };
  }, []);

  function handleGalleryKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (images.length < 2) return;
    let next = active;
    if (event.key === 'ArrowRight') next = (active + 1) % images.length;
    else if (event.key === 'ArrowLeft') next = (active - 1 + images.length) % images.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = images.length - 1;
    else return;
    event.preventDefault();
    setActive(next);
    thumbRefs.current[next]?.focus();
  }

  return (
    <div className="detail-gallery" onKeyDown={handleGalleryKeyDown}>
      <div className="detail-gallery-main">
        <img
          src={current}
          alt={labels ? (isArabic ? labels.ar : labels.en) : productName}
          fetchPriority="high"
          decoding="async"
        />
      </div>
      {images.length > 1 && (
        <>
          <div className="detail-gallery-thumbs" role="group" aria-label={isArabic ? 'معرض صور المنتج' : 'Product image gallery'}>
            {images.map((src, index) => {
              const alt = imageAlt[index] || imageAlt[0];
              const label = alt ? (isArabic ? alt.ar : alt.en) : `${productName} image ${index + 1}`;
              return (
                <button
                  key={src}
                  ref={(node) => { thumbRefs.current[index] = node; }}
                  type="button"
                  className={active === index ? 'selected' : ''}
                  aria-label={isArabic ? `عرض الصورة ${index + 1}: ${label}` : `View image ${index + 1}: ${label}`}
                  aria-pressed={active === index}
                  onClick={() => setActive(index)}
                >
                  <img src={src} alt="" loading="lazy" decoding="async" />
                </button>
              );
            })}
          </div>
          <p className="detail-gallery-status" aria-live="polite" aria-atomic="true" dir={isArabic ? 'rtl' : 'ltr'}>
            {isArabic ? `الصورة ${active + 1} من ${images.length}` : `Image ${active + 1} of ${images.length}`}
          </p>
        </>
      )}
    </div>
  );
}
