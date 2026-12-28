import { CopyBox } from "@/components/portal/form";
import { Heading, Title } from "@/components/portal/ui";
import { inr, SERVICES, yearOne } from "@/lib/catalog";
import { commissionHalves } from "@/lib/rules";
import { requireUser } from "@/lib/server/auth";

export default async function Kit() {
  await requireUser("scout");
  return (
    <>
      <Title sub="What to say, what it costs and what never to promise.">Pitch kit</Title>
      <Heading>Start the conversation</Heading>
      <div className="space-y-4">
        {[
          ["In the shop", "How do you make bills and check stock today? If I could show you today's sales on your phone, would ten minutes this week be all right?"],
          ["On WhatsApp", "Hello, I am a scout with FreeLanZZers. We are an AI consultancy for local businesses: we find what slows a shop down, set up the solution and train your staff. Can we give you a free consultation? It takes ten minutes and costs nothing."],
          ["When they say it is expensive", "You pay half the start-up amount to begin. The other half is due only after 10 real customer transactions have gone through."],
        ].map(([when, line]) => <div key={when}><h3 className="font-medium">{when}</h3><CopyBox text={line} /></div>)}
      </div>
      <Heading>Prices, and what you earn</Heading>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[640px] text-left tabular-nums">
          <thead className="border-b border-border text-sm text-muted-foreground"><tr>{["Solution", "Start-up", "Monthly", "First year", "You earn at 8%", "At 12%"].map((h, i) => <th key={h} className={`px-5 py-3.5 font-medium ${i ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
          <tbody>
            {SERVICES.map((s) => (
              <tr key={s.slug} className="border-b border-border last:border-0">
                <th scope="row" className="px-5 py-4 text-lg font-medium">{s.name}</th>
                {[s.startup, s.monthly, yearOne(s), ...[8, 12].map((p) => { const [a, b] = commissionHalves(s.startup, p); return a + b; })].map((n, i) => <td key={i} className="px-5 py-4 text-right">{inr(n)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">Prices exclude GST. You also earn 2 to 4% of the monthly bill for the first six months.</p>
      <div className="mt-12 grid gap-5 md:grid-cols-2">
        <div className="panel"><h2 className="text-2xl font-medium tracking-tight">You can promise</h2><ul className="mt-4 list-disc space-y-2 pl-5"><li>Set-up, data import and staff training are included</li><li>Updates, backups and support are in the monthly bill</li><li>A free consultation before they decide</li><li>Scope and price in writing before any payment</li></ul></div>
        <div className="panel"><h2 className="text-2xl font-medium tracking-tight">Never promise</h2><ul className="mt-4 list-disc space-y-2 pl-5"><li>A first place on Google, or any sales number</li><li>A discount or a delivery date HQ has not agreed</li><li>That any printer or scanner will work before we check it</li><li>That our clinic solution meets a healthcare standard</li></ul></div>
      </div>
    </>
  );
}
