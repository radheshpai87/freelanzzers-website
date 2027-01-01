import { answerAction, messageAction } from "@/app/portal-actions";
import { ActionForm, Submit } from "@/components/portal/form";
import { ago, Empty, Heading, Title } from "@/components/portal/ui";
import { requireUser } from "@/lib/server/auth";
import { byHand, mailOn, messageText, sentMessages, waitingMessages, whatsappOn } from "@/lib/server/messages";
import { linkOnline } from "@/lib/server/wa-state";
import { openTickets } from "@/lib/server/store";

export default async function Inbox() {
  await requireUser("hq");
  const waOn = whatsappOn() || linkOnline();
  const [tickets, waiting, sent] = [openTickets(), waitingMessages(), sentMessages()];
  return (
    <>
      <Title sub="Questions from clients, and messages that still have to go out.">Inbox</Title>
      <h2 className="mb-4 text-2xl font-medium tracking-tight">Client questions</h2>
      {tickets.length === 0 ? <Empty>No open questions.</Empty> : (
        <ul className="space-y-3">
          {tickets.map((t) => (
            <li key={t.id} className="panel !py-5">
              <p className="text-sm text-muted-foreground">{t.business} · {ago(t.created_at)}</p>
              <p className="mt-1.5 whitespace-pre-wrap break-words text-lg">{t.question}</p>
              <ActionForm action={answerAction} hidden={{ id: t.id }} className="mt-4 space-y-3"><textarea name="answer" className="field" rows={3} maxLength={3000} required aria-label={`Answer to ${t.business}`} /><Submit>Send answer</Submit></ActionForm>
            </li>
          ))}
        </ul>
      )}
      <Heading>Messages to send</Heading>
      {!(mailOn() && waOn) && <p className="mb-4 max-w-2xl text-muted-foreground">{mailOn() ? "WhatsApp is" : waOn ? "Email is" : "WhatsApp and email are"} not connected yet, so those messages wait here. Open one, press send, then mark it as sent.</p>}
      {waiting.length === 0 ? <Empty>Everything has gone out.</Empty> : (
        <ul className="space-y-3">
          {waiting.map((m) => (
            <li key={m.id} className="panel !py-5">
              <p className="text-sm text-muted-foreground">{m.name} · {m.to_contact} · {ago(m.created_at)}</p>
              <p className="mt-1 text-lg font-medium">{m.subject}</p>
              {m.error && <p className="mt-1 break-words text-[15px] text-destructive">{m.error}</p>}
              <details className="mt-2"><summary className="cursor-pointer text-link">Read it</summary><p className="mt-2 whitespace-pre-wrap break-words text-[15px]">{messageText(m)}</p></details>
              <ActionForm action={messageAction} hidden={{ id: m.id }} className="mt-4 flex flex-wrap gap-2.5">
                <a href={byHand(m)} target="_blank" rel="noreferrer" className="btn btn-main">{m.to_contact.includes("@") ? "Open in email" : "Open in WhatsApp"}</a>
                <Submit name="what" value="sent" className="btn">Mark as sent</Submit><Submit name="what" value="skip" className="btn">Skip</Submit>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
      {sent.length > 0 && (
        <>
          <Heading>Sent</Heading>
          <ul className="divide-y divide-border rounded-2xl border border-border bg-card">{sent.map((m) => <li key={m.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 px-6 py-3.5"><span>{m.subject}, {m.name}</span><span className="text-sm text-muted-foreground">{m.channel} · {ago(m.sent_at!)}</span></li>)}</ul>
        </>
      )}
    </>
  );
}
