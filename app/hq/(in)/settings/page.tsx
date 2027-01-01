import { companyAction, reviewLinkAction } from "@/app/portal-actions";
import { ActionForm, Submit } from "@/components/portal/form";
import { Field, Heading, Tag, Title } from "@/components/portal/ui";
import { requireUser } from "@/lib/server/auth";
import { backups } from "@/lib/server/backup";
import { companyUpi, payOnline } from "@/lib/server/billing";
import { setting } from "@/lib/server/db";
import { mailOn, whatsappOn } from "@/lib/server/messages";
import { providerOn } from "@/lib/server/oauth";
import { reviewLink } from "@/lib/server/agents";
import { gstPercent } from "@/lib/server/store";
import { aiServices } from "@/lib/server/think";
import { SITE_URL } from "@/lib/site";

const AI: Record<string, string> = {
  groq: "Free AI that writes quotes, plans and answers.", gemini: "Free AI for our own posts only. Google may read what it gets, so it never sees clients.", claude: "Paid AI. Takes over when the free ones are at their limit.",
};

export default async function Settings() {
  await requireUser("hq");
  const saved = backups();
  const links: [string, boolean, string, string][] = [
    ...aiServices().map((s): [string, boolean, string, string] => [s.name, s.on, AI[s.key], s.key === "claude" ? "ANTHROPIC_API_KEY" : `${s.key.toUpperCase()}_API_KEY`]),
    ["Razorpay", payOnline(), "Clients pay online and the bill is marked paid by itself.", "RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET"],
    ["WhatsApp, official", whatsappOn(), "For later. Until then, link a phone on the WhatsApp page, which is free.", "WHATSAPP_TOKEN, WHATSAPP_PHONE_ID and WHATSAPP_TEMPLATE"],
    ["Email", mailOn(), "The same by email, plus the morning briefing and password links.", "SMTP_URL and MAIL_FROM"],
    ["Google sign-in", providerOn("google"), "Scouts and developers sign in with one tap.", "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET"],
    ["GitHub sign-in", providerOn("github"), "Developers can only join with it, and their projects are read from there.", "GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET"],
    ["Website address", Boolean(SITE_URL), "Links in messages open on your own address.", "NEXT_PUBLIC_ROOT_DOMAIN or NEXT_PUBLIC_SITE_URL"],
  ];
  return (
    <>
      <Title>Settings</Title>
      <h2 className="mb-4 text-2xl font-medium tracking-tight">Connections</h2>
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {links.map(([name, on, does, keys]) => (
          <li key={name} className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
            <div className="min-w-0"><p className="text-lg font-medium">{name}</p><p className="text-[15px] text-muted-foreground">{does}</p>{!on && <p className="mt-1 break-words text-sm text-muted-foreground">Set {keys} on the server. The README explains how.</p>}</div>
            <Tag is={on ? "active" : "off"} text={on ? "Connected" : "Not connected"} />
          </li>
        ))}
      </ul>
      <Heading>Getting paid</Heading>
      <ActionForm action={companyAction} className="panel grid items-end gap-5 sm:grid-cols-3">
        <Field label="Company UPI ID" hint="Used when Razorpay is off"><input name="upi" className="field" defaultValue={companyUpi()} placeholder="name@bank" maxLength={80} /></Field>
        <Field label="GST on bills, %" hint="Leave 0 if not registered"><input name="gst" className="field" inputMode="decimal" defaultValue={gstPercent()} /></Field>
        <Field label="GST number"><input name="gstin" className="field" defaultValue={setting("gstin", "")} maxLength={15} /></Field>
        <Submit>Save</Submit>
      </ActionForm>
      <Heading>Google reviews</Heading>
      <ActionForm action={reviewLinkAction} className="panel flex flex-wrap items-end gap-5">
        <div className="min-w-60 flex-1"><Field label="Our review link" hint="From your Google Business profile, under Ask for reviews. Review asker starts once this is set."><input name="link" className="field" defaultValue={reviewLink()} placeholder="https://g.page/r/…/review" maxLength={300} /></Field></div>
        <Submit>Save</Submit>
      </ActionForm>
      <Heading>Backups</Heading>
      <p className="max-w-2xl text-muted-foreground">{saved.length ? `${saved.length} saved. The newest is ${saved.at(-1)}.` : "The first one is made when the agents next run."} They are on the same server, so copy the backups folder somewhere else as well.</p>
    </>
  );
}
