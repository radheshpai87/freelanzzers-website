import { payoutAction, tdsAction } from "@/app/portal-actions";
import QRCode from "qrcode";
import { ActionForm, CopyBox, Submit } from "@/components/portal/form";
import { day, Empty, Field, Heading, Tag, Title } from "@/components/portal/ui";
import { inr } from "@/lib/catalog";
import { requireUser } from "@/lib/server/auth";
import { upiLink } from "@/lib/server/billing";
import { listPayouts, tdsPercent } from "@/lib/server/store";

export default async function Payouts() {
  await requireUser("hq");
  const payouts = listPayouts();
  // Scan with any UPI app and the name, amount and note are filled in.
  const codes = new Map(await Promise.all(payouts.filter((p) => p.status === "approved").map(async (p) => [p.id, await QRCode.toDataURL(upiLink(p.upi, p.name, p.net, "FreeLanZZers payout"), { margin: 2, width: 320 })] as const)));
  return (
    <>
      <Title sub="Approve, send the money from your bank or UPI app, then save the reference here.">Payouts</Title>
      {payouts.length === 0 ? <Empty>Payouts appear when someone asks, or once a month for balances of ₹500 or more.</Empty> : (
        <ul className="space-y-3">
          {payouts.map((p) => (
            <li key={p.id} className="panel !py-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-2xl font-medium tracking-tight tabular-nums">{inr(p.net)}</p><p className="mt-0.5 text-[15px] text-muted-foreground">{p.name}, {p.role === "dev" ? "developer" : "scout"} · {day(p.created_at)} · {inr(p.gross)} less {inr(p.tds)} TDS{p.reference ? ` · Reference ${p.reference}` : ""}</p></div>
                <Tag is={p.status} text={p.status === "approved" ? "Ready to send" : p.status === "proposed" ? "Needs approval" : undefined} />
              </div>
              {p.status === "proposed" && (
                <ActionForm action={payoutAction} hidden={{ id: p.id }} className="mt-4 flex flex-wrap gap-2.5"><Submit name="what" value="approve">Approve</Submit><Submit name="what" value="decline" className="btn">Decline</Submit></ActionForm>
              )}
              {p.status === "approved" && (
                <>
                  <div className="mt-4 flex flex-wrap items-center gap-5"><img src={codes.get(p.id)} alt={`UPI code to pay ${p.name} ${inr(p.net)}`} width={150} height={150} className="rounded-xl" /><p className="max-w-xs text-[15px] text-muted-foreground">Scan with your UPI app. The name and amount are filled in. Check them, then pay.</p></div>
                  <CopyBox text={p.upi} label="Copy UPI" />
                  <ActionForm action={payoutAction} hidden={{ id: p.id, what: "paid" }} className="mt-4 flex flex-wrap items-end gap-3"><div className="min-w-60 flex-1"><Field label="UPI or bank reference"><input name="reference" className="field" required maxLength={60} /></Field></div><Submit>Mark as paid</Submit></ActionForm>
                  <ActionForm action={payoutAction} hidden={{ id: p.id, what: "decline" }} className="mt-3"><Submit className="cursor-pointer text-sm text-muted-foreground underline underline-offset-4" confirm="Put this payout on hold? Only do this if the money was not sent.">Not sent, put on hold</Submit></ActionForm>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <Heading>Tax deducted at source</Heading>
      <ActionForm action={tdsAction} className="panel grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
        <Field label="Scouts, %"><input name="scout" className="field" inputMode="decimal" defaultValue={tdsPercent("scout")} /></Field>
        <Field label="Developers, %"><input name="dev" className="field" inputMode="decimal" defaultValue={tdsPercent("dev")} /></Field>
        <Submit className="btn">Save</Submit>
        <p className="text-sm text-muted-foreground sm:col-span-3">The 2% for scouts is the commission rate since October 2024. Your financial model still says 5%. By law it starts once a person earns more than ₹20,000 in a year, but this takes it off from the first rupee. Ask your accountant what suits you.</p>
      </ActionForm>
    </>
  );
}
