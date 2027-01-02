import Link from "next/link";
import { askHqAction, autopilotAction, runNowAction } from "@/app/portal-actions";
import { CompanyMap } from "@/components/portal/company-map";
import { Decision } from "@/components/portal/decision";
import { ActionForm, CopyBox, Submit } from "@/components/portal/form";
import { KeepFresh } from "@/components/portal/keep-fresh";
import { ago, Empty, Figure, Figures, Heading, Tag, Title } from "@/components/portal/ui";
import { inr } from "@/lib/catalog";
import { agentViews, autopilot, DEPARTMENTS, lessons, pendingActions, readyPosts, type Department } from "@/lib/server/agents";
import { portalBase, requireUser } from "@/lib/server/auth";
import { payOnline } from "@/lib/server/billing";
import { topThree } from "@/lib/server/briefing";
import { readiness } from "@/lib/server/ready";
import { all, count } from "@/lib/server/db";
import { mailOn, whatsappOn } from "@/lib/server/messages";
import { aiServices, hasAi, nemotronKey } from "@/lib/server/think";
import { linkOnline } from "@/lib/server/wa-state";

const MODES = [["auto", "Autopilot"], ["ask", "Ask me first"], ["paused", "Pause all"]] as const;
const NOW = {
  auto: "Autopilot is on. Agents do their work alone and only bring you money, people and anything they are not sure of.",
  ask: "Agents prepare everything and wait for your yes.",
  mixed: "Some agents work alone and some ask you first. Open one to change it.",
  paused: "Everything is paused. Nothing is written, sent or billed until you start again. Backups go on.",
};

export default async function Dashboard() {
  await requireUser("hq");
  const base = await portalBase("hq");
  const state = autopilot();
  const waiting = pendingActions();
  const order = topThree();
  const first = [...waiting].sort((a, b) => (order.indexOf(a.title) + 1 || 9) - (order.indexOf(b.title) + 1 || 9)).slice(0, 3);
  const agents = agentViews();
  const missing = readiness().filter((c) => c.must && !c.ok);
  const posts = readyPosts();
  const learned = lessons();
  const events = all<{ id: number; at: number; who: string; what: string }>("SELECT * FROM log ORDER BY id DESC LIMIT 9");
  const month = Date.now() - 30 * 86_400_000;
  const due = count("SELECT SUM(amount + gst) AS n FROM invoices WHERE status = 'due'");
  const facts: Record<Department, string> = {
    sales: `${count("SELECT COUNT(*) AS n FROM leads WHERE status IN ('new','verified','quoted')")} open leads`,
    marketing: `${posts.length} posts ready`,
    customer: `${count("SELECT COUNT(*) AS n FROM tickets WHERE status = 'open'")} open questions`,
    operations: `${count("SELECT COUNT(*) AS n FROM projects WHERE status = 'building'")} being built`,
    office: `${inr(due)} to collect`,
    insight: `${learned.length} lessons in use`,
  };
  const links: [string, boolean, string][] = [
    ...aiServices().map((s): [string, boolean, string] => [`${s.name} AI`, s.on, s.on ? (s.resting ? "At its limit, others take over" : `${s.today} requests in 24 h`) : "Not connected"]),
    ["WhatsApp", whatsappOn() || linkOnline(), whatsappOn() || linkOnline() ? "Sends by itself" : "Link a phone under WhatsApp"],
    ["Email", mailOn(), mailOn() ? "Sends by itself" : "You send from the Inbox"],
    ["Razorpay", payOnline(), payOnline() ? "Payments are noticed" : "UPI, you confirm each one"],
  ];

  return (
    <>
      <KeepFresh />
      <Title sub={NOW[state]} side={<ActionForm action={runNowAction}><Submit className="btn">Run now</Submit></ActionForm>}>Your company today</Title>
      <ActionForm action={autopilotAction} className="mb-10 flex flex-wrap gap-2">
        {MODES.map(([m, label]) => <Submit key={m} name="to" value={m} confirm={m === "auto" && state !== "auto" ? "Agents will send quotes, updates, bills and answers to clients without asking you. Payouts, new people and finished work still need your yes. Turn autopilot on?" : undefined} className={`btn !px-5 !py-2.5 !text-[15px] ${state === m ? "!border-link !bg-link !text-background" : ""}`}>{label}</Submit>)}
        {state === "paused" && <Submit name="to" value="resume" className="btn btn-main !px-5 !py-2.5 !text-[15px]">Start again</Submit>}
      </ActionForm>

      {waiting.length > 0 && (
        <section className="mb-10">
          <div className="mb-4 flex items-baseline justify-between gap-4"><h2 className="text-2xl font-medium tracking-tight">{waiting.length === 1 ? "One thing needs you" : `${waiting.length} things need you`}</h2>{waiting.length > 3 && <Link href={`${base}/decisions`} className="text-link underline-offset-4 hover:underline">See all</Link>}</div>
          <ul className="grid gap-4 lg:grid-cols-3">{first.map((a) => <Decision key={a.id} action={a} short />)}</ul>
        </section>
      )}

      {missing.length > 0 && <p className="mb-6 rounded-2xl border border-border bg-card px-6 py-5"><strong className="font-semibold">Before real clients: {missing.length} left.</strong> {missing[0].fix} <Link className="text-link underline underline-offset-4" href={`${base}/settings`}>See the list</Link></p>}
      {!hasAi() && <p className="mb-6 rounded-2xl bg-[#ffa24c] px-6 py-5 text-[#0d2942]"><strong className="font-semibold">No AI is connected.</strong> Agents work by fixed rules for now. {nemotronKey() ? <>Turn on Nemotron under <Link className="underline underline-offset-4" href={`${base}/settings`}>Settings</Link>, or add GROQ_API_KEY on the server.</> : "Add GROQ_API_KEY on the server; it is free."}</p>}
      <CompanyMap departments={DEPARTMENTS.map((d) => ({ ...d, fact: facts[d.key] }))} agents={agents} paused={state === "paused"} hub={{ done: agents.reduce((n, a) => n + a.finished, 0), waiting: waiting.length }} />

      <Heading>Money</Heading>
      <Figures>
        <Figure label="Received, 30 days" value={inr(count("SELECT SUM(amount + gst) AS n FROM invoices WHERE status = 'paid' AND paid_at > ?", month))} />
        <Figure label="Clients still owe" value={inr(due)} />
        <Figure label="Monthly bills, live clients" value={inr(count("SELECT SUM(monthly) AS n FROM projects WHERE status = 'live'"))} />
        <Figure label="Owed to people" value={inr(count("SELECT SUM(l.amount) AS n FROM ledger l LEFT JOIN payouts p ON p.id = l.payout_id WHERE p.id IS NULL OR p.status IN ('proposed','approved')"))} note="Before TDS" />
      </Figures>

      {hasAi() && (
        <>
          <Heading>Ask about the business</Heading>
          <ActionForm action={askHqAction} className="flex flex-wrap gap-2.5"><input name="question" className="field min-w-60 flex-1" maxLength={500} required aria-label="Your question" placeholder="Which leads should we call today?" /><Submit>Ask</Submit></ActionForm>
        </>
      )}

      <div className="grid gap-x-8 lg:grid-cols-[1.5fr_1fr]">
        <section className="min-w-0">
          <Heading>Just happened</Heading>
          {events.length === 0 ? <Empty>Work shows up here as it happens.</Empty> : <ul className="divide-y divide-border rounded-2xl border border-border bg-card">{events.map((e) => <li key={e.id} className="flex justify-between gap-5 px-5 py-3 text-[15px]"><span className="min-w-0 break-words"><strong className="font-medium">{e.who}</strong> {e.what}</span><span className="shrink-0 text-sm text-muted-foreground">{ago(e.at)}</span></li>)}</ul>}
        </section>
        <section className="min-w-0">
          <Heading>Connected</Heading>
          <ul className="divide-y divide-border rounded-2xl border border-border bg-card">{links.map(([name, on, note]) => <li key={name} className="flex items-center justify-between gap-4 px-5 py-3"><span className="min-w-0"><span className="block text-[15px] font-medium">{name}</span><span className="block text-sm text-muted-foreground">{note}</span></span><Tag is={on ? "active" : "off"} text={on ? "On" : "Off"} /></li>)}</ul>
        </section>
      </div>

      {posts.length > 0 && <><Heading>Posts ready to copy</Heading><div className="grid gap-4 lg:grid-cols-3">{posts.map((p) => <div key={p.id}><p className="font-medium">{p.title}</p><CopyBox text={JSON.parse(p.payload).post} /></div>)}</div></>}
      {learned.length > 0 && <><Heading>What we learned from past deals</Heading><ul className="list-disc space-y-1.5 pl-5">{learned.map((l) => <li key={l}>{l}</li>)}</ul></>}
    </>
  );
}
