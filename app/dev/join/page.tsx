import { seo, siteUrl } from "@/lib/seo";
import { portalUrl, ROOT_DOMAIN } from "@/lib/site";
import { JoinPage } from "@/components/portal/auth-pages";
/** The one page of this portal that anyone may find in a search. */
export const metadata = { ...seo({ title: "Paid projects for student developers | FreeLanZZers", path: "/dev/join", image: "dev", url: ROOT_DOMAIN ? portalUrl("dev", "/join") : siteUrl("/dev/join"), description: "Join with GitHub, show your best work and build real solutions for local businesses. You see the pay before you take the work." }), robots: { index: true, follow: true } };
export default function Page() { return <JoinPage role="dev" />; }
