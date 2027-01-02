import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

process.env.DATA_DIR = ":memory:";
for (const k of ["ANTHROPIC_API_KEY", "GROQ_API_KEY", "GEMINI_API_KEY", "SMTP_URL", "WHATSAPP_TOKEN", "RAZORPAY_KEY_ID"]) delete process.env[k];

import { SERVICES } from "@/lib/catalog";
import { DAY } from "@/lib/rules";
import { AGENTS, agentViews, autopilot, care, decide, lessons, modeOf, modesOf, paused, pendingActions, posts, praise, readyPosts, runAgents, setAll, setMode, setPaused, updates, winLoss, weekOf, type AgentInfo, garbled } from "@/lib/server/agents";
import { topThree } from "@/lib/server/briefing";
import { all, count, db, run, setSetting } from "@/lib/server/db";
import * as s from "@/lib/server/store";

beforeEach(() => { for (const t of ["ai_usage", "messages", "tickets", "invoices", "actions", "notices", "ledger", "payouts", "tasks", "projects", "leads", "users", "settings", "log"]) db().exec(`DELETE FROM ${t}`); });

const agent = (key: string): AgentInfo => AGENTS.find((a) => a.key === key)!;
let phone = 9200000000;
function client(business = "Shop") {
  const leadId = s.addLead("t", { source: "audit", business, person: "Ravi", contact: String(++phone), city: "Kannur", service: "pos" });
  return { leadId, projectId: s.winLead("t", leadId, { service: "pos", startup: 10000, monthly: 899 }) };
}
const live = (p: string, at: number) => run("UPDATE projects SET status = 'live', advance_at = ?, handover_at = ? WHERE id = ?", at, at, p);
const messages = (like: string) => all<{ brief: string; to_contact: string }>("SELECT brief, to_contact FROM messages WHERE key LIKE ?", like);
const FRIDAY = Date.UTC(2027, 0, 1, 6);

test("one switch sets everyone, and the locked agents still ask", () => {
  assert.equal(autopilot(), "mixed");
  setAll("t", "auto");
  assert.equal(autopilot(), "auto");
  for (const key of ["welcome", "qa", "payouts", "care"]) assert.equal(modeOf(agent(key)), "ask");
  for (const a of AGENTS.filter((x) => modesOf(x).includes("auto"))) assert.equal(modeOf(a), "auto", a.key);
  setAll("t", "ask");
  assert.equal(autopilot(), "ask");
  assert.equal(modeOf(agent("sender")), "ask", "nothing leaves by itself");
  setMode("t", "quotes", "auto");
  assert.equal(autopilot(), "mixed");
});

test("pause stops all work, and starting again keeps everyone's setting", async () => {
  setAll("t", "auto");
  setSetting("agent-backup", "off");
  setPaused("t", true);
  s.addLead("t", { source: "audit", business: "Shop", contact: String(++phone), city: "Kannur", service: "pos" });
  await runAgents();
  assert.ok(paused());
  assert.equal(count("SELECT COUNT(*) AS n FROM actions"), 0);
  setPaused("t", false);
  assert.equal(modeOf(agent("support")), "auto");
  await runAgents();
  assert.equal(count("SELECT COUNT(*) AS n FROM leads WHERE status = 'quoted'"), 1);
});

test("client updates go out on Friday only, once a week, and say what is done and next", () => {
  const { projectId: p } = client();
  s.projectStep("t", p, "advance");
  s.addTasks("t", p, [{ title: "Set-up", brief: "b", skill: "React", pay: 100, days: 1 }, { title: "Import", brief: "b", skill: "React", pay: 100, days: 1 }]);
  run("UPDATE tasks SET status = 'approved' WHERE title = 'Set-up'");
  updates(agent("updates"), FRIDAY - DAY);
  assert.equal(pendingActions().length, 0);
  updates(agent("updates"), FRIDAY); updates(agent("updates"), FRIDAY + 3600_000);
  const list = pendingActions().filter((a) => a.kind === "update");
  assert.equal(list.length, 1);
  assert.equal(messages("update:%").length, 0, "asks first");
  decide("HQ", list[0].id, true);
  assert.match(messages("update:%")[0].brief, /Finished: Set-up\. Next: Import\./);
});

test("only happy clients are asked for a review, once, and only when we have a link", () => {
  const now = Date.now(), ask = () => { praise(agent("praise")); return pendingActions().filter((a) => a.kind === "praise").map((a) => a.title); };
  const [happy, late, unsure, fresh] = ["Happy", "Late", "Unsure", "Fresh"].map((n) => client(n));
  for (const c of [happy, late, unsure]) live(c.projectId, now - 20 * DAY);
  live(fresh.projectId, now - 3 * DAY);
  s.addBill(s.findProject(late.projectId)!, "month", 1, now - 5 * DAY);
  s.askQuestion(s.findLead(unsure.leadId)!, "Why is it slow?");
  assert.deepEqual(ask(), [], "no link yet");
  setSetting("review-link", "https://g.page/r/x/review");
  assert.deepEqual(ask(), ["Ask Happy for a Google review"]);
  decide("HQ", pendingActions().find((a) => a.kind === "praise")!.id, true);
  assert.match(messages("praise:%")[0].brief, /g\.page/);
  assert.deepEqual(ask(), []);
});

test("client care asks a person to call, and never writes to the client", () => {
  const { leadId, projectId } = client();
  live(projectId, Date.now() - 31 * DAY);
  s.askQuestion(s.findLead(leadId)!, "Where is my report?");
  care(agent("care"));
  assert.equal(pendingActions().length, 1, "the question is not a day old yet");
  run("UPDATE tickets SET created_at = ?", Date.now() - 2 * DAY);
  care(agent("care")); care(agent("care"));
  assert.equal(pendingActions().length, 2);
  const before = count("SELECT COUNT(*) AS n FROM messages");
  for (const a of pendingActions()) decide("HQ", a.id, true);
  assert.equal(count("SELECT COUNT(*) AS n FROM messages"), before);
});

test("three posts a week, without prices, and ready to copy once agreed", async () => {
  await posts(agent("posts"), FRIDAY); await posts(agent("posts"), FRIDAY + DAY);
  const list = pendingActions().filter((a) => a.kind === "post");
  assert.equal(list.length, 3);
  assert.ok(list.every((a) => !/₹|%/.test(a.reason) && SERVICES.some((x) => a.title.endsWith(x.name))));
  assert.equal(readyPosts().length, 0);
  decide("HQ", list[0].id, true);
  assert.equal(readyPosts().length, 1);
  await posts(agent("posts"), FRIDAY + 7 * DAY);
  assert.equal(count("SELECT COUNT(*) AS n FROM actions WHERE kind = 'post'"), 6);
  assert.equal(weekOf(FRIDAY), "2026-12-28");
});

test("lessons wait for ten closed leads and are used only after a yes", async () => {
  const close = (source: string, status: string) => run("UPDATE leads SET status = ? WHERE id = ?", status, s.addLead("t", { source, business: "Shop", contact: String(++phone) }));
  for (let i = 0; i < 9; i++) close(i < 5 ? "audit" : "website", i < 4 ? "won" : "lost");
  await winLoss(agent("lessons"));
  assert.equal(pendingActions().length, 0);
  close("website", "lost");
  await winLoss(agent("lessons")); await winLoss(agent("lessons"));
  const [lesson] = pendingActions();
  assert.equal(pendingActions().length, 1);
  assert.deepEqual(lessons(), []);
  decide("HQ", lesson.id, true);
  assert.match(lessons()[0], /audit do best: 4 won and 1 lost/);
});

test("the first three things are money, then clients, then work", () => {
  const add = (n: number, who: string, kind: string, title: string) => run("INSERT INTO actions (id, agent, kind, ref, title, reason, payload, engine, created_at) VALUES (?, ?, ?, ?, ?, '', '{}', 'rules', ?)", String(n), who, kind, String(n), title, n);
  add(1, "posts", "post", "Post"); add(2, "planner", "plan", "Plan"); add(3, "support", "support", "Answer"); add(4, "billing", "claim", "Money");
  assert.deepEqual(topThree(), ["Money", "Answer", "Plan"]);
});

test("the dashboard counts only what people decided as agreement", () => {
  const add = (n: number, status: string, by: string) => run("INSERT INTO actions (id, agent, kind, ref, title, reason, payload, engine, status, decided_by, created_at, decided_at) VALUES (?, 'quotes', 'quote', ?, 't', '', '{}', 'rules', ?, ?, ?, ?)", String(n), String(n), status, by, Date.now(), Date.now());
  add(1, "done", "Quote writer"); add(2, "dismissed", "No longer needed");
  assert.equal(agentViews().find((a) => a.key === "quotes")!.agreed, null);
  add(3, "done", "Asha"); add(4, "dismissed", "Asha");
  const view = agentViews().find((a) => a.key === "quotes")!;
  assert.deepEqual([view.agreed, view.decided, view.finished], [50, 2, 2]);
});

test("answers with letters of two languages mixed up are noticed", () => {
  assert.equal(garbled("ബിൽ ഈ പേജിലൂടെയാണ് അടയ്ക്കേNDA."), true);
  assert.equal(garbled("ಪ್ರಾರಂಭ ಮೊತ್ತದ இரண்டೂ ಅರ್ಧಗಳು"), true);
  assert.equal(garbled("WhatsAppൽ അയയ്ക്കാം, UPI വഴി ₹899."), false);
  assert.equal(garbled("ಬಿಲ್ ಅನ್ನು ಈ ಪುಟದಲ್ಲೇ UPI ಮೂಲಕ ಪಾವತಿಸಬಹುದು."), false);
  assert.equal(garbled("Your bill is on this page."), false);
});
