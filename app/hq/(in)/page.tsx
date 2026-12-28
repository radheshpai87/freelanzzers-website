import { askHqAction, decideAction } from "@/app/portal-actions";
import { ActionForm, Submit } from "@/components/portal/form";
import { ago, Empty, Figure, Figures, Heading, Title } from "@/components/portal/ui";
import { inr } from "@/lib/catalog";
import { AGENTS, pendingActions, recentActions } from "@/lib/server/agents";
import { requireUser } from "@/lib/server/auth";
import { briefing } from "@/lib/server/briefing";
import { count } from "@/lib/server/db";
import { hasClaude } from "@/lib/server/think";

const YES: Record<string, string> = { triage: "Agree", quote: "Use this quote", plan: "Use this plan", assign: "Assign", payout: "Approve payout", handover: "Hand over", support: "Send this answer", claim: "Yes, it arrived" };

/** Reminders the agents can send are different from jobs only a person can do, like a phone call. */
const hasStep = (payload: string) => { const p = JSON.parse(payload); return Boolean(p.userId || p.client || p.close); };

export default async function HqHome() {
  await requireUser("hq");
  const waiting = pendingActions();
  const name = (key: string) => AGENTS.find((a) => a.key === key)?.name ?? key;
  const finished = recentActions(8);
  return (
    <>
      <Title sub={waiting.length ? "Your agents prepared these. Nothing below happens until you say so." : "Your agents are on it. They will ask here when they need you."}>
        {waiting.length === 0 ? "Nothing needs you" : `${waiting.length} ${waiting.length === 1 ? "decision" : "decisions"} for you`}
      </Title>
      {waiting.length > 0 && (
        <ul className="mb-12 space-y-4">
          {waiting.map((a) => (
            <li key={a.id} className="panel">
              <p className="text-sm text-muted-foreground">{name(a.agent)} · {ago(a.created_at)} · {a.engine === "claude" ? "Written with Claude" : "By fixed rules"}</p>
              <p className="mt-1.5 text-xl font-medium tracking-tight">{a.title}</p>
              <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-foreground/85">{a.reason}</p>
              <ActionForm action={decideAction} hidden={{ id: a.id }} className="mt-5 flex flex-wrap gap-2.5">
                <Submit name="answer" value="yes">{a.kind === "nudge" ? (hasStep(a.payload) ? "Go ahead" : "Done") : YES[a.kind] ?? (a.title.startsWith("Send back") ? "Send back" : a.title.split(" ")[0])}</Submit>
                {(a.kind !== "nudge" || hasStep(a.payload)) && <Submit name="answer" value="no" className="btn">{a.kind === "payout" ? "Decline" : a.kind === "claim" ? "Not there" : a.kind === "nudge" ? "Skip" : "I will handle it"}</Submit>}
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
      <p className="mb-8 whitespace-pre-line text-[17px] leading-relaxed">{briefing()}</p>
      <Figures>
        <Figure label="Open leads" value={count("SELECT COUNT(*) AS n FROM leads WHERE status IN ('new','verified','quoted')")} />
        <Figure label="Being built" value={count("SELECT COUNT(*) AS n FROM projects WHERE status = 'building'")} />
        <Figure label="Received, 30 days" value={inr(count("SELECT SUM(amount + gst) AS n FROM invoices WHERE status = 'paid' AND paid_at > ?", Date.now() - 30 * 86_400_000))} />
        <Figure label="Clients still owe" value={inr(count("SELECT SUM(amount + gst) AS n FROM invoices WHERE status = 'due'"))} />
        <Figure label="Monthly bills, live clients" value={inr(count("SELECT SUM(monthly) AS n FROM projects WHERE status = 'live'"))} />
        <Figure label="Owed to people" value={inr(count("SELECT SUM(l.amount) AS n FROM ledger l LEFT JOIN payouts p ON p.id = l.payout_id WHERE p.id IS NULL OR p.status IN ('proposed','approved')"))} note="Before TDS" />
      </Figures>
      {hasClaude() && (
        <>
          <Heading>Ask about the business</Heading>
          <ActionForm action={askHqAction} className="flex flex-wrap gap-2.5"><input name="question" className="field min-w-60 flex-1" maxLength={500} required aria-label="Your question" placeholder="Which leads should we call today?" /><Submit>Ask</Submit></ActionForm>
        </>
      )}
      <Heading>What the agents finished</Heading>
      {finished.length === 0 ? <Empty>Finished work shows up here.</Empty> : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {finished.map((a) => <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-6 py-4"><span className="min-w-0">{a.title}</span><span className="text-sm text-muted-foreground">{a.status === "dismissed" ? "Dismissed" : a.status === "failed" ? "Failed" : "Done"}, {a.decided_by} · {ago(a.decided_at ?? a.created_at)}</span></li>)}
        </ul>
      )}
    </>
  );
}
