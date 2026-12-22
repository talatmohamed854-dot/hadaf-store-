import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import ProductDetailActions from '@/components/product-detail-actions';
import ProductDetailGallery from '@/components/product-detail-gallery';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = await db.product.findFirst({
    where: { slug, active: true },
    select: { name: true, nameAr: true, description: true, descriptionAr: true },
  });
  if (!product) return { title: 'Product not found | HADAF' };
  return {
    title: `${product.name} | HADAF`,
    description: product.description,
    alternates: { canonical: `/products/${slug}` },
  };
}

export default async function ProductDetailPage({ params }: Props) {
  const { slug } = await params;
  const product = await db.product.findFirst({
    where: { slug, active: true },
    select: {
      id: true, slug: true, name: true, nameAr: true,
      description: true, descriptionAr: true, priceCents: true,
      currency: true, category: true, imageUrl: true, featured: true,
    },
  });
  if (!product) notFound();

  const price = (product.priceCents / 100).toFixed(2) + ' ' + product.currency;
  const gallery = product.slug === 'freelancer-business-manager'
    ? [
        '/images/products/freelancer-business-manager/freelancer-business-manager-feature.png',
        '/images/products/freelancer-business-manager/freelancer-business-manager-workflow.png',
        '/images/products/freelancer-business-manager/freelancer-business-manager-ar-promo.png',
        '/images/products/freelancer-business-manager/freelancer-business-manager-dashboard-promo.png',
        '/images/products/freelancer-business-manager/hadaf-brand-logo.png',
      ]
    : product.imageUrl ? [product.imageUrl] : [];

  return (
    <main className="product-detail-page">
      <header className="product-detail-nav wrap">
        <a className="brand" href="/"><span className="brand-mark">H</span><span>HADAF<small>FREELANCER TOOLS</small></span></a>
        <a className="text-link" href="/">← Back to shop</a>
      </header>
      <section className="product-detail-layout wrap">
        <div className="product-detail-media">
          {gallery.length ? <ProductDetailGallery images={gallery} productName={product.name} /> : <div className="product-detail-placeholder">HADAF</div>}
        </div>
        <div className="product-detail-copy">
          {product.featured && <span className="product-tag">FEATURED PRODUCT</span>}
          <p className="eyebrow">{product.category}</p>
          <h1>{product.name}</h1>
          <p className="product-detail-arabic" lang="ar" dir="rtl">{product.nameAr}</p>
          <p className="product-detail-description">{product.description}</p>
          <p className="product-detail-description" lang="ar" dir="rtl">{product.descriptionAr}</p>
          <div className="product-detail-price">{price}</div>
          <ProductDetailActions productId={product.id} arabic={false} />
          <p className="product-detail-note">Digital product · Online delivery after payment confirmation.</p>
          <a className="text-link" href="/orders">Track an order →</a>
        </div>
      </section>
    </main>
  );
}
