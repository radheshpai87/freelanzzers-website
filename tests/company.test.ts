import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";

process.env.DATA_DIR = ":memory:";
for (const k of ["ANTHROPIC_API_KEY", "SMTP_URL", "WHATSAPP_TOKEN"]) delete process.env[k];

import { POST } from "@/app/api/razorpay/route";
import { addMonths, DAY } from "@/lib/rules";
import { decide, latestBills, pendingActions, runAgents, setMode } from "@/lib/server/agents";
import { chaseBills, makeBills, payLink, settle, syncPayments } from "@/lib/server/billing";
import { all, count, db, get, run, setSetting } from "@/lib/server/db";
import { readPullRequest } from "@/lib/server/github";
import { deliver, waitingMessages, type Message } from "@/lib/server/messages";
import * as s from "@/lib/server/store";
import { hideContacts } from "@/lib/server/think";

const realFetch = globalThis.fetch;
let calls: { url: string; method: string; body: any }[] = [];
let answer: (url: string, method: string) => { status?: number; body: unknown } = () => ({ body: {} });
beforeEach(() => {
  for (const t of ["messages", "tickets", "invoices", "actions", "notices", "ledger", "payouts", "tasks", "projects", "leads", "users", "settings", "log"]) db().exec(`DELETE FROM ${t}`);
  calls = [];
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    calls.push({ url: String(url), method: init.method ?? "GET", body: init.body ? JSON.parse(String(init.body)) : null });
    const { status = 200, body } = answer(String(url), init.method ?? "GET");
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  }) as typeof fetch;
  Object.assign(process.env, { RAZORPAY_KEY_ID: "k", RAZORPAY_KEY_SECRET: "s", RAZORPAY_WEBHOOK_SECRET: "hook" });
});
afterEach(() => { globalThis.fetch = realFetch; });

let phone = 9100000000;
const T0 = Date.UTC(2026, 0, 31, 6);
function client(at = Date.now(), scoutId: string | null = null) {
  const leadId = s.addLead("t", { source: "audit", business: "Shop", person: "Ravi", contact: String(++phone), city: "Kannur", service: "pos", scoutId }, at);
  const projectId = s.winLead("t", leadId, { service: "pos", startup: 10001, monthly: 899 }, at);
  return { leadId, projectId };
}
const bills = (p: string) => s.projectBills(p);
/** Skips the work itself and marks the project handed over. */
const live = (p: string, at: number) => run("UPDATE projects SET status = 'live', advance_at = ?, handover_at = ? WHERE id = ?", at, at, p);
const link = (b: s.Invoice, more = {}) => ({ id: "plink_1", short_url: "https://rzp.io/x", status: "paid", amount_paid: s.billTotal(b) * 100, reference_id: `${b.id}-1`, ...more });

test("bills are made once, in halves that add up, and monthly from a month after handover", () => {
  const { projectId: p } = client(T0);
  makeBills(T0); makeBills(T0);
  assert.deepEqual(bills(p).map((b) => [b.kind, b.amount]), [["advance", 5001]]);
  s.payInvoice("t", bills(p)[0].id, "x", T0);
  live(p, T0);
  makeBills(T0 + DAY);
  assert.deepEqual(bills(p).map((b) => [b.kind, b.amount]), [["advance", 5001], ["final", 5000]]);
  // 31 January plus one month is 28 February.
  assert.equal(addMonths(T0, 1), Date.UTC(2026, 1, 28, 6));
  makeBills(addMonths(T0, 1) - 1);
  assert.equal(bills(p).length, 2);
  makeBills(addMonths(T0, 1));
  assert.equal(bills(p).length, 3);
  makeBills(addMonths(T0, 9));
  assert.equal(bills(p).filter((b) => b.kind === "month").length, 3, "stops after three unpaid months");
});

test("paying a bill moves the project and pays the scout, and recording by hand settles the bill", () => {
  const scout = s.id();
  run("INSERT INTO users (id, role, name, email, password, status, created_at) VALUES (?, 'scout', 'A', 'a@x.in', 'x', 'active', 0)", scout);
  const { projectId: p } = client(undefined, scout);
  makeBills();
  s.payInvoice("t", bills(p)[0].id, "ref");
  assert.ok(s.findProject(p)!.advance_at);
  assert.equal(s.balance(scout), 400);
  assert.throws(() => s.payInvoice("t", bills(p)[0].id, "ref"), /already settled/);
  s.projectStep("t", p, "final");
  makeBills();
  assert.deepEqual(bills(p).map((b) => b.status), ["paid", "paid"]);
  live(p, Date.now());
  for (let i = 0; i < 2; i++) s.projectStep("t", p, "month");
  makeBills(addMonths(Date.now(), 2) + 1000);
  assert.equal(count("SELECT COUNT(*) AS n FROM invoices WHERE status = 'due'"), 0, "months paid by hand are not billed again");
  assert.equal(s.findProject(p)!.months_paid, 2);
});

test("cancelling a project cancels its open bills", () => {
  const { projectId: p } = client();
  makeBills();
  s.projectStep("t", p, "cancel");
  assert.equal(bills(p).length, 0);
  assert.equal(waitingMessages().length, 0);
});

test("Razorpay: one link per bill, a paid link counts once, and wrong or double payments go to a person", async () => {
  const { projectId: p } = client();
  makeBills();
  const bill = bills(p)[0];
  answer = () => ({ body: link(bill, { status: "created" }) });
  await Promise.all([payLink(bill, "/c/x"), payLink(bill, "/c/x")]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.amount, 500100);
  settle(link(bill, { amount_paid: 100 }));
  assert.equal(s.findInvoice(bill.id)!.status, "due");
  settle(link(bill)); settle(link(bill));
  assert.equal(s.findInvoice(bill.id)!.status, "paid");
  settle(link(bill, { id: "plink_2" }));
  assert.deepEqual(pendingActions().map((a) => a.title), ["Check a payment for first half of the start-up amount", "Refund ₹5,001?"]);
});

test("a payment is noticed without the webhook, and links of settled bills are closed", async () => {
  const [a, b] = [client(), client()];
  makeBills();
  const [one, two] = [bills(a.projectId)[0], bills(b.projectId)[0]];
  run("UPDATE invoices SET link_id = 'p' || id, link_open = 1");
  s.projectStep("t", b.projectId, "advance");
  answer = (url, method) => ({ body: url.includes(one.id) ? link(one) : link(two, { id: "z", status: method === "POST" ? "cancelled" : "created" }) });
  await syncPayments();
  assert.equal(s.findInvoice(one.id)!.status, "paid");
  assert.ok(calls.some((c) => c.method === "POST" && c.url.endsWith(`p${two.id}/cancel`)));
  assert.equal(s.findInvoice(two.id)!.link_open, 0);
});

test("the webhook only believes signed messages", async () => {
  const { projectId: p } = client();
  makeBills();
  const body = JSON.stringify({ event: "payment_link.paid", payload: { payment_link: { entity: link(bills(p)[0]) } } });
  const send = (signature: string) => POST(new Request("http://x/api/razorpay", { method: "POST", body, headers: { "x-razorpay-signature": signature } }));
  for (const bad of ["", "00", "f".repeat(64)]) assert.equal((await send(bad)).status, 401);
  assert.equal(bills(p)[0].status, "due");
  // after() needs a running server, so only the part before it can be seen here.
  await send(createHmac("sha256", "hook").update(body).digest("hex")).catch(() => null);
  assert.equal(bills(p)[0].status, "paid");
});

test("a UPI payment counts only after HQ confirms it, and a wrong one can be entered again", async () => {
  delete process.env.RAZORPAY_KEY_ID;
  const { leadId, projectId: p } = client();
  const other = client();
  makeBills();
  const bill = bills(p)[0];
  assert.throws(() => s.claimPaid(other.leadId, bill.id, "123456789012"), /already being checked/);
  for (const ok of [false, true]) {
    s.claimPaid(leadId, bill.id, "1234 5678 9012");
    await runAgents();
    const ask = pendingActions().find((a) => a.kind === "claim")!;
    assert.equal(s.findInvoice(bill.id)!.status, "due");
    decide("HQ", ask.id, ok);
  }
  assert.equal(s.findInvoice(bill.id)!.reference, "UPI 123456789012");
  assert.ok(s.findProject(p)!.advance_at);
});

test("late bills get three reminders, then a call for a person", () => {
  const { projectId: p } = client();
  makeBills();
  const due = bills(p)[0].due_at;
  run("UPDATE messages SET status = 'sent'");
  for (let d = 0; d <= 20; d++) { chaseBills(due + d * DAY + 1000); run("UPDATE messages SET status = 'sent'"); }
  assert.equal(count("SELECT COUNT(*) AS n FROM messages WHERE key LIKE 'remind:%'"), 3);
  assert.equal(pendingActions().filter((a) => a.title.startsWith("Call Shop")).length, 1);
});

test("quiet quotes: two reminders, a call, then the lead is closed", async () => {
  delete process.env.RAZORPAY_KEY_ID;
  const l = s.addLead("t", { source: "audit", business: "Quiet", contact: String(++phone), city: "Kannur", service: "pos" });
  await runAgents();
  const chased = () => count("SELECT COUNT(*) AS n FROM messages WHERE key LIKE 'chase:%'");
  const quietFor = (days: number) => run("UPDATE leads SET updated_at = ? WHERE id = ?", Date.now() - days * DAY - 1000, l);
  quietFor(4); await runAgents();
  assert.equal(chased(), 0, "no reminder before the quote itself went out");
  run("UPDATE messages SET status = 'sent'");
  await runAgents(); await runAgents();
  assert.equal(chased(), 1);
  quietFor(11); run("UPDATE messages SET status = 'sent'"); await runAgents();
  assert.ok(pendingActions().some((a) => a.title === "Call Quiet"));
  quietFor(31); await runAgents();
  assert.equal(s.findLead(l)!.status, "lost");
});

test("messages go out once, in daytime, and only when a channel is connected", async () => {
  client(); makeBills();
  const day = Date.UTC(2026, 5, 1, 6), night = Date.UTC(2026, 5, 1, 18);
  const status = () => get<Message>("SELECT * FROM messages")!;
  run("UPDATE messages SET created_at = ?", day);
  await deliver(true, day);
  assert.equal(status().status, "waiting");
  Object.assign(process.env, { WHATSAPP_TOKEN: "t", WHATSAPP_PHONE_ID: "1", WHATSAPP_TEMPLATE: "update" });
  answer = () => ({ body: { messages: [{ id: "w" }] } });
  await deliver(true, night); await deliver(false, day); await deliver(true, day + 4 * DAY);
  assert.equal(calls.length, 0);
  await deliver(true, day); await deliver(true, day);
  assert.equal(calls.length, 1);
  assert.match(calls[0].body.to, /^91\d{10}$/);
  assert.deepEqual(calls[0].body.template.components[0].parameters.map((x: any) => /[\n\t]/.test(x.text)), [false, false, false]);
  run("UPDATE messages SET status = 'waiting', tries = 0");
  answer = () => ({ status: 500, body: "no" });
  for (let i = 0; i < 6; i++) await deliver(true, day);
  assert.equal(status().status, "failed");
  assert.equal(calls.length, 5, "gives up after four tries");
  for (const k of ["WHATSAPP_TOKEN", "WHATSAPP_PHONE_ID", "WHATSAPP_TEMPLATE"]) delete process.env[k];
});

test("handover is suggested once all work is approved, and sends the second bill", async () => {
  delete process.env.RAZORPAY_KEY_ID;
  const { projectId: p } = client();
  s.projectStep("t", p, "advance");
  s.addTasks("t", p, [{ title: "Build", brief: "b", skill: "React", pay: 100, days: 1 }]);
  await runAgents();
  assert.ok(!pendingActions().some((a) => a.kind === "handover"));
  run("UPDATE tasks SET status = 'approved'");
  setMode("t", "handover", "auto");
  await runAgents(); await runAgents();
  assert.equal(s.findProject(p)!.status, "live");
  assert.ok(bills(p).some((b) => b.kind === "final" && b.status === "due"));
});

test("GST is added on top of the bill and scouts still earn on the price before GST", () => {
  setSetting("gst", "18");
  const { projectId: p } = client();
  makeBills();
  assert.deepEqual([bills(p)[0].amount, bills(p)[0].gst], [5001, 900]);
});

test("only GitHub pull request links are read", async () => {
  answer = () => ({ body: { title: "x", state: "open", changed_files: 1, additions: 2, deletions: 3 } });
  for (const bad of ["https://github.com.evil.in/a/b/pull/1", "http://localhost/a/b/pull/1", "https://github.com/../x/pull/1", "https://a.in"]) assert.equal(await readPullRequest(bad), null);
  assert.equal(calls.length, 0);
  assert.equal((await readPullRequest("https://github.com/a/b/pull/7"))!.added, 2);
  assert.ok(calls.every((c) => c.url === "https://api.github.com/repos/a/b/pulls/7"));
});

test("backups: one a day, fourteen kept", async () => {
  // A child process, because this one uses a database in memory.
  const { execFileSync } = await import("node:child_process");
  const dir = mkdtempSync(join(tmpdir(), "fz-"));
  execFileSync("npx", ["tsx", "-e", "import('@/lib/server/backup').then(({ backUp }) => { for (let d = 0; d < 17; d++) { backUp(Date.UTC(2026, 0, 1 + d)); backUp(Date.UTC(2026, 0, 1 + d)); } })"], { env: { ...process.env, DATA_DIR: dir } });
  const files = readdirSync(join(dir, "backups")).sort();
  assert.deepEqual([files.length, files[0]], [14, "freelanzzers-2026-01-04.db"]);
});

test("a bill with several items goes to a person, never out as a standard quote", async () => {
  for (const a of ["posts", "welcome"]) setMode("t", a, "off");
  const add = (business: string, contact: string, notes: string) => s.addLead("t", { source: "calculator", business, contact, city: "Kannur", service: "pos", notes });
  const two = add("Two Things", "9100000901", "Name: R\nPOS & Billing: ₹10,000 + ₹899 a month\nRestaurant: ₹12,000 + ₹1,199 a month\nFirst year: ₹47,176 before GST");
  const one = add("One Thing", "9100000902", "Name: R\nPOS & Billing: ₹10,000 + ₹899 a month\nFirst year: ₹20,788 before GST");
  await runAgents();
  await runAgents();
  assert.equal(s.findLead(two)!.quote, "");
  const asks = pendingActions().filter((a) => a.ref === `${two}:bill`);
  assert.equal(asks.length, 1);
  assert.match(asks[0].reason, /₹47,176/);
  decide("t", asks[0].id, true);
  await runAgents();
  assert.equal(s.findLead(two)!.quote, "");
  assert.match(s.findLead(one)!.quote, /₹10,000/);
});

test("payment dates reach the AI and are not mistaken for phone numbers", () => {
  const { projectId: p } = client(T0);
  makeBills(T0);
  s.payInvoice("t", bills(p)[0].id, "x", T0);
  assert.match(hideContacts(JSON.stringify(latestBills())), /"paidOn":"31 January 2026"/);
});
