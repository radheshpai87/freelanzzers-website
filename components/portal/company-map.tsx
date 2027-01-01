"use client";

import { useRef, useState } from "react";
import { modeAction } from "@/app/portal-actions";
import { ActionForm, Submit } from "@/components/portal/form";
import type { AgentView } from "@/lib/server/agents";

const MODES = [["auto", "Does it alone"], ["ask", "Asks me first"], ["off", "Off"]] as const;
const WORD = { auto: "Alone", ask: "Asks", off: "Off" };
const STATUS: Record<string, string> = { done: "Done", pending: "Waiting for you", dismissed: "Not used", failed: "Failed" };

function ago(at: number) {
  const m = Math.floor((Date.now() - at) / 60_000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} days ago`;
}

function Dot({ agent, paused }: { agent: AgentView; paused: boolean }) {
  const colour = agent.failed ? "bg-destructive" : agent.waiting ? "bg-[#f58a24]" : paused || agent.now === "off" ? "bg-muted-foreground/40" : "bg-[#2fa37c]";
  return <span aria-hidden className={`size-2 shrink-0 rounded-full ${colour}`} />;
}

/** The newest piece of work in a department. */
function Latest({ agents }: { agents: AgentView[] }) {
  const last = agents.flatMap((a) => a.recent).sort((a, b) => b.at - a.at)[0];
  if (!last) return null;
  return <p suppressHydrationWarning className="mt-auto hidden border-t border-border px-2 pt-3 text-sm leading-snug text-muted-foreground lg:block"><span className="line-clamp-2 text-foreground/85">{last.title}</span>{STATUS[last.status] ?? last.status}, {ago(last.at)}</p>;
}

export function CompanyMap({ departments, agents, paused, hub }: { departments: { key: string; name: string; fact: string }[]; agents: AgentView[]; paused: boolean; hub: { done: number; waiting: number } }) {
  const [open, setOpen] = useState("");
  const box = useRef<HTMLDialogElement>(null);
  const agent = agents.find((a) => a.key === open);
  const show = (key: string) => { setOpen(key); box.current?.showModal(); };
  const half = Math.ceil(departments.length / 2);

  const side = (list: typeof departments) => (
    <div className="grid gap-4 lg:grid-rows-3">
      {list.map((d) => (
        <section key={d.key} aria-label={d.name} className="flex flex-col rounded-2xl border border-border bg-card p-4">
          <div className="flex items-baseline justify-between gap-3 px-2">
            <h3 className="text-lg font-medium tracking-tight">{d.name}</h3>
            <p className="text-sm text-muted-foreground">{d.fact}</p>
          </div>
          <ul className="mt-2">
            {agents.filter((a) => a.dept === d.key).map((a) => (
              <li key={a.key}>
                <button type="button" onClick={() => show(a.key)} className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 text-left text-[15px] transition-colors hover:bg-muted">
                  <Dot agent={a} paused={paused} />
                  <span className="min-w-0 flex-1 truncate">{a.name}</span>
                  <span className="text-sm text-muted-foreground">{a.waiting ? `${a.waiting} for you` : a.finished ? `${a.finished} done` : WORD[a.now]}</span>
                </button>
              </li>
            ))}
          </ul>
          <Latest agents={agents.filter((a) => a.dept === d.key)} />
        </section>
      ))}
    </div>
  );
  const busy = (list: typeof departments) => list.map((d) => !paused && agents.some((a) => a.dept === d.key && a.recent.some((r) => Date.now() - r.at < 86_400_000)));
  const wires = (list: typeof departments, left: boolean) => busy(list).map((on, i) => {
    const y = [16.6, 50, 83.3][i], path = left ? `M0 ${y} C30 ${y} 20 50 50 50` : `M100 ${y} C70 ${y} 80 50 50 50`;
    return <g key={`${left}${i}`}><path d={path} className="wire" />{on && <path d={path} className="wire-on" />}</g>;
  });

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[1fr_230px_1fr] lg:gap-0">
        {side(departments.slice(0, half))}
        <div className="relative order-first grid place-items-center py-2 lg:order-none lg:py-0">
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" suppressHydrationWarning className="absolute inset-0 hidden h-full w-full lg:block">{wires(departments.slice(0, half), true)}{wires(departments.slice(half), false)}</svg>
          <div className="relative grid w-full place-items-center rounded-2xl bg-[#17334a] px-6 py-6 text-center text-[#eaf4f8] lg:size-44 lg:rounded-full lg:p-0 dark:bg-[#24506b]">
            <p><span className="block text-5xl font-medium tracking-tight">{hub.done}</span><span className="mt-1 block text-[15px] leading-snug text-[#c9dbe4]">jobs done<br />in 7 days</span>{hub.waiting > 0 && <span className="mt-1.5 block text-sm font-medium text-[#ffc08a]">{hub.waiting} for you</span>}</p>
          </div>
        </div>
        {side(departments.slice(half))}
      </div>

      <dialog ref={box} onClose={() => setOpen("")} onClick={(e) => { if (e.target === box.current) box.current?.close(); }} aria-label={agent?.name}
        className="m-auto max-h-[88vh] w-[min(640px,calc(100vw-2rem))] overflow-y-auto rounded-3xl border border-border bg-card p-0 text-foreground backdrop:bg-[#071a2b]/60">
        {agent && (
          <div className="p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-3xl font-medium tracking-tight">{agent.name}</h2>
              <button type="button" className="btn" onClick={() => box.current?.close()}>Close</button>
            </div>
            <p className="mt-3 text-[17px] leading-relaxed">{agent.job}</p>
            <dl className="mt-6 grid gap-x-5 gap-y-3 text-[15px] sm:grid-cols-[7rem_1fr]">
              {[["Works", agent.when], ["Reads", agent.reads], ["Never", agent.never]].map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="-mt-2 sm:mt-0">{v}</dd></div>)}
            </dl>
            <ActionForm key={agent.key} action={modeAction} hidden={{ key: agent.key }} className="mt-7 flex flex-wrap gap-2">
              {MODES.filter(([m]) => agent.choices.includes(m)).map(([m, label]) => <Submit key={m} name="mode" value={m} className={`btn ${agent.now === m ? "!border-link !bg-link !text-background" : ""}`}>{label}</Submit>)}
            </ActionForm>
            {agent.locked && <p className="mt-3 text-[15px] text-muted-foreground">{agent.locked}</p>}
            <dl className="mt-7 grid grid-cols-2 gap-5 border-y border-border py-5 sm:grid-cols-4">
              {[["Done, 7 days", agent.finished], ["Waiting", agent.waiting], ["You agreed", agent.agreed === null ? "–" : `${agent.agreed}%`], ["Asked AI, 7 days", agent.askedAi]].map(([k, v]) => <div key={k}><dt className="text-sm text-muted-foreground">{k}</dt><dd className="mt-0.5 text-2xl font-medium tracking-tight">{v}</dd></div>)}
            </dl>
            <h3 className="mt-6 font-medium">Latest work</h3>
            {agent.recent.length === 0 ? <p className="mt-2 text-[15px] text-muted-foreground">{agent.ran ? `Nothing to do yet. Last looked ${ago(agent.ran)}.` : "Has not run yet."}</p> : (
              <ul className="mt-2 divide-y divide-border text-[15px]">{agent.recent.map((r, i) => <li key={i} className="flex justify-between gap-5 py-2.5"><span className="min-w-0">{r.title}</span><span className="shrink-0 text-right text-sm text-muted-foreground">{STATUS[r.status] ?? r.status}<br />{ago(r.at)}</span></li>)}</ul>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
