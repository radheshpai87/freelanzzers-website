import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { acceptAction, claimAction, declineAction, payAction, questionAction } from "@/app/client-actions";
import { ActionForm, Submit } from "@/components/portal/form";
import { day, Field, Tag } from "@/components/portal/ui";
import { Bill } from "@/components/site/bill";
import { Logo } from "@/components/site/logo";
import { Turntable } from "@/components/site/turntable";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { findService, inr, yearOne } from "@/lib/catalog";
import { startupHalves } from "@/lib/rules";
import { companyUpi, payOnline, syncPayments, upiLink } from "@/lib/server/billing";
import { setting } from "@/lib/server/db";
import { billName, billTotal, leadByToken, leadProject, leadTickets, projectBills, projectTasks, type Invoice } from "@/lib/server/store";

export const metadata: Metadata = { title: "Your page | FreeLanZZers", robots: { index: false, follow: false }, referrer: "no-referrer" };

async function PayBill({ bill, token, business }: { bill: Invoice; token: string; business: string }) {
  const upi = companyUpi();
  if (bill.claim) return <p className="mt-3 text-muted-foreground">You told us this is paid, reference {bill.claim}. We are checking it with our bank.</p>;
  if (payOnline()) return <ActionForm action={payAction} hidden={{ token, bill: bill.id }} className="mt-4"><Submit className="cta">Pay {inr(billTotal(bill))}</Submit></ActionForm>;
  if (!upi) return <p className="mt-3 text-muted-foreground">We will contact you about how to pay.</p>;
  const link = upiLink(upi, "FreeLanZZers", billTotal(bill), `${business} ${billName(bill)}`.slice(0, 50));
  return (
    <div className="mt-5 grid gap-6 sm:grid-cols-[170px_1fr]">
      <img src={await QRCode.toDataURL(link, { margin: 2, width: 340 })} alt={`UPI code to pay ${inr(billTotal(bill))} to ${upi}`} width={170} height={170} className="rounded-xl" />
      <div>
        <p>Scan with any UPI app, or pay to <strong className="break-all font-medium">{upi}</strong>.</p>
        <a href={link} className="btn mt-3 inline-flex sm:hidden">Open my UPI app</a>
        {bill.claim_wrong > 0 && <p className="mt-3 text-destructive">We could not find that payment. Please check the reference number.</p>}
        <ActionForm action={claimAction} hidden={{ token, bill: bill.id }} className="mt-4 flex flex-wrap items-end gap-3"><div className="min-w-52 flex-1"><Field label="Paid? Enter the UPI reference number"><input name="reference" className="field" required maxLength={40} /></Field></div><Submit className="btn">I have paid</Submit></ActionForm>
      </div>
    </div>
  );
}

export default async function ClientPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ paid?: string }> }) {
  const { token } = await params;
  const found = leadByToken(token);
  if (!found) notFound();
  // Back from Razorpay: ask it right away, so the client sees the bill as paid.
  if ((await searchParams).paid) {
    const waiting = leadProject(found.id);
    if (waiting) await syncPayments(waiting.id);
  }
  const lead = leadByToken(token)!;
  const project = leadProject(lead.id);
  const service = findService(project?.service ?? lead.service);
  const bills = project ? projectBills(project.id) : [];
  const due = bills.filter((b) => b.status === "due");
  const paid = bills.filter((b) => b.status === "paid").reverse();
  const tasks = project ? projectTasks(project.id) : [];
  const tickets = leadTickets(lead.id);
  const live = project?.status === "live";
  const [first] = startupHalves(service?.startup ?? 0);
  const ready = lead.status === "quoted" && service;

  const title = live ? `${lead.business} is open.` : project?.status === "cancelled" ? "This project is closed." : project?.advance_at ? "We are building it." : project ? "One step before we start." : ready ? `A quote for ${lead.business}` : lead.status === "lost" ? "This quote is closed." : "Your quote is on its way.";
  const steps: [string, boolean][] = project ? [["You said yes", true], ["First half paid", Boolean(project.advance_at)], ...tasks.map((t): [string, boolean] => [t.title, t.status === "approved"]), ["Handed over to you", Boolean(project.handover_at)]] : [];

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5"><span className="flex items-center gap-2.5 text-lg font-semibold tracking-tight"><Logo /> FreeLanZZers</span><ThemeToggle /></header>
      <main className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid items-end gap-10 border-b-8 border-border pt-8 md:grid-cols-[1fr_260px]">
          <div className="pb-10"><h1 className="text-balance text-5xl font-medium leading-none tracking-[-.05em] sm:text-7xl">{title}</h1>{service && <p className="mt-5 text-xl text-muted-foreground">{service.title}. {service.short}</p>}</div>
          {service && <div className="mx-auto w-full max-w-[240px]"><Turntable slug={service.slug} eager /></div>}
        </div>

        <div className="grid items-start gap-12 pt-12 lg:grid-cols-[1fr_380px]">
          <div className="min-w-0 space-y-14">
            {ready && !project && (
              <section>
                <h2 className="mb-5 text-3xl font-medium tracking-[-.03em] sm:text-4xl">Say yes</h2>
                <p className="max-w-xl text-lg">You pay {inr(first)} to begin and {inr(service.startup - first)} after we hand it over and 10 live transactions have gone through. The monthly bill of {inr(service.monthly)} starts a month after handover.</p>
                <ActionForm action={acceptAction} hidden={{ token }} className="mt-6"><label className="mb-5 flex gap-3"><input type="checkbox" name="agree" required className="mt-1.5 h-4 w-4 accent-[#3b7393]" />I decide for {lead.business}, and I agree to these prices.</label><Submit className="cta">Yes, let us start</Submit></ActionForm>
                <ActionForm action={declineAction} hidden={{ token }} className="mt-4"><Submit className="cursor-pointer text-[15px] text-muted-foreground underline underline-offset-4" confirm="Close this quote? We will not send you more reminders.">This is not for me</Submit></ActionForm>
              </section>
            )}
            {due.length > 0 && (
              <section>
                <h2 className="mb-5 text-3xl font-medium tracking-[-.03em] sm:text-4xl">To pay</h2>
                <ul className="space-y-4">{due.map((b) => (
                  <li key={b.id} className="panel">
                    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xl font-medium">{billName(b)}</p><p className="mt-0.5 text-muted-foreground">Due {day(b.due_at)}{b.gst ? `, includes ${inr(b.gst)} GST` : ""}</p></div><p className="text-2xl font-medium tabular-nums">{inr(billTotal(b))}</p></div>
                    <PayBill bill={b} token={token} business={lead.business} />
                  </li>
                ))}</ul>
              </section>
            )}
            {project && project.status !== "cancelled" && (
              <section>
                <h2 className="mb-5 text-3xl font-medium tracking-[-.03em] sm:text-4xl">Progress</h2>
                <ol className="divide-y divide-border border-y border-border">{steps.map(([name, done]) => <li key={name} className="flex items-center justify-between gap-4 py-4 text-lg"><span className={done ? "" : "text-muted-foreground"}>{name}</span><Tag is={done ? "done" : "off"} text={done ? "Done" : "Next"} /></li>)}</ol>
              </section>
            )}
            <section>
              <h2 className="mb-5 text-3xl font-medium tracking-[-.03em] sm:text-4xl">Ask us anything</h2>
              <ActionForm action={questionAction} hidden={{ token }} className="space-y-3"><textarea name="question" className="field" rows={3} required minLength={5} maxLength={1500} aria-label="Your question" /><Submit>Send question</Submit></ActionForm>
              {tickets.length > 0 && <ul className="mt-8 space-y-6">{tickets.map((t) => <li key={t.id} className="border-t border-border pt-5"><p className="whitespace-pre-wrap break-words font-medium">{t.question}</p><p className="mt-2 whitespace-pre-wrap break-words text-muted-foreground">{t.answer || "We are looking into it."}</p></li>)}</ul>}
            </section>
          </div>
          <aside className="space-y-8 lg:sticky lg:top-8">
            {service && <Bill title={lead.business} lines={[{ label: "Start-up amount", note: "Once, covers first 12 months", amount: project?.startup ?? service.startup }, { label: "Monthly bill × 12", note: `${inr(project?.monthly ?? service.monthly)} a month`, amount: (project?.monthly ?? service.monthly) * 12 }]} total={{ label: "First year", amount: yearOne(project ?? service) }} foot="Prices exclude GST. Hardware, payment-gateway fees, WhatsApp API charges and domain renewal at actual cost." />}
            {paid.length > 0 && <div><h2 className="mb-3 text-xl font-medium">Paid</h2><ul className="space-y-2.5">{paid.map((b) => <li key={b.id} className="flex justify-between gap-4 text-[15px]"><span>{billName(b)}<span className="block text-sm text-muted-foreground">{day(b.paid_at!)}</span></span><span className="tabular-nums">{inr(billTotal(b))}</span></li>)}</ul>{setting("gstin", "") && <p className="mt-3 text-sm text-muted-foreground">GST number {setting("gstin", "")}</p>}</div>}
          </aside>
        </div>
      </main>
    </div>
  );
}
