import type { MetadataRoute } from "next";
import { SERVICES } from "@/lib/catalog";
import { siteUrl } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/work", "/calculator", "/audit", ...SERVICES.map((s) => `/services/${s.slug}`), "/privacy"].map((path) => ({ url: siteUrl(path) }));
}
