import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo";

/** Private pages say "noindex" themselves. They are not blocked here, or search engines could never read that. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${SITE}/sitemap.xml` };
}
