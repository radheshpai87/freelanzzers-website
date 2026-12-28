import { addLeadAction } from "@/app/portal-actions";
import { ActionForm, CopyBox, Submit } from "@/components/portal/form";
import { day, Empty, Field, Heading, Tag, Title } from "@/components/portal/ui";
import { SERVICES } from "@/lib/catalog";
import { DAY, LEAD_WINDOW_DAYS } from "@/lib/rules";
import { requireUser } from "@/lib/server/auth";
import { clientPath, listLeads } from "@/lib/server/store";
import { CATEGORIES, CITIES, publicUrl } from "@/lib/site";

export default async function ScoutLeads() {
  const user = await requireUser("scout");
  const leads = listLeads(user.id);
  return (
    <>
      <Title>My leads</Title>
      {user.status === "active" && (
        <ActionForm action={addLeadAction} className="panel">
          <h2 className="mb-5 text-2xl font-medium tracking-tight">Log a business</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Business name"><input className="field" name="business" required maxLength={100} /></Field>
            <Field label="Owner or manager"><input className="field" name="person" maxLength={80} /></Field>
            <Field label="Their phone or email"><input className="field" name="contact" required maxLength={120} /></Field>
            <Field label="Place"><select className="field" name="city">{CITIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Type of business"><select className="field" name="category">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="What do they need?"><select className="field" name="service"><option value="">Not sure yet</option>{SERVICES.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select></Field>
            <div className="sm:col-span-2"><Field label="What did they tell you?" hint="The problem in their words helps us write a better quote"><textarea className="field" name="notes" rows={3} maxLength={1500} /></Field></div>
          </div>
          <label className="my-5 flex gap-3 text-[15px]"><input type="checkbox" name="consent" required className="mt-1 h-4 w-4 accent-[#3b7393]" />The owner is happy for FreeLanZZers to contact them.</label>
          <Submit>Log this business</Submit>
        </ActionForm>
      )}
      <Heading>All leads</Heading>
      {leads.length === 0 ? <Empty>Businesses you log appear here, with every step up to go-live.</Empty> : (
        <ul className="space-y-3">
          {leads.map((l) => (
            <li key={l.id} className="panel !py-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-xl font-medium tracking-tight">{l.business}</p><p className="mt-0.5 text-[15px] text-muted-foreground">{[l.person, l.contact, l.city].filter(Boolean).join(" · ")}</p></div>
                <Tag is={l.status} />
              </div>
              {l.status !== "won" && l.status !== "lost" && <p className="mt-2 text-sm text-muted-foreground">Yours until {day(l.created_at + LEAD_WINDOW_DAYS * DAY)}</p>}
              {l.quote && l.status === "quoted" && <details className="mt-3"><summary className="cursor-pointer text-link">Show the quote to send on WhatsApp</summary><CopyBox text={`${l.quote}\n\n${publicUrl(clientPath(l))}`} label="Copy quote" /></details>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
