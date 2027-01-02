import { CONTACT, SITE_URL } from "@/lib/site";
import { DAY } from "@/lib/rules";
import { reviewLink } from "./agents";
import { companyUpi, payOnline } from "./billing";
import { count, setting } from "./db";
import { mailOn, whatsappOn } from "./messages";
import { providerOn } from "./oauth";
import { hasAi } from "./think";
import { linkOnline, linkWanted } from "./wa-state";

export interface Check { name: string; ok: boolean; must: boolean; fix: string; path?: string }
export const lastDownload = () => Number(setting("backup-downloaded", "0"));

/** What has to be true before real clients and real money. Each line is looked up, never ticked by hand. */
export function readiness(now = Date.now()): Check[] {
  const wa = whatsappOn() || linkOnline();
  return [
    { name: "No demo people or leads in here", ok: !count("SELECT (SELECT COUNT(*) FROM users WHERE email LIKE '%@demo.test') + (SELECT COUNT(*) FROM leads WHERE contact LIKE '%@demo.test') AS n"), must: true, fix: "This is the demo company. Use real data on the live site only." },
    { name: "Links in messages open on our address", ok: Boolean(SITE_URL), must: true, fix: "Set NEXT_PUBLIC_SITE_URL on the server and rebuild." },
    { name: "Clients can pay us", ok: Boolean(companyUpi()) || payOnline(), must: true, fix: "Enter the company UPI ID.", path: "/settings" },
    { name: "Messages leave by themselves", ok: wa || mailOn(), must: true, fix: linkWanted() && !wa ? "WhatsApp has stopped. Open its page and reconnect." : "Link a phone. Until then you send each message from the Inbox.", path: "/whatsapp" },
    { name: "A backup is kept somewhere else", ok: lastDownload() > now - 7 * DAY, must: true, fix: "Download one every week and keep it off the server.", path: "/settings" },
    { name: "AI is connected", ok: hasAi(), must: false, fix: "Add GROQ_API_KEY on the server. Agents use fixed rules until then." },
    { name: "Password links and the morning briefing arrive", ok: mailOn(), must: false, fix: "Set SMTP_URL and MAIL_FROM on the server." },
    { name: "Developers can join", ok: providerOn("github"), must: false, fix: "Set the GitHub sign-in keys on the server." },
    { name: "Visitors can see how to reach us", ok: Boolean(CONTACT.phone || CONTACT.email), must: false, fix: "Set NEXT_PUBLIC_PHONE or NEXT_PUBLIC_EMAIL and rebuild." },
    { name: "Happy clients are asked for a review", ok: Boolean(reviewLink()), must: false, fix: "Enter the Google review link.", path: "/settings" },
  ];
}
