import { GithubMark } from "@/components/portal/auth-pages";
import { Empty, Title } from "@/components/portal/ui";
import { requireUser } from "@/lib/server/auth";
import { githubOf, type Best } from "@/lib/server/github";
import { listPeople } from "@/lib/server/store";

/** Approved developers see each other's best work. Never phone numbers, emails or resumes. */
export default async function Community() {
  const me = await requireUser("dev");
  if (me.status !== "active") return <><Title>Community</Title><Empty>This opens once you are approved.</Empty></>;
  const people = listPeople().filter((u) => u.role === "dev" && u.status === "active").map((u) => ({ id: u.id, name: u.name, github: githubOf(u.id), best: JSON.parse(u.best) as Best[], skills: JSON.parse(u.skills) as string[] }));
  return (
    <>
      <Title sub="The people you build with, and the work they are proud of.">Community</Title>
      <ul className="grid gap-4 md:grid-cols-2">
        {people.map((p) => (
          <li key={p.id} className="panel">
            <div className="flex items-center gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary/45 text-lg font-medium" aria-hidden="true">{p.name.slice(0, 1).toUpperCase()}</span>
              <div className="min-w-0"><h2 className="truncate text-xl font-medium tracking-tight">{p.name}{p.id === me.id && " (you)"}</h2>{p.github && <a href={p.github.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-[15px] text-link [&>svg]:h-4 [&>svg]:w-4"><GithubMark />{p.github.login}</a>}</div>
            </div>
            {p.skills.length > 0 && <p className="mt-4 text-[15px] text-muted-foreground">{p.skills.join(", ")}</p>}
            {p.best.length > 0 && <ul className="mt-4 space-y-3 border-t border-border pt-4">{p.best.map((b) => <li key={b.url}><a href={b.live || b.url} target="_blank" rel="noreferrer nofollow" className="break-words font-medium underline underline-offset-4">{b.name}</a>{b.about && <p className="break-words text-[15px] text-muted-foreground">{b.about}</p>}</li>)}</ul>}
          </li>
        ))}
      </ul>
    </>
  );
}
