import { companyAction, nemotronAction, reviewLinkAction } from "@/app/portal-actions";
import { ActionForm, Submit } from "@/components/portal/form";
import { ago, Field, Heading, Tag, Title } from "@/components/portal/ui";
import { portalBase, requireUser } from "@/lib/server/auth";
import { backups } from "@/lib/server/backup";
import { lastDownload, readiness } from "@/lib/server/ready";
import { companyUpi, payOnline } from "@/lib/server/billing";
import { setting } from "@/lib/server/db";
import { mailOn, whatsappOn } from "@/lib/server/messages";
import { providerOn } from "@/lib/server/oauth";
import { reviewLink } from "@/lib/server/agents";
import { gstPercent } from "@/lib/server/store";
import { aiServices, nemotronKey } from "@/lib/server/think";
import { SITE_URL } from "@/lib/site";

const AI: Record<string, string> = {
  groq: "Free AI that writes quotes, plans and answers.", gemini: "Free AI for our own posts only. Google may read what it gets, so it never sees clients.", nemotron: "Free AI from NVIDIA. Turn it on or off below.", claude: "Paid AI. Takes over when the free ones are at their limit.",
};

export default async function Settings() {
  await requireUser("hq");
  const base = await portalBase("hq");
  const checks = readiness();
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
      <h2 className="mb-4 text-2xl font-medium tracking-tight">Ready for real clients</h2>
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {checks.map((c) => (
          <li key={c.name} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
            <div className="min-w-0"><p className="font-medium">{c.name}</p>{!c.ok && <p className="text-[15px] text-muted-foreground">{c.fix}{c.path && c.path !== "/settings" && <> <a className="text-link underline underline-offset-4" href={`${base}${c.path}`}>Open</a></>}</p>}</div>
            <Tag is={c.ok ? "active" : c.must ? "pending" : "off"} text={c.ok ? "Done" : c.must ? "Needed" : "Good to have"} />
          </li>
        ))}
      </ul>
      <Heading>Connections</Heading>
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {links.map(([name, on, does, keys]) => (
          <li key={name} className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
            <div className="min-w-0"><p className="text-lg font-medium">{name}</p><p className="text-[15px] text-muted-foreground">{does}</p>{!on && !(name === "Nemotron" && nemotronKey()) && <p className="mt-1 break-words text-sm text-muted-foreground">Set {keys} on the server. The README explains how.</p>}</div>
            <Tag is={on ? "active" : "off"} text={on ? "Connected" : "Not connected"} />
          </li>
        ))}
      </ul>
      {nemotronKey() && (
        <>
          <Heading>Nemotron AI</Heading>
          <ActionForm action={nemotronAction} className="panel flex flex-wrap items-center justify-between gap-5">
            <p className="max-w-2xl">{setting("nemotron", "") === "1" ? "On. Agents use it for quotes, plans and answers when Groq is not connected or is at its limit." : "Off. Agents do not use it for real clients."} <span className="text-muted-foreground">NVIDIA offers this free key for testing only, asks for no personal data, and may use what it gets to improve its AI. Phone numbers and emails are removed first, but business names and notes are sent.</span></p>
            {setting("nemotron", "") === "1" ? <Submit name="to" value="off" className="btn">Turn off</Submit> : <Submit name="to" value="on">Turn on</Submit>}
          </ActionForm>
        </>
      )}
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
      <p className="max-w-2xl text-muted-foreground">{saved.length ? `${saved.length} saved. The newest is ${saved.at(-1)}.` : "The first one is made when the agents next run."} They are on the same server, so they do not help if it breaks.</p>
      <div className="mt-5 flex flex-wrap items-center gap-4"><a className="btn btn-main" href="/api/backup" download>Download everything</a><p className="text-muted-foreground">{lastDownload() ? `Last downloaded ${ago(lastDownload())}.` : "Never downloaded."} It holds private details, so keep it somewhere locked.</p></div>
    </>
  );
}
