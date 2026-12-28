import type { Metadata } from "next";
import { ROOT_DOMAIN } from "@/lib/site";

/** Where search engines and shared links should point, even in a build made without the domain set. */
export const SITE = `https://${ROOT_DOMAIN || "freelanzzers.in"}`;
export const siteUrl = (path: string) => `${SITE}${path === "/" ? "" : path}`;

/** Everything one page tells Google, WhatsApp and the rest. Pictures are in public/og, 1200 by 630. */
export function seo({ title, description, path, image = "home", url = siteUrl(path) }: { title: string; description: string; path: string; image?: string; url?: string }): Metadata {
  const picture = { url: `${SITE}/og/${image}.jpg`, width: 1200, height: 630, alt: title };
  return {
    title: { absolute: title }, description, alternates: { canonical: url },
    openGraph: { type: "website", siteName: "FreeLanZZers", locale: "en_IN", title, description, url, images: [picture] },
    twitter: { card: "summary_large_image", title, description, images: [picture] },
  };
}
