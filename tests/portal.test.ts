import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

process.env.DATA_DIR = ":memory:";
delete process.env.ANTHROPIC_API_KEY;

import { SERVICES, yearOne } from "@/lib/catalog";
import { commissionHalves, DAY, quarterStart, split, tierFor } from "@/lib/rules";
import { all, db, get, run } from "@/lib/server/db";
import { decide, modeOf, AGENTS, pendingActions, runAgents, setMode } from "@/lib/server/agents";
import * as s from "@/lib/server/store";

const person = (role: s.Role, name: string, extra: Partial<s.User> = {}) => {
  const u = { status: "active", upi: "x@upi", pan_ok: 1, skills: '["React","Node.js","Testing","Database"]', ...extra };
  const userId = s.id();
  run("INSERT INTO users (id, role, name, email, password, status, upi, pan_ok, skills, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)", userId, role, name, `${userId}@x.in`, "x", u.status, u.upi, u.pan_ok, u.skills, Date.now());
  return userId;
};
let phone = 9000000000;
const lead = (scoutId: string | null, at?: number, contact = String(++phone)) => s.addLead("t", { scoutId, source: "scout", business: "Shop", contact, city: "Kannur", service: "pos" }, at);
const deal = (scoutId: string | null, at?: number, startup = 10000) => s.winLead("t", lead(scoutId, at), { service: "pos", startup, monthly: 899 }, at);
const finishWork = (projectId: string, dev: string) => {
  s.addTasks("t", projectId, [{ title: "Build", brief: "b", skill: "React", pay: 4000, days: 3 }]);
  const task = s.projectTasks(projectId)[0];
  s.takeTask("t", task.id, dev);
  s.submitTask(dev, task.id, { link: "https://github.com/a/b/pull/1", note: "Everything in the brief is built and tested", checks: s.CHECKS });
  return task.id;
};

beforeEach(() => { for (const t of ["identities", "github", "messages", "tickets", "invoices", "actions", "notices", "ledger", "payouts", "tasks", "projects", "leads", "sessions", "resets", "users", "settings", "log"]) db().exec(`DELETE FROM ${t}`); });

test("prices match the brochure's year-1 totals", () => {
  assert.deepEqual(SERVICES.map(yearOne), [20788, 39588, 26388, 27588, 17188, 27588]);
});

test("tiers, halves, splits and quarters", () => {
  assert.deepEqual([1, 3, 4, 8, 9, 20].map((n) => tierFor(n).commission), [8, 8, 10, 10, 12, 12]);
  assert.deepEqual(commissionHalves(10010, 8), [400, 401]);
  assert.equal(split(4001, [25, 45, 30]).reduce((a, b) => a + b), 4001);
  // 1 April 00:30 in India is still 31 March in UTC.
  assert.equal(quarterStart(Date.UTC(2026, 2, 31, 19, 0)), Date.UTC(2026, 2, 31, 18, 30));
});

test("the first scout to log a business keeps it for 90 days", () => {
  const [a, b] = [person("scout", "A"), person("scout", "B")];
  const now = Date.now();
  lead(a, now - 80 * DAY, "+91 98450 12345");
  assert.throws(() => lead(b, now, "09845012345"), /already logged/);
  assert.throws(() => lead(a, now, "9845012345"), /already logged/);
  lead(a, now - 100 * DAY, "9845099999");
  assert.ok(lead(b, now, "9845099999"));
});

test("commission is paid in halves, with a monthly share for six months", () => {
  const [scout, dev] = [person("scout", "A"), person("dev", "D")];
  const p = deal(scout);
  assert.equal(s.balance(scout), 0);
  s.projectStep("t", p, "advance");
  assert.equal(s.balance(scout), 400);
  assert.throws(() => s.projectStep("t", p, "advance"));
  s.projectStep("t", p, "final");
  assert.equal(s.balance(scout), 400);
  assert.throws(() => s.projectStep("t", p, "handover"), /Plan and finish/);
  s.reviewTask("t", finishWork(p, dev), true, "");
  s.projectStep("t", p, "handover");
  assert.equal(s.balance(scout), 800);
  for (let i = 0; i < 8; i++) s.projectStep("t", p, "month");
  assert.equal(s.balance(scout), 800 + 6 * 18);
});

test("a refund within 30 days takes the commission back, later it does not", () => {
  const [scout, dev] = [person("scout", "A"), person("dev", "D")];
  const now = Date.now();
  for (const [days, expected] of [[10, 0], [31, 800]] as const) {
    run("DELETE FROM ledger");
    const p = deal(scout);
    s.projectStep("t", p, "advance"); s.projectStep("t", p, "final");
    s.reviewTask("t", finishWork(p, dev), true, "");
    s.projectStep("t", p, "handover");
    s.projectStep("t", p, "cancel", now + days * DAY);
    assert.equal(s.balance(scout), expected);
    assert.equal(s.balance(dev), 4000, "approved work stays paid");
  }
});

test("a lead that closes after 90 days earns no commission", () => {
  const scout = person("scout", "A");
  const l = lead(scout, Date.now() - 91 * DAY);
  assert.equal(s.findProject(s.winLead("t", l, { service: "pos", startup: 10000, monthly: 899 }))!.scout_id, null);
});

test("the rate goes up with the fourth deal of the quarter", () => {
  const scout = person("scout", "A");
  assert.deepEqual([1, 2, 3, 4].map(() => { const p = deal(scout); s.projectStep("t", p, "advance"); return s.findProject(p)!.scout_percent; }), [8, 8, 8, 10]);
  const other = person("scout", "B");
  for (let i = 0; i < 5; i++) deal(other);
  assert.equal(s.findProject(deal(other))!.scout_percent, 8, "deals without an advance do not count");
});

test("work cannot go over the developer pool, be taken before the advance, or be taken twice", () => {
  const [d1, d2] = [person("dev", "D1"), person("dev", "D2")];
  const p = deal(null);
  assert.throws(() => s.addTasks("t", p, [{ title: "x", brief: "", skill: "React", pay: 4001, days: 1 }]), /goes over/);
  s.addTasks("t", p, [{ title: "x", brief: "", skill: "React", pay: 4000, days: 1 }]);
  const task = s.projectTasks(p)[0];
  assert.equal(s.openWork().length, 0);
  assert.throws(() => s.takeTask("t", task.id, d1));
  s.projectStep("t", p, "advance");
  s.takeTask("t", task.id, d1);
  assert.throws(() => s.takeTask("t", task.id, d2), /just took/);
  assert.throws(() => s.submitTask(d2, task.id, { link: "https://a.in/x", note: "", checks: [] }));
  assert.throws(() => s.submitTask(d1, task.id, { link: "javascript:alert(1)", note: "", checks: [] }));
});

test("payouts need a UPI, a PAN check and ₹500, and only happen once", () => {
  const dev = person("dev", "D", { pan_ok: 0 });
  const p = deal(null);
  s.projectStep("t", p, "advance");
  s.reviewTask("t", finishWork(p, dev), true, "");
  assert.throws(() => s.requestPayout("t", dev), /PAN/);
  s.setPanChecked("t", dev, true);
  const payout = s.requestPayout("t", dev);
  assert.throws(() => s.requestPayout("t", dev), /already on its way/);
  assert.throws(() => s.markPaid("t", payout, "UTR123456"), /Approve/);
  s.decidePayout("t", payout, false);
  assert.equal(s.balance(dev), 4000, "a declined payout returns the money");
  const again = s.requestPayout("t", dev);
  s.decidePayout("t", again, true);
  s.markPaid("t", again, "UTR123456");
  assert.throws(() => s.markPaid("t", again, "UTR123456"));
  assert.deepEqual([s.balance(dev), s.paidTotal(dev)], [0, 4000]);
});

test("scout payouts take off TDS", () => {
  const scout = person("scout", "A");
  s.projectStep("t", deal(scout, undefined, 20000), "advance");
  const { gross, tds, net } = s.findPayout(s.requestPayout("t", scout))!;
  assert.deepEqual([gross, tds, net], [800, 16, 784]);
});

test("agents carry a lead from enquiry to payout, and stop at the three locked steps", async () => {
  const [scout, dev] = [person("scout", "Asha"), person("dev", "Dev")];
  const l = lead(scout);
  await runAgents();
  assert.equal(s.findLead(l)!.status, "quoted");
  assert.match(s.findLead(l)!.quote, /₹10,000/);
  const p = s.winLead("t", l, { service: "pos", startup: 10000, monthly: 899 });
  s.projectStep("t", p, "advance");
  await runAgents();
  const plan = pendingActions().find((a) => a.kind === "plan")!;
  decide("HQ", plan.id, true);
  const tasks = s.projectTasks(p);
  assert.equal(tasks.reduce((n, t) => n + t.pay, 0), 4000);
  const taskId = tasks[1].id;
  s.takeTask("t", taskId, dev);
  s.submitTask(dev, taskId, { link: "https://github.com/a/b/pull/1", note: "Imported the products and checked totals", checks: s.CHECKS });
  await runAgents();
  const review = pendingActions().find((a) => a.kind === "review")!;
  assert.equal(s.balance(dev), 0, "no pay before a person approves");
  decide("HQ", review.id, true);
  assert.equal(s.balance(dev), tasks[1].pay);
  await runAgents();
  const pay = pendingActions().find((a) => a.kind === "payout")!;
  decide("HQ", pay.id, true);
  assert.equal(s.findPayout(pay.ref)!.status, "approved");
  await runAgents();
  assert.equal(all("SELECT * FROM actions WHERE kind = 'triage'").length, 1, "nothing is suggested twice");
});

test("locked agents cannot be switched to automatic", () => {
  for (const key of ["qa", "payouts", "welcome"]) assert.throws(() => setMode("t", key, "auto"));
  run("INSERT INTO settings VALUES ('agent-payouts', 'auto')");
  assert.equal(modeOf(AGENTS.find((a) => a.key === "payouts")!), "ask");
});

test("suggestions disappear when someone handles them by hand", async () => {
  setMode("t", "posts", "off");
  const dev = person("dev", "New", { status: "pending" });
  await runAgents();
  assert.equal(pendingActions().length, 1);
  s.setUserStatus("t", dev, "active");
  assert.equal(pendingActions().length, 0);
});

test("junk is not quoted", async () => {
  const l = s.addLead("t", { source: "audit", business: "test test", contact: "9999999999" });
  await runAgents();
  assert.equal(s.findLead(l)!.status, "new");
  assert.ok(get("SELECT 1 FROM leads WHERE id = ? AND score = 5", l));
});

test("the short sign-up is enough: nobody is turned down for details they can add later", async () => {
  for (const [role, name] of [["scout", "Quick Scout"], ["dev", "Quick Dev"]] as const) {
    const userId = person(role, name, { status: "pending", skills: "[]" });
    run("UPDATE users SET phone = '9845012345' WHERE id = ?", userId);
  }
  await runAgents();
  const titles = pendingActions().map((a) => a.title);
  assert.ok(titles.includes("Accept Quick Scout as a scout"));
  assert.ok(titles.includes("Accept Quick Dev as a developer"));
});
