import { Decision } from "@/components/portal/decision";
import { ago, Empty, Heading, Title } from "@/components/portal/ui";
import { pendingActions, recentActions } from "@/lib/server/agents";
import { requireUser } from "@/lib/server/auth";

export default async function Decisions() {
  await requireUser("hq");
  const waiting = pendingActions();
  const finished = recentActions(8);
  return (
    <>
      <Title sub={waiting.length ? "Your agents prepared these. Nothing below happens until you say so." : "Your agents are on it. They will ask here when they need you."}>
        {waiting.length === 0 ? "Nothing needs you" : `${waiting.length} ${waiting.length === 1 ? "decision" : "decisions"} for you`}
      </Title>
      {waiting.length > 0 && (
        <ul className="mb-12 space-y-4">
          {waiting.map((a) => <Decision key={a.id} action={a} />)}
        </ul>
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
