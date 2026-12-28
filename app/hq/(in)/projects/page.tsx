import { addTaskAction, projectStepAction, reviewAction } from "@/app/portal-actions";
import { ActionForm, Submit } from "@/components/portal/form";
import { day, Empty, Field, Tag, Title } from "@/components/portal/ui";
import { findService, inr } from "@/lib/catalog";
import { devPool } from "@/lib/rules";
import { requireUser } from "@/lib/server/auth";
import { billName, billTotal, clientPath, findLead, findUser, listProjects, projectBills, projectTasks, type Project } from "@/lib/server/store";
import { publicUrl, SKILLS } from "@/lib/site";

const Step = ({ p, step, children, confirm, bad }: { p: Project; step: string; children: string; confirm?: string; bad?: boolean }) => (
  <ActionForm action={projectStepAction} hidden={{ id: p.id, step }}><Submit className={bad ? "btn btn-bad" : "btn"} confirm={confirm}>{children}</Submit></ActionForm>
);

export default async function Projects() {
  await requireUser("hq");
  const projects = listProjects();
  return (
    <>
      <Title sub="Online payments and bills are recorded for you. Use the buttons for money that came in another way.">Projects</Title>
      {projects.length === 0 ? <Empty>A lead becomes a project when you press “They said yes”.</Empty> : (
        <ul className="space-y-6">
          {projects.map((p) => {
            const tasks = projectTasks(p.id);
            const left = devPool(p.startup) - tasks.reduce((n, t) => n + t.pay, 0);
            const bills = projectBills(p.id).slice(-4);
            const scout = p.scout_id ? findUser(p.scout_id) : null;
            return (
              <li key={p.id} className="panel">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-2xl font-medium tracking-tight">{p.business}</p>
                    <p className="mt-1 text-[15px] text-muted-foreground">{findService(p.service)?.name} · {inr(p.startup)} + {inr(p.monthly)} a month{scout ? ` · Scout: ${scout.name}, ${p.scout_percent}%` : ""}</p>
                  </div>
                  <Tag is={p.status} />
                </div>
                <dl className="mt-5 grid grid-cols-2 gap-4 border-y border-border py-4 text-[15px] sm:grid-cols-4">
                  {[["Advance", p.advance_at ? day(p.advance_at) : "Waiting"], ["Handover", p.handover_at ? day(p.handover_at) : "Not yet"], ["Final payment", p.final_at ? day(p.final_at) : "Waiting"], ["Monthly bills paid", p.months_paid]].map(([k, v]) => <div key={k}><dt className="text-muted-foreground">{k}</dt><dd className="mt-0.5 font-medium">{v}</dd></div>)}
                </dl>
                {bills.length > 0 && <ul className="mt-4 space-y-1 text-[15px] text-muted-foreground">{bills.map((b) => <li key={b.id}>{billName(b)}: {inr(billTotal(b))}, {b.status === "paid" ? `paid ${day(b.paid_at!)}` : b.claim ? "client says paid" : `due ${day(b.due_at)}`}</li>)}</ul>}
                {tasks.length > 0 && (
                  <ul className="divide-y divide-border">
                    {tasks.map((t) => (
                      <li key={t.id} className="py-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span>{t.title}<span className="block text-sm text-muted-foreground">{inr(t.pay)} · {t.skill} · {t.dev ?? "Nobody yet"}{t.due_at && t.status !== "approved" ? ` · Due ${day(t.due_at)}` : ""}</span></span><Tag is={t.status} />
                        </div>
                        {t.status === "review" && (
                          <div className="mt-3 rounded-xl bg-muted/50 p-5">
                            <a href={t.link} target="_blank" rel="noreferrer noopener" className="break-all text-link underline underline-offset-4">{t.link}</a>
                            <p className="mt-2 whitespace-pre-wrap text-[15px]">{t.note}</p>
                            <ActionForm action={reviewAction} hidden={{ id: t.id }} className="mt-4 flex flex-wrap gap-2.5">
                              <input name="feedback" className="field basis-full" placeholder="Feedback, needed when you send it back" aria-label="Feedback" maxLength={1000} />
                              <Submit name="answer" value="yes">Approve and add pay</Submit><Submit name="answer" value="no" className="btn">Send back</Submit>
                            </ActionForm>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {p.status !== "cancelled" && (
                  <div className="mt-4 flex flex-wrap items-start gap-2.5">
                    <a href={publicUrl(clientPath(findLead(p.lead_id)!))} target="_blank" rel="noreferrer" className="btn">Client page</a>
                    {!p.advance_at && <Step p={p} step="advance">Advance received</Step>}
                    {!p.handover_at && tasks.length > 0 && <Step p={p} step="handover">Handed over</Step>}
                    {p.advance_at && !p.final_at && <Step p={p} step="final">Final payment received</Step>}
                    {p.handover_at && <Step p={p} step="month">Monthly bill received</Step>}
                    <Step p={p} step="cancel" bad confirm={`Cancel ${p.business}? Unfinished work is dropped, and scout commission is taken back if the 30 days have not passed. This cannot be undone.`}>Cancel and refund</Step>
                    {p.status === "building" && left > 0 && (
                      <details className="basis-full">
                        <summary className="btn w-fit list-none">Add work, {inr(left)} left</summary>
                        <ActionForm action={addTaskAction} hidden={{ id: p.id }} className="mt-4 grid gap-4 rounded-xl bg-muted/50 p-5 sm:grid-cols-3">
                          <div className="sm:col-span-3"><Field label="Title"><input name="title" className="field" required maxLength={100} /></Field></div>
                          <div className="sm:col-span-3"><Field label="What does done look like?" hint="Developers see this, so leave out the client's name"><textarea name="brief" className="field" rows={2} maxLength={800} /></Field></div>
                          <Field label="Skill"><select name="skill" className="field">{SKILLS.map((s) => <option key={s}>{s}</option>)}</select></Field>
                          <Field label="Pay ₹"><input name="pay" className="field" inputMode="numeric" required /></Field>
                          <Field label="Days"><input name="days" className="field" inputMode="numeric" required defaultValue={3} /></Field>
                          <div><Submit>Add</Submit></div>
                        </ActionForm>
                      </details>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
