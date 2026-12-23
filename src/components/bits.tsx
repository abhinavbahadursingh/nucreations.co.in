import { brand, copy, waLink } from "@/config/site";

/** Marked stand-in for a brand detail that has not been supplied. */
export const Ph = ({ children }: { children: string }) => <span className="ph">[{children}]</span>;

const Icon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3.5 20.5l1.3-4.4A8.6 8.6 0 1 1 8 19.2z" /><path d="M8.7 9.3c0 3.2 2.8 6 6 6" strokeWidth="2.6" />
  </svg>
);

/** WhatsApp button. Renders nothing until a number is set in the config. */
export function WhatsApp({ big, label = copy.cta, message }: { big?: boolean; label?: string; message?: string }) {
  const href = waLink(message);
  if (!href) return null;
  return <a className={`btn ${big ? "btn-xl" : ""}`} data-magnet href={href} target="_blank" rel="noopener noreferrer"><Icon />{label}</a>;
}

export const City = () => (brand.city ? <>{brand.city}</> : <Ph>your city</Ph>);

export function Still({ name }: { name: string }) {
  return (
    <picture className="still" aria-hidden="true">
      <source media="(max-width: 767px)" srcSet={`/static/${name}-p.webp`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/static/${name}-l.webp`} alt="" loading="lazy" decoding="async" />
    </picture>
  );
}
