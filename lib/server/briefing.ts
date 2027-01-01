import { inr } from "@/lib/catalog";
import { DAY } from "@/lib/rules";
import { all, count, setSetting, setting } from "./db";
import { balance, emailHq, listProjects, projectTasks, type User } from "./store";

const n = (amount: number, one: string, many = `${one}s`) => `${amount} ${amount === 1 ? one : many}`;

/** Counts come from the database, never from an AI model. */
export function facts(now = Date.now()) {
  const since = now - DAY;
  return {
    newLeads: count("SELECT COUNT(*) AS n FROM leads WHERE created_at > ?", since),
    won: count("SELECT COUNT(*) AS n FROM projects WHERE created_at > ?", since),
    received: count("SELECT SUM(amount + gst) AS n FROM invoices WHERE status = 'paid' AND paid_at > ?", since),
    approvedWork: count("SELECT COUNT(*) AS n FROM actions WHERE kind = 'review' AND status = 'done' AND decided_at > ?", since),
    decisions: count("SELECT COUNT(*) AS n FROM actions WHERE status = 'pending'"),
    questions: count("SELECT COUNT(*) AS n FROM tickets WHERE status = 'open'"),
    toSend: count("SELECT COUNT(*) AS n FROM messages WHERE status = 'failed' AND internal = 0"),
    lateBills: count("SELECT COUNT(*) AS n FROM invoices WHERE status = 'due' AND due_at < ?", now),
    lateAmount: count("SELECT SUM(amount + gst) AS n FROM invoices WHERE status = 'due' AND due_at < ?", now),
    lateWork: count("SELECT COUNT(*) AS n FROM tasks WHERE status IN ('doing','changes') AND due_at < ?", now),
    toPay: count("SELECT COUNT(*) AS n FROM payouts WHERE status = 'approved'"),
  };
}

/** What to do first: money, then clients, then everything else. A fixed order, so it is never a guess. */
export const topThree = () => all<{ title: string }>(`SELECT title FROM actions WHERE status = 'pending'
  ORDER BY CASE WHEN kind IN ('claim','payout') OR agent = 'billing' THEN 0 WHEN kind IN ('support','quote') OR agent = 'care' THEN 1 WHEN kind IN ('review','handover','plan','assign') THEN 2 ELSE 3 END, created_at LIMIT 3`).map((a) => a.title);

export function briefing(now = Date.now()) {
  const f = facts(now);
  const did = [
    f.newLeads && n(f.newLeads, "new lead"), f.won && n(f.won, "quote accepted", "quotes accepted"),
    f.received && `${inr(f.received)} received`, f.approvedWork && `${n(f.approvedWork, "piece")} of work reviewed`,
  ].filter(Boolean);
  const needs = [
    f.decisions && `${n(f.decisions, "decision")} waiting`, f.questions && `${n(f.questions, "client question")} open`,
    f.toPay && `${n(f.toPay, "payout")} to send`, f.toSend && `${n(f.toSend, "message")} that did not go out`,
    f.lateBills && `${n(f.lateBills, "late bill")}, ${inr(f.lateAmount)}`, f.lateWork && `${n(f.lateWork, "piece")} of work past the due date`,
  ].filter(Boolean);
  const three = topThree();
  return `Last 24 hours: ${did.length ? did.join(", ") : "quiet"}.\nNeeds you: ${needs.length ? needs.join(", ") : "nothing"}.${three.length ? `\nStart with:\n${three.map((t, i) => `${i + 1}. ${t}`).join("\n")}` : ""}`;
}

export function sendBriefing(now = Date.now()) {
  const india = new Date(now + 5.5 * 3_600_000);
  const today = india.toISOString().slice(0, 10);
  if (india.getUTCHours() < 8 || setting("briefed", "") === today) return;
  const text = briefing(now);
  setSetting("briefed", today);
  setSetting("briefing", JSON.stringify({ at: now, text }));
  emailHq(`briefing:${today}`, "FreeLanZZers this morning", text);
}
export const lastBriefing = () => JSON.parse(setting("briefing", "null")) as { at: number; text: string } | null;

/** What Claude sees when a founder asks a question. No phone numbers or emails. */
export function snapshot() {
  const now = Date.now();
  const days = (at: number) => Math.floor((now - at) / DAY);
  return {
    date: new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10), ...facts(now),
    receivedThisMonth: count("SELECT SUM(amount + gst) AS n FROM invoices WHERE status = 'paid' AND paid_at > ?", now - 30 * DAY),
    openLeads: all<{ business: string; status: string; service: string; score: number; updated_at: number }>("SELECT business, status, service, score, updated_at FROM leads WHERE status IN ('new','verified','quoted') ORDER BY updated_at DESC LIMIT 60").map(({ updated_at, ...l }) => ({ ...l, quietDays: days(updated_at) })),
    projects: listProjects().slice(0, 60).map((p) => ({ business: p.business, service: p.service, status: p.status, startup: p.startup, monthly: p.monthly, monthsPaid: p.months_paid, ageDays: days(p.created_at), work: p.status === "building" ? projectTasks(p.id).map((t) => ({ title: t.title, status: t.status, by: t.dev, lateDays: t.due_at && t.status !== "approved" && t.due_at < now ? days(t.due_at) : 0 })) : undefined })),
    lateBills: all("SELECT p.business, i.kind, i.n, i.amount + i.gst AS total, CAST((? - i.due_at) / 86400000 AS INTEGER) AS lateDays FROM invoices i JOIN projects p ON p.id = i.project_id WHERE i.status = 'due' AND i.due_at < ? LIMIT 40", now, now),
    people: all<User>("SELECT * FROM users WHERE role != 'hq' LIMIT 100").map((u) => ({ name: u.name, role: u.role, status: u.status, balance: balance(u.id) })),
  };
}
