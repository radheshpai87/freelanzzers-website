import { addMonths, DAY } from "@/lib/rules";
import { all, count, get, run, setting } from "./db";
import { addBill, billName, billTotal, findInvoice, hqTodo, listProjects, payInvoice, tellClient, type Invoice } from "./store";
import { inr } from "@/lib/catalog";
import { publicUrl } from "@/lib/site";

export const payOnline = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
export const companyUpi = () => setting("company-upi", "");
export const upiLink = (upi: string, name: string, amount: number, note: string) =>
  `upi://pay?${new URLSearchParams({ pa: upi, pn: name, am: String(amount), cu: "INR", tn: note }).toString().replace(/\+/g, "%20")}`;

/* Making and chasing bills ------------------------------------------------- */

const REMIND_AFTER = [10, 4, 1];

/** Creates every bill that has become due. Calling it again changes nothing. */
export function makeBills(now = Date.now()) {
  for (const p of listProjects()) {
    if (p.status === "building" && !p.advance_at) addBill(p, "advance", 1, now + 3 * DAY, now);
    if (!p.handover_at || p.status !== "live") continue;
    if (p.advance_at && !p.final_at) addBill(p, "final", 1, now + 7 * DAY, now);
    let n = Math.max(p.months_paid, count("SELECT MAX(n) AS n FROM invoices WHERE project_id = ? AND kind = 'month'", p.id));
    // Three unpaid months is a conversation, not another bill.
    while (addMonths(p.handover_at, n + 1) <= now && count("SELECT COUNT(*) AS n FROM invoices WHERE project_id = ? AND kind = 'month' AND status = 'due'", p.id) < 3)
      addBill(p, "month", ++n, now + 7 * DAY, now);
  }
}

export function chaseBills(now = Date.now()) {
  for (const b of all<Invoice & { lead_id: string; business: string }>("SELECT i.*, p.lead_id, p.business FROM invoices i JOIN projects p ON p.id = i.project_id WHERE i.status = 'due' AND i.claim = '' AND i.due_at < ?", now - DAY)) {
    const late = Math.floor((now - b.due_at) / DAY);
    if (late >= 14) {
      hqTodo(`late:${b.id}`, `Call ${b.business} about ${inr(billTotal(b))}`, `${billName(b)} is ${late} days late, and the reminders did not help.`);
      continue;
    }
    // Something about this bill is still waiting to go out, so another reminder would only pile up.
    if (get("SELECT 1 FROM messages WHERE ref = ? AND status = 'waiting'", b.id)) continue;
    const step = REMIND_AFTER.find((d) => late >= d);
    if (step) tellClient(b.lead_id, `remind:${b.id}:${step}`, b.id, `Reminder: ${billName(b).toLowerCase()}`, `a small reminder that ${inr(billTotal(b))} (${billName(b).toLowerCase()}) is still open. If you have paid already, tell us on your page.`);
  }
}

/* Razorpay ----------------------------------------------------------------- */

interface PaymentLink { id: string; short_url: string; status: string; amount_paid: number; reference_id: string }

async function razorpay(method: "GET" | "POST", path: string, body?: unknown): Promise<PaymentLink> {
  const response = await fetch(`https://api.razorpay.com/v1/payment_links${path}`, {
    method,
    headers: { "content-type": "application/json", authorization: `Basic ${Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64")}` },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Razorpay answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
  return response.json();
}

const making = new Map<string, Promise<string>>();
/** The page where a client pays one bill. Two quick taps get the same link. */
export function payLink(bill: Invoice, clientPage: string): Promise<string> {
  if (bill.link_open && bill.link_url) return Promise.resolve(bill.link_url);
  const busy = making.get(bill.id);
  if (busy) return busy;
  const work = (async () => {
    run("UPDATE invoices SET tries = tries + 1 WHERE id = ?", bill.id);
    const link = await razorpay("POST", "", {
      amount: billTotal(bill) * 100, currency: "INR", accept_partial: false,
      reference_id: `${bill.id}-${bill.tries + 1}`, description: `FreeLanZZers: ${billName(bill)}`,
      notify: { sms: false, email: false }, reminder_enable: false,
      callback_url: publicUrl(`${clientPage}?paid=1`), callback_method: "get",
    });
    run("UPDATE invoices SET link_id = ?, link_url = ?, link_open = 1 WHERE id = ?", link.id, link.short_url, bill.id);
    return link.short_url;
  })().finally(() => making.delete(bill.id));
  making.set(bill.id, work);
  return work;
}

/** Records a paid link. Safe to call many times for the same payment. */
export function settle(link: PaymentLink) {
  const bill = findInvoice(String(link.reference_id ?? "").slice(0, 36));
  if (!bill || link.status !== "paid") return;
  const reference = `Razorpay ${link.id}`;
  if (link.amount_paid < billTotal(bill) * 100)
    return void hqTodo(`short:${link.id}`, `Check a payment for ${billName(bill).toLowerCase()}`, `Razorpay received ${inr(link.amount_paid / 100)}, but the bill is ${inr(billTotal(bill))}. Link ${link.id}.`);
  if (bill.status === "due") payInvoice("Razorpay", bill.id, reference);
  else if (bill.reference !== reference)
    hqTodo(`twice:${link.id}`, `Refund ${inr(link.amount_paid / 100)}?`, `Someone paid a bill that was already ${bill.status === "paid" ? "paid" : "cancelled"}. Check link ${link.id} in Razorpay.`);
  run("UPDATE invoices SET link_open = 0 WHERE id = ? AND link_id = ?", bill.id, link.id);
}

/** Asks Razorpay about open links, so a payment is never missed even if its message to us got lost. */
export async function syncPayments(projectId?: string) {
  if (!payOnline()) return;
  const open = all<Invoice>(`SELECT * FROM invoices WHERE link_open = 1 ${projectId ? "AND project_id = ?" : ""} ORDER BY checked_at LIMIT 20`, ...(projectId ? [projectId] : []));
  for (const bill of open) {
    run("UPDATE invoices SET checked_at = ? WHERE id = ?", Date.now(), bill.id);
    try {
      let link = await razorpay("GET", `/${bill.link_id}`);
      // Paid some other way or cancelled by us: close the link so nobody pays it again.
      if (link.status === "created" && bill.status !== "due") link = await razorpay("POST", `/${bill.link_id}/cancel`);
      settle(link);
      if (link.status === "cancelled" || link.status === "expired") run("UPDATE invoices SET link_open = 0 WHERE id = ?", bill.id);
    } catch (error) {
      console.error("[billing]", error instanceof Error ? error.message : error);
    }
  }
}
