import Link from "next/link";
import { Empty, Figure, Figures, Heading, Tag, Title, day } from "@/components/portal/ui";
import { inr } from "@/lib/catalog";
import { DAY, LEAD_WINDOW_DAYS, TIERS, tierFor } from "@/lib/rules";
import { portalBase, requireUser } from "@/lib/server/auth";
import { balance, dealsThisQuarter, listLeads } from "@/lib/server/store";

export default async function ScoutHome() {
  const user = await requireUser("scout");
  const base = await portalBase("scout");
  const leads = listLeads(user.id);
  const deals = dealsThisQuarter(user.id);
  // The rate shown is the one the next deal will get.
  const tier = tierFor(deals + 1);
  const next = TIERS.find((t) => t.from > deals + 1);
  const open = leads.filter((l) => l.status !== "won" && l.status !== "lost");
  return (
    <>
      <Title side={<Link href={`${base}/leads`} className="cta">Log a business</Link>}>Hello, {user.name.split(" ")[0]}</Title>
      <Figures>
        <Figure label="Your balance" value={inr(balance(user.id))} />
        <Figure label="Open leads" value={open.length} />
        <Figure label="Deals this quarter" value={deals} />
        <Figure label="Your next deal earns" value={`${tier.commission}%`} note={next ? `${next.commission}% from deal ${next.from} of the quarter` : "The highest rate"} />
      </Figures>
      <Heading>Open leads</Heading>
      {open.length === 0 ? <Empty>No open leads. Start with one shop you already know.</Empty> : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {open.slice(0, 8).map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
              <span><span className="text-lg font-medium">{l.business}</span><span className="block text-sm text-muted-foreground">Yours until {day(l.created_at + LEAD_WINDOW_DAYS * DAY)}</span></span><Tag is={l.status} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
