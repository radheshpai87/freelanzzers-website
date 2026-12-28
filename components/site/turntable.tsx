import type { ServiceSlug } from "@/lib/catalog";

/** 16 views of one 3D object side by side. Scrolling past turns it. */
export function Turntable({ slug, className = "", eager = false }: { slug: ServiceSlug; className?: string; eager?: boolean }) {
  return <span className={`turn ${className}`}><img src={`/objects/${slug}.webp`} alt="" width={8320} height={520} loading={eager ? "eager" : "lazy"} decoding="async" /></span>;
}
