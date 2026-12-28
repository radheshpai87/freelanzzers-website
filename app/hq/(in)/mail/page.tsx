import { mailAction } from "@/app/portal-actions";
import { ActionForm, Submit } from "@/components/portal/form";
import { ago, Empty, Field, Heading, Title } from "@/components/portal/ui";
import { requireUser } from "@/lib/server/auth";
import { mailings, mailOn } from "@/lib/server/messages";
import { listPeople } from "@/lib/server/store";

export default async function Mail() {
  await requireUser("hq");
  const people = listPeople().filter((u) => u.role !== "hq" && u.applied && u.status !== "declined");
  const active = (role?: string) => people.filter((u) => u.status === "active" && (!role || u.role === role)).length;
  const past = mailings();
  return (
    <>
      <Title sub="Write to one person or a whole group. Welcome, approval and password mails go out by themselves.">Mail</Title>
      {!mailOn() && <p className="mb-5 max-w-2xl rounded-2xl bg-[#e3b48a] px-6 py-5 text-[#17334a]">Email is not connected yet. What you write waits in the inbox, ready to send by hand.</p>}
      <ActionForm action={mailAction} className="panel max-w-2xl space-y-5">
        <Field label="To">
          <select name="to" className="field" required defaultValue="">
            <option value="" disabled>Choose</option>
            <option value="dev">All approved developers ({active("dev")})</option><option value="scout">All scouts ({active("scout")})</option><option value="all">Everyone ({active()})</option>
            <optgroup label="One person">{people.map((u) => <option key={u.id} value={u.id}>{u.name}, {u.role === "dev" ? "developer" : "scout"}</option>)}</optgroup>
          </select>
        </Field>
        <Field label="Subject"><input name="subject" className="field" required maxLength={120} /></Field>
        <Field label="Message" hint="{name} becomes each person's first name"><textarea name="body" className="field" rows={8} required maxLength={5000} defaultValue={"Hello {name},\n\n"} /></Field>
        <Submit confirm="Send this now?">Send</Submit>
      </ActionForm>
      <Heading>Sent before</Heading>
      {past.length === 0 ? <Empty>Nothing yet.</Empty> : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {past.map((m) => <li key={m.batch} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-6 py-4"><span className="font-medium">{m.subject}</span><span className="text-sm text-muted-foreground">{m.sent} of {m.total} sent{m.failed ? `, ${m.failed} failed` : ""} · {ago(m.created_at)}</span></li>)}
        </ul>
      )}
    </>
  );
}
