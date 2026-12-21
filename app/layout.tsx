import type { Metadata } from 'next';
import './globals.css';
import FluidNav from '@/components/FluidNav';

const siteUrl = process.env.NEXT_PUBLIC_STORE_URL || 'http://localhost:3000';
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'HADAF — أدوات رقمية للعمل الحر | Digital tools for freelancers', template: '%s — HADAF' },
  description: 'قوالب وأدوات رقمية جاهزة لإدارة العملاء والمشاريع والفواتير للمستقلين. Ready-to-use digital tools to run your freelance business.',
  openGraph: { type: 'website', siteName: 'HADAF', title: 'HADAF — Digital tools for freelancers', description: 'Ready-to-use digital tools to run your freelance business.', images: ['/images/products/freelancer-business-manager/freelancer-business-manager-feature.png'] },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const plausible = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN; // optional privacy-friendly analytics
  return <html lang="ar"><head>{plausible && <script defer data-domain={plausible} src="https://plausible.io/js/script.js" />}</head><body>{children}<FluidNav /></body></html>;
}
