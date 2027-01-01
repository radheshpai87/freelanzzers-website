import { decideAction } from "@/app/portal-actions";
import { ActionForm, Submit } from "@/components/portal/form";
import { ago } from "@/components/portal/ui";
import { AGENTS, type Action } from "@/lib/server/agents";
import { engineName } from "@/lib/server/think";

const YES: Record<string, string> = { triage: "Agree", quote: "Use this quote", plan: "Use this plan", assign: "Assign", payout: "Approve payout", handover: "Hand over", support: "Send this answer", claim: "Yes, it arrived", post: "Use this post", update: "Send update", praise: "Ask them", lesson: "Use these lessons" };

/** Reminders the agents can send are different from jobs only a person can do, like a phone call. */
const hasStep = (payload: string) => { const p = JSON.parse(payload); return Boolean(p.userId || p.client || p.close); };

/** One thing that waits for a founder. `short` folds the details away. */
export function Decision({ action: a, short }: { action: Action; short?: boolean }) {
  const details = <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-foreground/85">{a.reason}</p>;
  return (
    <li className={short ? "flex flex-col rounded-2xl border border-border bg-card p-5" : "panel"}>
      <p className="text-sm text-muted-foreground">{AGENTS.find((x) => x.key === a.agent)?.name ?? a.agent} · {ago(a.created_at)}{short ? "" : ` · ${engineName(a.engine)}`}</p>
      <p className={`mt-1.5 font-medium tracking-tight ${short ? "text-lg leading-snug" : "text-xl"}`}>{a.title}</p>
      {short ? <details className="mt-2"><summary className="cursor-pointer text-[15px] text-link">Why</summary>{details}</details> : details}
      <ActionForm action={decideAction} hidden={{ id: a.id }} className={`flex flex-wrap gap-2.5 ${short ? "mt-auto pt-4" : "mt-5"}`}>
        <Submit name="answer" value="yes">{a.kind === "nudge" ? (hasStep(a.payload) ? "Go ahead" : "Done") : YES[a.kind] ?? (a.title.startsWith("Send back") ? "Send back" : a.title.split(" ")[0])}</Submit>
        {(a.kind !== "nudge" || hasStep(a.payload)) && <Submit name="answer" value="no" className="btn">{a.kind === "payout" ? "Decline" : a.kind === "claim" ? "Not there" : a.kind === "nudge" ? "Skip" : ["post", "update", "praise", "lesson"].includes(a.kind) ? "Leave it" : "I will handle it"}</Submit>}
      </ActionForm>
    </li>
  );
}
