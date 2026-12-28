import Link from "next/link";
import { releaseTaskAction, submitTaskAction } from "@/app/portal-actions";
import { ActionForm, Submit } from "@/components/portal/form";
import { day, Empty, Field, Figure, Figures, Heading, Tag, Title } from "@/components/portal/ui";
import { findService, inr } from "@/lib/catalog";
import { portalBase, requireUser } from "@/lib/server/auth";
import { balance, CHECKS, devWork } from "@/lib/server/store";

export default async function DevHome() {
  const user = await requireUser("dev");
  const base = await portalBase("dev");
  const work = devWork(user.id);
  const active = work.filter((t) => t.status !== "approved");
  const done = work.filter((t) => t.status === "approved");
  return (
    <>
      <Title side={<Link href={`${base}/work`} className="cta">Find work</Link>}>Hello, {user.name.split(" ")[0]}</Title>
      <Figures>
        <Figure label="Your balance" value={inr(balance(user.id))} />
        <Figure label="Active now" value={active.length} />
        <Figure label="Waiting for approval" value={inr(active.filter((t) => t.status === "review").reduce((n, t) => n + t.pay, 0))} />
        <Figure label="Finished" value={done.length} />
      </Figures>
      <Heading>My work</Heading>
      {active.length === 0 ? <Empty>Nothing on your desk. Pick something from Open work.</Empty> : (
        <ul className="space-y-4">
          {active.map((t) => (
            <li key={t.id} className="panel">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-xl font-medium tracking-tight">{t.title}</p><p className="mt-0.5 text-[15px] text-muted-foreground">{findService(t.service)?.name} · {inr(t.pay)}{t.due_at ? ` · Due ${day(t.due_at)}` : ""}</p></div>
                <Tag is={t.status} />
              </div>
              <p className="mt-4 whitespace-pre-wrap">{t.brief}</p>
              {t.status === "changes" && <p className="mt-4 rounded-xl bg-[#f58a24]/15 px-5 py-4"><strong className="font-medium">To change:</strong> {t.feedback}</p>}
              {t.status === "review" ? <p className="mt-4 text-muted-foreground">Handed in. HQ is checking it.</p> : (
                <>
                  <ActionForm action={submitTaskAction} hidden={{ id: t.id }} className="mt-6 space-y-4 border-t border-border pt-6">
                    <Field label="Link to your pull request or preview"><input className="field" type="url" name="link" required defaultValue={t.link} placeholder="https://" /></Field>
                    <Field label="What did you build and test?"><textarea className="field" name="note" rows={3} required defaultValue={t.note} maxLength={2000} /></Field>
                    <fieldset className="grid gap-2 sm:grid-cols-2"><legend className="mb-2 text-sm font-medium">Checklist</legend>{CHECKS.map((c) => <label key={c} className="flex gap-3 text-[15px]"><input type="checkbox" name="checks" value={c} className="mt-1 h-4 w-4 accent-[#3b7393]" />{c}</label>)}</fieldset>
                    <Submit>Hand in</Submit>
                  </ActionForm>
                  {t.status === "doing" && <ActionForm action={releaseTaskAction} hidden={{ id: t.id }} className="mt-4"><Submit className="cursor-pointer text-sm text-muted-foreground underline underline-offset-4" confirm="Give this work back? Someone else will be able to take it.">Give it back</Submit></ActionForm>}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {done.length > 0 && (
        <>
          <Heading>Finished</Heading>
          <ul className="divide-y divide-border rounded-2xl border border-border bg-card">{done.map((t) => <li key={t.id} className="flex justify-between gap-4 px-6 py-4"><span>{t.title}<span className="block text-sm text-muted-foreground">{findService(t.service)?.name}</span></span><span className="tabular-nums">{inr(t.pay)}</span></li>)}</ul>
        </>
      )}
    </>
  );
}
