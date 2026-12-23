import type { Metadata, Viewport } from "next";
import { Anek_Latin, Modak } from "next/font/google";
import { brand, copy } from "@/config/site";
import "./globals.css";

const modak = Modak({ weight: "400", subsets: ["latin"], variable: "--font-modak", display: "swap" });
const anek = Anek_Latin({ subsets: ["latin"], variable: "--font-anek", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(brand.url),
  title: copy.meta.title,
  description: copy.meta.description,
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: "/", siteName: brand.name, title: copy.meta.title, description: copy.meta.description, locale: "en_IN", images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Popped makhana floating over a lotus pond at dawn, with the name Nu Creations" }] },
  twitter: { card: "summary_large_image", title: copy.meta.title, description: copy.meta.description, images: ["/og.jpg"] },
  icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }, { url: "/favicon-48.png", sizes: "48x48", type: "image/png" }], apple: "/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor: "#9cc0ae", width: "device-width", initialScale: 1 };

const org = {
  "@context": "https://schema.org", "@type": "Organization", name: brand.name, url: brand.url, logo: `${brand.url}/logo-512.png`, description: copy.meta.description,
  ...(brand.email && { email: brand.email }),
  ...(brand.whatsapp && { contactPoint: { "@type": "ContactPoint", contactType: "customer service", telephone: `+${brand.whatsapp.replace(/\D/g, "")}` } }),
  ...(brand.instagram && { sameAs: [`https://www.instagram.com/${brand.instagram}/`] }),
  ...(brand.city && { address: { "@type": "PostalAddress", addressLocality: brand.city, addressCountry: "IN" } }),
};

/** Decides before first paint: 3D journey, or the still version (no WebGL2, software rendering, or reduced motion). */
const boot = `(function(){try{var c=document.createElement('canvas'),g=c.getContext('webgl2',{failIfMajorPerformanceCaveat:true});
if(g&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&location.search.indexOf('still')<0){document.documentElement.classList.add('is-3d');history.scrollRestoration='manual'}
if(g){var x=g.getExtension('WEBGL_lose_context');x&&x.loseContext()}}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${modak.variable} ${anek.variable}`} data-at-top="" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(org) }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
