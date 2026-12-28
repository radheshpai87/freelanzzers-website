import type { ServiceSlug } from "@/lib/catalog";

/**
 * 16 views of one 3D object side by side. Scrolling past turns it.
 * Each comes in three sizes, named after the height of one view: 160 for the menu, 360 for phones and 520.
 */
export function Turntable({ slug, className = "", eager = false, small = false }: { slug: ServiceSlug; className?: string; eager?: boolean; small?: boolean }) {
  const at = (size: number) => `/objects/${slug}-${size}.webp`;
  const size = small ? 160 : 520;
  return (
    <span className={`turn ${className}`}>
      <picture>
        {!small && <source media="(max-width: 767px)" srcSet={at(360)} />}
        <img src={at(size)} alt="" width={size * 16} height={size} loading={eager ? "eager" : "lazy"} decoding="async" />
      </picture>
    </span>
  );
}
