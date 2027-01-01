import QRCode from "qrcode";
import { whatsappAction } from "@/app/portal-actions";
import { ActionForm, Submit } from "@/components/portal/form";
import { KeepFresh } from "@/components/portal/keep-fresh";
import { Empty, Field, Heading, Tag, time, Title } from "@/components/portal/ui";
import { requireUser } from "@/lib/server/auth";
import { all, setting } from "@/lib/server/db";
import { whatsappOn } from "@/lib/server/messages";
import { DAILY_LIMIT, sentByLink, wa } from "@/lib/server/wa-state";

const WORDS = { off: "Not linked", connecting: "Connecting", scan: "Ready to scan", online: "Connected", offline: "Stopped" };

export default async function WhatsApp() {
  await requireUser("hq");
  const s = wa.state;
  const qr = s.status === "scan" && s.qr ? await QRCode.toString(s.qr, { type: "svg", margin: 2, errorCorrectionLevel: "L" }) : "";
  const newLeads = setting("wa-new-leads", "") === "1";
  const sent = all<{ id: string; name: string; subject: string; sent_at: number }>("SELECT id, name, subject, sent_at FROM messages WHERE channel LIKE 'WhatsApp%' AND status = 'sent' ORDER BY sent_at DESC LIMIT 12");
  return (
    <>
      <KeepFresh seconds={s.status === "off" || s.status === "online" ? 20 : 3} />
      <Title sub="Link a phone once. Agents then send quotes, bills and answers from it, and replies come straight to them.">WhatsApp</Title>
      {whatsappOn() && <p className="mb-6 rounded-2xl border border-border bg-card px-6 py-5">The official WhatsApp API is connected, so messages go through that and the linked phone only receives.</p>}
      <section className="panel">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><p className="text-2xl font-medium tracking-tight">{s.status === "online" ? `+${s.phone}` : WORDS[s.status]}</p>{s.status === "online" && <p className="mt-1 text-muted-foreground">{sentByLink()} of {DAILY_LIMIT} messages used in the last 24 hours</p>}</div>
          <Tag is={s.status === "online" ? "active" : "off"} text={WORDS[s.status]} />
        </div>
        {s.error && <p role="alert" className="mt-4 text-destructive">{s.error}</p>}
        {qr && (
          <div className="mt-6 grid gap-8 md:grid-cols-[240px_1fr]">
            <div role="img" aria-label="Code to scan with WhatsApp" className="overflow-hidden rounded-2xl bg-white" dangerouslySetInnerHTML={{ __html: qr }} />
            <div>
              <ol className="list-decimal space-y-1.5 pl-5 text-[17px]"><li>Open WhatsApp on the phone you want to use.</li><li>Go to Settings, Linked devices, Link a device.</li><li>Scan this code. It changes every few seconds.</li></ol>
              <p className="mt-6 font-medium">Is WhatsApp on the phone you are holding?</p>
              {s.code ? <p className="mt-2">Choose “Link with phone number” and type <strong className="font-mono text-2xl tracking-widest">{s.code}</strong></p> : (
                <ActionForm action={whatsappAction} hidden={{ do: "code" }} className="mt-3 flex flex-wrap items-end gap-3"><Field label="Its number"><input name="phone" className="field" inputMode="tel" required placeholder="98450 12345" /></Field><Submit className="btn">Get a code</Submit></ActionForm>
              )}
            </div>
          </div>
        )}
        <ActionForm action={whatsappAction} className="mt-6 flex flex-wrap gap-2.5">
          {s.status === "off" ? <Submit name="do" value="on">Link a phone</Submit> : <>
            {s.status !== "online" && <Submit name="do" value="on" className="btn">Reconnect</Submit>}
            <Submit name="do" value="off" className="btn btn-bad" confirm="Unlink this phone? Messages will wait in the Inbox.">Unlink</Submit>
          </>}
        </ActionForm>
      </section>

      <Heading>When someone new writes</Heading>
      <ActionForm action={whatsappAction} className="panel flex flex-wrap items-center justify-between gap-5">
        <p className="max-w-xl">{newLeads ? "Their first message becomes a lead, and the Lead desk takes it from there." : "People who are not in HQ are ignored, and their messages are not saved. Turn this on only for a number used for work."}</p>
        <Submit name="do" value={newLeads ? "leads-off" : "leads-on"} className={newLeads ? "btn" : "btn btn-main"}>{newLeads ? "Ignore them again" : "Make them leads"}</Submit>
      </ActionForm>

      <Heading>Keep the number safe</Heading>
      <ul className="max-w-3xl list-disc space-y-2 pl-5">
        <li>This is not an official WhatsApp product, and WhatsApp can block numbers that use it. Use a spare number, not your main one.</li>
        <li>Agents write only to people already in HQ, a few messages at a time and at most {DAILY_LIMIT} a day. The rest wait for the next day.</li>
        <li>Anyone who replies STOP gets nothing more on WhatsApp.</li>
        <li>Never use it to write to strangers. That is what gets numbers blocked.</li>
      </ul>

      <Heading>Sent on WhatsApp</Heading>
      {sent.length === 0 ? <Empty>Nothing yet.</Empty> : <ul className="divide-y divide-border rounded-2xl border border-border bg-card">{sent.map((m) => <li key={m.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 px-6 py-3.5"><span>{m.subject}, {m.name}</span><span className="text-sm text-muted-foreground">{time(m.sent_at)}</span></li>)}</ul>}
    </>
  );
}
