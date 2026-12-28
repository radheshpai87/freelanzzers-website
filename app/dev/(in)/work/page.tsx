import { takeTaskAction } from "@/app/portal-actions";
import { ActionForm, Submit } from "@/components/portal/form";
import { Empty, Title } from "@/components/portal/ui";
import { findService, inr } from "@/lib/catalog";
import { requireUser } from "@/lib/server/auth";
import { MAX_ACTIVE_TASKS, openWork } from "@/lib/server/store";

export default async function OpenWork() {
  const user = await requireUser("dev");
  const skills = JSON.parse(user.skills) as string[];
  const work = openWork().sort((a, b) => Number(skills.includes(b.skill)) - Number(skills.includes(a.skill)));
  return (
    <>
      <Title sub={`Work that fits your skills comes first. You can have ${MAX_ACTIVE_TASKS} going at a time.`}>Open work</Title>
      {work.length === 0 ? <Empty>Nothing open right now. New work appears here when a client pays their advance.</Empty> : (
        <ul className="grid gap-4 md:grid-cols-2">
          {work.map((t) => (
            <li key={t.id} className="panel flex flex-col">
              <div className="flex items-baseline justify-between gap-4"><p className="text-3xl font-medium tracking-tight tabular-nums">{inr(t.pay)}</p><p className="text-sm text-muted-foreground">{t.days} days</p></div>
              <p className="mt-4 text-xl font-medium tracking-tight">{t.title}</p>
              <p className="mt-1 text-[15px] text-muted-foreground">{findService(t.service)?.name} · {t.skill}{skills.includes(t.skill) ? ", one of your skills" : ""}</p>
              <p className="mb-6 mt-3">{t.brief}</p>
              {user.status === "active" && <ActionForm action={takeTaskAction} hidden={{ id: t.id }} className="mt-auto"><Submit>Take this work</Submit></ActionForm>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
