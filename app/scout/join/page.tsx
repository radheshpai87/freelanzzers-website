import { seo, siteUrl } from "@/lib/seo";
import { portalUrl, ROOT_DOMAIN } from "@/lib/site";
import { JoinPage } from "@/components/portal/auth-pages";
/** The one page of this portal that anyone may find in a search. */
export const metadata = { ...seo({ title: "Earn by introducing shops in Mangaluru & Kannur | FreeLanZZers", path: "/scout/join", image: "scout", url: ROOT_DOMAIN ? portalUrl("scout", "/join") : siteUrl("/scout/join"), description: "Know a shop, restaurant or clinic owner? Introduce them to FreeLanZZers and earn 8 to 12% when they sign up. Free to join." }), robots: { index: true, follow: true } };
export default function Page() { return <JoinPage role="scout" />; }
