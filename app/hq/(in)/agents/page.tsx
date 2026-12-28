import { modeAction, runNowAction } from "@/app/portal-actions";
import { ActionForm, Submit } from "@/components/portal/form";
import { ago, Heading, time, Title } from "@/components/portal/ui";
import { AGENTS, lastRun, modeOf, modesOf } from "@/lib/server/agents";
import { requireUser } from "@/lib/server/auth";
import { all } from "@/lib/server/db";
import { hasClaude } from "@/lib/server/think";

const MODES = [["auto", "Does it alone"], ["ask", "Asks me first"], ["off", "Off"]] as const;

export default async function Agents() {
  await requireUser("hq");
  const events = all<{ id: number; at: number; who: string; what: string }>("SELECT * FROM log ORDER BY id DESC LIMIT 60");
  return (
    <>
      <Title sub={`${AGENTS.length} helpers that run whenever something happens, and every few minutes in between.`} side={<ActionForm action={runNowAction}><Submit className="cta">Run them now</Submit></ActionForm>}>Agents</Title>
      {!hasClaude() && <p className="mb-6 rounded-2xl bg-[#ffa24c] px-6 py-5 text-[#0d2942]"><strong className="font-semibold">Claude is not connected.</strong> The agents work by fixed rules and templates for now. Add ANTHROPIC_API_KEY on the server for written judgement and better quotes.</p>}
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {AGENTS.map((a) => {
          const mode = modeOf(a);
          return (
            <li key={a.key} className="grid gap-4 px-6 py-5 md:grid-cols-[1fr_auto] md:items-center">
              <div>
                <p className="text-xl font-medium tracking-tight">{a.name}</p>
                <p className="mt-0.5 text-muted-foreground">{a.job}{a.locked ? ` ${a.locked}` : ""}</p>
                <p className="mt-1 text-sm text-muted-foreground">{lastRun(a.key) ? `Last looked ${ago(lastRun(a.key))}` : "Has not run yet"}</p>
              </div>
              <ActionForm action={modeAction} hidden={{ key: a.key }} className="flex flex-wrap gap-1.5">
                {MODES.filter(([m]) => modesOf(a).includes(m)).map(([m, label]) => <Submit key={m} name="mode" value={m} className={`btn ${mode === m ? "!border-link !bg-link !text-background" : ""}`}>{label}</Submit>)}
              </ActionForm>
            </li>
          );
        })}
      </ul>
      <Heading>Everything that happened</Heading>
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {events.map((e) => <li key={e.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 px-6 py-3 text-[15px]"><span className="min-w-0 break-words"><strong className="font-medium">{e.who}</strong> {e.what}</span><span className="text-sm text-muted-foreground">{time(e.at)}</span></li>)}
      </ul>
    </>
  );
}
