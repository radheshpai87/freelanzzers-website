import { leadStatusAction, winLeadAction } from "@/app/portal-actions";
import { ActionForm, CopyBox, Submit } from "@/components/portal/form";
import { ago, Empty, Field, Tag, Title } from "@/components/portal/ui";
import { findService, SERVICES } from "@/lib/catalog";
import { requireUser } from "@/lib/server/auth";
import { byHand } from "@/lib/server/messages";
import { clientPath, listLeads } from "@/lib/server/store";
import { publicUrl } from "@/lib/site";

export default async function HqLeads() {
  await requireUser("hq");
  const leads = listLeads();
  return (
    <>
      <Title sub="From the website and from scouts, newest first.">Leads</Title>
      {leads.length === 0 ? <Empty>No leads yet. They arrive from the website forms and from scouts.</Empty> : (
        <ul className="space-y-3">
          {leads.map((l) => {
            const s = findService(l.service);
            const open = l.status !== "won" && l.status !== "lost";
            const chat = l.quote && byHand({ to_contact: l.contact, subject: "Your FreeLanZZers quote", body: l.quote, link: publicUrl(clientPath(l)) });
            return (
              <li key={l.id} className="panel !py-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xl font-medium tracking-tight">{l.business}</p>
                    <p className="mt-0.5 text-[15px] text-muted-foreground">{[l.person, l.contact, l.category, l.city].filter(Boolean).join(" · ")}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{l.scout ? `Scout: ${l.scout}` : `Website, ${l.source}`} · {ago(l.created_at)}{l.score !== null ? ` · Score ${l.score}` : ""}</p>
                  </div>
                  <Tag is={l.status} />
                </div>
                {l.score_why && <p className="mt-3 text-[15px]">{l.score_why}</p>}
                {l.notes && <details className="mt-3"><summary className="cursor-pointer text-link">Notes</summary><p className="mt-2 whitespace-pre-wrap text-[15px]">{l.notes}</p></details>}
                {l.quote && open && <details className="mt-2"><summary className="cursor-pointer text-link">Quote</summary><CopyBox text={l.quote} label="Copy" /></details>}
                {open && (
                  <div className="mt-5 flex flex-wrap items-start gap-2.5">
                    {chat && <a href={chat} target="_blank" rel="noreferrer" className="btn btn-main">{l.contact.includes("@") ? "Send quote by email" : "Send quote on WhatsApp"}</a>}
                    {l.quote && <a href={publicUrl(clientPath(l))} target="_blank" rel="noreferrer" className="btn">Client page</a>}
                    {l.status === "new" && <ActionForm action={leadStatusAction} hidden={{ id: l.id, to: "verified" }}><Submit className="btn">Mark as checked</Submit></ActionForm>}
                    <ActionForm action={leadStatusAction} hidden={{ id: l.id, to: "lost" }}><Submit className="btn">Close lead</Submit></ActionForm>
                    <details className="basis-full">
                      <summary className="btn w-fit list-none">They said yes</summary>
                      <ActionForm action={winLeadAction} hidden={{ id: l.id }} className="mt-4 grid items-end gap-4 rounded-xl bg-muted/50 p-5 sm:grid-cols-4">
                        <Field label="Solution"><select name="service" className="field" defaultValue={s?.slug ?? "pos"}>{SERVICES.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}</select></Field>
                        <Field label="Start-up ₹"><input name="startup" className="field" inputMode="numeric" required defaultValue={s?.startup} /></Field>
                        <Field label="Monthly ₹"><input name="monthly" className="field" inputMode="numeric" required defaultValue={s?.monthly} /></Field>
                        <Submit>Start the project</Submit>
                      </ActionForm>
                    </details>
                  </div>
                )}
                {l.status === "lost" && <ActionForm action={leadStatusAction} hidden={{ id: l.id, to: "verified" }} className="mt-4"><Submit className="btn">Open again</Submit></ActionForm>}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
