import { linkAction, personAction } from "@/app/portal-actions";
import { ActionForm, Submit } from "@/components/portal/form";
import { day, Empty, Field, Heading, Tag, Title } from "@/components/portal/ui";
import { inr } from "@/lib/catalog";
import { requireUser } from "@/lib/server/auth";
import { GithubSummary } from "@/components/portal/auth-pages";
import { githubOf, type Best } from "@/lib/server/github";
import { balance, listPeople, type User } from "@/lib/server/store";

const Do = ({ u, what, children, confirm, bad }: { u: User; what: string; children: string; confirm?: string; bad?: boolean }) => (
  <ActionForm action={personAction} hidden={{ id: u.id, what }}><Submit className={bad ? "btn btn-bad" : "btn"} confirm={confirm}>{children}</Submit></ActionForm>
);

/** What a developer has built, from GitHub and from them. */
function Portfolio({ u }: { u: User }) {
  const profile = githubOf(u.id);
  const best = JSON.parse(u.best) as Best[];
  if (!profile && !u.resume) return null;
  return (
    <div className="mt-4 space-y-4">
      {profile && <GithubSummary profile={profile} />}
      {best.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-3">
          {best.map((b) => <li key={b.url} className="rounded-xl border border-border px-4 py-3"><p className="text-sm text-muted-foreground">Best work</p><a href={b.url} target="_blank" rel="noreferrer" className="break-words font-medium underline underline-offset-4">{b.name}</a>{b.about && <p className="mt-1 break-words text-sm text-muted-foreground">{b.about}</p>}{b.live && <a href={b.live} target="_blank" rel="noreferrer nofollow" className="mt-1 block text-sm text-link underline underline-offset-4">See it live</a>}</li>)}
        </ul>
      )}
      {u.resume && <a href={`/api/resume/${u.id}`} className="btn">Download resume</a>}
      {profile && (
        <details>
          <summary className="cursor-pointer text-link">All {profile.repos.length} projects</summary>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {profile.repos.map((r) => (
              <li key={r.url} className="py-3.5">
                <p className="flex flex-wrap items-baseline gap-x-3"><a href={r.url} target="_blank" rel="noreferrer" className="break-all font-medium underline underline-offset-4">{r.name}</a><span className="text-sm text-muted-foreground">{[r.languages.slice(0, 4).join(", "), `${r.commits} commits`, r.stars && `${r.stars} stars`, r.fork && "copy of another project", `updated ${day(Date.parse(r.updated))}`].filter(Boolean).join(" · ")}</span></p>
                {(r.about || r.readme) && <p className="mt-1 max-w-3xl break-words text-[15px] text-muted-foreground">{r.about || r.readme}</p>}
              </li>
            ))}
          </ul>
          {profile.helped.length > 0 && <p className="mt-3 text-[15px] text-muted-foreground">Also helped on {profile.helped.map((h) => h.name).join(", ")}</p>}
        </details>
      )}
    </div>
  );
}

export default async function People() {
  const me = await requireUser("hq");
  const people = listPeople();
  const groups = [["Developers", "dev"], ["Scouts", "scout"], ["HQ", "hq"]] as const;
  return (
    <>
      <Title>People</Title>
      {groups.map(([title, role]) => {
        const list = people.filter((u) => u.role === role);
        return (
          <section key={role}>
            <Heading>{title}</Heading>
            {list.length === 0 ? <Empty>Nobody here yet.</Empty> : (
              <ul className="space-y-3">
                {list.map((u) => (
                  <li key={u.id} className="panel !py-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xl font-medium tracking-tight">{u.name}</p>
                        <p className="mt-0.5 text-[15px] text-muted-foreground">{[u.email, u.phone, u.city].filter(Boolean).join(" · ")}</p>
                        <p className="mt-0.5 text-sm text-muted-foreground">Joined {day(u.created_at)}{role !== "hq" ? ` · Balance ${inr(balance(u.id))} · PAN ${u.pan_ok ? "checked" : "not checked"}` : ""}</p>
                      </div>
                      <Tag is={u.status} />
                    </div>
                    {(u.about || u.link || u.skills !== "[]") && (
                      <div className="mt-3 text-[15px]">
                        {u.about && <p className="whitespace-pre-wrap">{u.about}</p>}
                        <p className="mt-1 text-muted-foreground">{(JSON.parse(u.skills) as string[]).join(", ")}</p>
                        {u.link && !githubOf(u.id) && <a href={u.link} target="_blank" rel="noreferrer noopener" className="break-all text-link underline underline-offset-4">{u.link}</a>}
                      </div>
                    )}
                    {u.role === "dev" && <Portfolio u={u} />}
                    <div className="mt-4 flex flex-wrap gap-2.5">
                      {u.status !== "active" && (u.applied ? <Do u={u} what="active">{u.status === "pending" ? "Approve and send the welcome mail" : "Approve"}</Do> : <span className="py-2 text-sm text-muted-foreground">Has not finished the form yet</span>)}
                      {u.status === "pending" && <Do u={u} what="declined" bad confirm={`Decline ${u.name}? Their resume and GitHub details are deleted, and they get a short mail.`}>Decline</Do>}
                      {u.status === "active" && u.id !== me.id && <Do u={u} what="paused" bad confirm={`Pause ${u.name}? They are signed out and unfinished work goes back on the board.`}>Pause</Do>}
                      {role !== "hq" && <Do u={u} what={u.pan_ok ? "nopan" : "pan"}>{u.pan_ok ? "Clear PAN check" : "PAN checked"}</Do>}
                      <ActionForm action={linkAction} hidden={{ id: u.id }}><Submit className="btn">Password link</Submit></ActionForm>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
      <Heading>Invite someone to HQ</Heading>
      <ActionForm action={linkAction} hidden={{ invite: "1" }} className="panel grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
        <Field label="Name"><input name="name" className="field" required maxLength={80} /></Field>
        <Field label="Email"><input name="email" type="email" className="field" required maxLength={120} /></Field>
        <Submit>Make a link</Submit>
      </ActionForm>
    </>
  );
}
