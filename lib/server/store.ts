import { randomBytes, randomUUID } from "node:crypto";
import { findService, inr } from "@/lib/catalog";
import {
  CLAWBACK_DAYS, DAY, LEAD_WINDOW_DAYS, MIN_PAYOUT, MONTHLY_SHARE_MONTHS,
  commissionHalves, devPool, quarterStart, startupHalves, tierFor, withTds,
} from "@/lib/rules";
import { portalUrl, publicUrl } from "@/lib/site";
import { removeResume } from "./files";
import { all, count, get, log, Problem, run, setting, tx } from "./db";
import { dropMessages, mailOn, queue } from "./messages";

export type Role = "scout" | "dev" | "hq";
export interface User {
  id: string; role: Role; name: string; email: string; phone: string; city: string; password: string;
  status: "pending" | "active" | "paused" | "declined"; skills: string; link: string; about: string; upi: string; pan_ok: number; created_at: number;
  applied: number; email_ok: number; best: string; resume: string;
}
export interface Lead {
  id: string; scout_id: string | null; source: string; business: string; category: string; city: string; person: string; contact: string;
  service: string; notes: string; status: "new" | "verified" | "quoted" | "won" | "lost"; score: number | null; score_why: string; quote: string; token: string;
  created_at: number; updated_at: number;
}
export interface Project {
  id: string; lead_id: string; business: string; service: string; startup: number; monthly: number; scout_id: string | null;
  scout_percent: number; scout_monthly_percent: number; status: "building" | "live" | "cancelled"; advance_at: number | null; final_at: number | null;
  handover_at: number | null; cancelled_at: number | null; months_paid: number; created_at: number;
}
export interface Task {
  id: string; project_id: string; title: string; brief: string; skill: string; pay: number; days: number; dev_id: string | null;
  status: "open" | "doing" | "review" | "changes" | "approved" | "dropped"; due_at: number | null; link: string; note: string; checks: string;
  feedback: string; submissions: number; created_at: number;
}
export interface Invoice {
  id: string; project_id: string; kind: "advance" | "final" | "month"; n: number; amount: number; gst: number; status: "due" | "paid" | "void"; due_at: number; paid_at: number | null;
  reference: string; claim: string; claim_wrong: number; link_id: string; link_url: string; link_open: number; tries: number; created_at: number;
}
export interface Ticket { id: string; lead_id: string; question: string; answer: string; status: "open" | "answered"; created_at: number; answered_at: number | null }
export interface Entry { id: string; user_id: string; kind: string; label: string; amount: number; payout_id: string | null; created_at: number }
export interface Payout {
  id: string; user_id: string; gross: number; tds: number; net: number; status: "proposed" | "approved" | "paid" | "declined";
  reference: string; created_at: number; paid_at: number | null;
}

export const id = () => randomUUID();
const must = <T>(value: T | undefined, what: string): T => {
  if (!value) throw new Problem(`That ${what} could not be found.`);
  return value;
};

/* People ------------------------------------------------------------------ */

export const findUser = (userId: string) => get<User>("SELECT * FROM users WHERE id = ?", userId);
export const listPeople = () => all<User>("SELECT * FROM users ORDER BY status = 'pending' DESC, created_at DESC");

export function setUserStatus(who: string, userId: string, status: User["status"]) {
  const user = must(findUser(userId), "person");
  if (status === "active" && !user.applied) throw new Problem("They have not finished the form yet.");
  tx(() => {
    run("UPDATE users SET status = ? WHERE id = ?", status, userId);
    if (status !== "active") {
      if (status !== "pending") run("DELETE FROM sessions WHERE user_id = ?", userId);
      // Their unfinished work goes back on the board. Work waiting for review stays, so it can still be paid.
      run("UPDATE tasks SET dev_id = NULL, status = 'open', due_at = NULL, feedback = '' WHERE dev_id = ? AND status IN ('doing','changes')", userId);
    } else if (user.status === "pending") welcome(user);
    if (status === "declined") {
      if (user.status === "pending") mailPerson(user, `declined:${userId}`, "Your FreeLanZZers application", `Hello ${first(user)},\n\nThank you for applying. We cannot offer you a place right now. We have deleted your resume and the details we read from GitHub.\n\nWe wish you well with what you build next.`, "");
      forgetFiles(userId);
    }
    log(who, `Set ${user.name} (${user.role}) to ${status}`);
  });
}

const first = (user: Pick<User, "name">) => user.name.split(" ")[0];
export function welcome(user: User) {
  notice(user.id, `Welcome to FreeLanZZers, ${first(user)}. Your account is active.`);
  mailPerson(user, `welcome:${user.id}`, user.role === "dev" ? "You are in. Welcome to FreeLanZZers" : "Welcome to FreeLanZZers", user.role === "dev"
    ? `Hello ${first(user)},\n\nWe liked your work, and you are now part of our developer community.\n\nWhat happens next:\n1. Open your portal and look at the open work.\n2. Take a piece that suits you. The pay is shown first.\n3. Hand it in for review, and it is added to your balance once approved.\n\nAdd your UPI ID under Profile so we can pay you.`
    : `Hello ${first(user)},\n\nYour scout account is ready.\n\n1. Talk to a shop owner you know.\n2. Log the shop in your portal. It is yours for 90 days.\n3. We do the demo and the building. You earn when they sign up.\n\nThe pitch kit has everything you need for the first chat.`);
}
export const hasGithub = (userId: string) => Boolean(get("SELECT 1 FROM identities WHERE user_id = ? AND provider = 'github'", userId));
/** What we keep only while someone is applying or working with us. */
export function forgetFiles(userId: string) {
  run("DELETE FROM github WHERE user_id = ?", userId);
  run("UPDATE users SET resume = '', best = '[]' WHERE id = ?", userId);
  removeResume(userId);
}

export const setPanChecked = (who: string, userId: string, ok: boolean) => {
  run("UPDATE users SET pan_ok = ? WHERE id = ?", ok ? 1 : 0, userId);
  log(who, `${ok ? "Confirmed" : "Cleared"} PAN check for ${findUser(userId)?.name}`);
};

function notice(userId: string, text: string) {
  const noticeId = id();
  run("INSERT INTO notices (id, user_id, text, created_at) VALUES (?, ?, ?, ?)", noticeId, userId, text, Date.now());
  return noticeId;
}
export function notify(userId: string, text: string) {
  const noticeId = notice(userId, text);
  const user = findUser(userId);
  if (user) emailUser(user, `notice:${noticeId}`, "News from FreeLanZZers", text);
}
/** Only when email is connected. Without it people see their news in the portal. */
export function emailUser(user: User, key: string, subject: string, body: string, link = publicPortal(user.role)) {
  if (mailOn()) queue({ key, ref: user.id, to: user.email, name: user.name, subject, body, brief: body, link, internal: true });
}
/** Mail that must arrive. When email is not connected it waits in HQ's inbox to be sent by hand. */
export const mailPerson = (user: User, key: string, subject: string, body: string, link = publicPortal(user.role)) =>
  queue({ key, ref: user.id, to: user.email, name: user.name, subject, body, brief: body, link, internal: true, show: true });
const publicPortal = (role: Role) => { const url = portalUrl(role); return url.startsWith("http") ? url : publicUrl(url); };
export const emailHq = (key: string, subject: string, body: string) =>
  all<User>("SELECT * FROM users WHERE role = 'hq' AND status = 'active'").forEach((u) => emailUser(u, `${key}:${u.id}`, subject, body));

/** Something only a person can do. It shows up under Decisions once per ref. */
export const hqTodo = (ref: string, title: string, reason: string) =>
  run("INSERT OR IGNORE INTO actions (id, agent, kind, ref, title, reason, payload, engine, created_at) VALUES (?, 'billing', 'nudge', ?, ?, ?, '{\"userId\":null}', 'rules', ?)", id(), ref, title, reason, Date.now());

export const clientPath = (lead: Pick<Lead, "token">) => `/c/${lead.token}`;
/** Writes to the client. `brief` continues a sentence that starts with their name, so it begins in lower case. */
export function tellClient(leadId: string, key: string, ref: string, subject: string, brief: string, body?: string) {
  const lead = findLead(leadId);
  if (!lead) return;
  const hello = `Hello${lead.person ? ` ${lead.person}` : ""}, `;
  queue({ key, ref, to: lead.contact, name: lead.person || lead.business, subject, brief, body: body ?? `${hello}${brief}`, link: publicUrl(clientPath(lead)) });
}
export const notices = (userId: string) =>
  all<{ id: string; text: string; created_at: number }>("SELECT id, text, created_at FROM notices WHERE user_id = ? AND seen = 0 ORDER BY created_at DESC LIMIT 5", userId);
export const clearNotices = (userId: string) => run("UPDATE notices SET seen = 1 WHERE user_id = ?", userId);

/* Leads ------------------------------------------------------------------- */

/** The same shop typed two ways must match, so phones become their last ten digits. */
export function contactKey(contact: string) {
  const c = contact.trim().toLowerCase();
  return c.includes("@") ? c : c.replace(/\D/g, "").slice(-10);
}
export const goodContact = (c: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c) || (/^[+\d\s()-]+$/.test(c) && c.replace(/\D/g, "").length >= 10);

export interface NewLead {
  scoutId?: string | null; source: string; business: string; category?: string; city?: string; person?: string; contact: string; service?: string; notes?: string; forwarded?: boolean;
}

export function addLead(who: string, input: NewLead, now = Date.now()) {
  if (!goodContact(input.contact)) throw new Problem("Enter a full phone number or an email address.");
  const key = contactKey(input.contact);
  return tx(() => {
    const open = get<Lead>(
      "SELECT * FROM leads WHERE contact_key = ? AND status != 'lost' AND (created_at > ? OR status = 'won') ORDER BY created_at LIMIT 1",
      key, now - LEAD_WINDOW_DAYS * DAY,
    );
    if (open && input.scoutId) {
      throw new Problem(open.scout_id === input.scoutId ? "You have already logged this business." : "This business is already logged. The first person to log it keeps it for 90 days.");
    }
    if (open) {
      // They wrote to us again. Keep one lead and add what is new.
      run("UPDATE leads SET notes = ?, forwarded = ?, updated_at = ? WHERE id = ?", [open.notes, input.notes].filter(Boolean).join("\n—\n").slice(0, 4000), input.forwarded === false ? 0 : 1, now, open.id);
      return open.id;
    }
    const leadId = id();
    run(
      `INSERT INTO leads (id, scout_id, source, business, category, city, person, contact, contact_key, service, notes, forwarded, token, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      leadId, input.scoutId ?? null, input.source, input.business || "Unnamed business", input.category ?? "", input.city ?? "", input.person ?? "",
      input.contact.trim(), key, input.service ?? "", input.notes ?? "", input.forwarded === false ? 0 : 1, randomBytes(24).toString("base64url"), now, now,
    );
    log(who, `Logged lead ${input.business || input.contact}`);
    return leadId;
  });
}

export const leadByToken = (token: string) => (token.length < 20 ? undefined : get<Lead>("SELECT * FROM leads WHERE token = ?", token));
export const findLead = (leadId: string) => get<Lead>("SELECT * FROM leads WHERE id = ?", leadId);
export const listLeads = (scoutId?: string) =>
  all<Lead & { scout: string | null }>(
    `SELECT l.*, u.name AS scout FROM leads l LEFT JOIN users u ON u.id = l.scout_id ${scoutId ? "WHERE l.scout_id = ?" : ""} ORDER BY l.created_at DESC LIMIT 300`,
    ...(scoutId ? [scoutId] : []),
  );

export function setLeadStatus(who: string, leadId: string, status: "new" | "verified" | "quoted" | "lost") {
  const lead = must(findLead(leadId), "lead");
  if (lead.status === "won") throw new Problem("This lead is already a project.");
  run("UPDATE leads SET status = ?, updated_at = ? WHERE id = ?", status, Date.now(), leadId);
  if (status === "lost") dropMessages(leadId);
  log(who, `Moved ${lead.business} to ${status}`);
}

/** Only deals with the advance paid count, so nobody can climb a tier with deals that never start. */
export const dealsThisQuarter = (scoutId: string, now = Date.now()) =>
  count("SELECT COUNT(*) AS n FROM projects WHERE scout_id = ? AND status != 'cancelled' AND advance_at IS NOT NULL AND created_at >= ? AND created_at <= ?", scoutId, quarterStart(now), now);

/* Projects ---------------------------------------------------------------- */

export function winLead(who: string, leadId: string, input: { service: string; startup: number; monthly: number }, now = Date.now()) {
  const lead = must(findLead(leadId), "lead");
  if (lead.status === "won") throw new Problem("This lead is already a project.");
  if (!findService(input.service)) throw new Problem("Choose which solution they bought.");
  if (!(input.startup > 0) || !(input.monthly >= 0) || !Number.isInteger(input.startup) || !Number.isInteger(input.monthly)) throw new Problem("Enter the agreed amounts in whole rupees.");
  return tx(() => {
    const scoutId = lead.scout_id && now - lead.created_at <= LEAD_WINDOW_DAYS * DAY ? lead.scout_id : null;
    // The rate is fixed on the day the deal closes. This deal counts towards the tier.
    const tier = scoutId ? tierFor(dealsThisQuarter(scoutId, now) + 1) : null;
    const projectId = id();
    run(
      `INSERT INTO projects (id, lead_id, business, service, startup, monthly, scout_id, scout_percent, scout_monthly_percent, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      projectId, leadId, lead.business, input.service, input.startup, input.monthly, scoutId, tier?.commission ?? 0, tier?.monthly ?? 0, now,
    );
    run("UPDATE leads SET status = 'won', service = ?, updated_at = ? WHERE id = ?", input.service, now, leadId);
    dropMessages(leadId);
    if (scoutId && tier) notify(scoutId, `${lead.business} said yes. You earn ${tier.commission}% of ${inr(input.startup)}: half when they pay the advance, half after handover and full payment.`);
    log(who, `Won ${lead.business}: ${inr(input.startup)} + ${inr(input.monthly)} a month`);
    return projectId;
  });
}

export const findProject = (projectId: string) => get<Project>("SELECT * FROM projects WHERE id = ?", projectId);
export const listProjects = () => all<Project>("SELECT * FROM projects ORDER BY status = 'building' DESC, created_at DESC");
export const projectTasks = (projectId: string) =>
  all<Task & { dev: string | null }>("SELECT t.*, u.name AS dev FROM tasks t LEFT JOIN users u ON u.id = t.dev_id WHERE project_id = ? AND t.status != 'dropped' ORDER BY t.created_at, t.rowid", projectId);

const earn = (userId: string, kind: string, ref: string, projectId: string, label: string, amount: number, now: number) => {
  if (amount) run("INSERT INTO ledger (id, user_id, kind, ref, project_id, label, amount, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", id(), userId, kind, ref, projectId, label, amount, now);
};

/* Bills -------------------------------------------------------------------- */

export const findInvoice = (billId: string) => get<Invoice>("SELECT * FROM invoices WHERE id = ?", billId);
export const projectBills = (projectId: string) => all<Invoice>("SELECT * FROM invoices WHERE project_id = ? AND status != 'void' ORDER BY created_at, n", projectId);
export const billTotal = (b: Pick<Invoice, "amount" | "gst">) => b.amount + b.gst;
export const billName = (b: Pick<Invoice, "kind" | "n">) =>
  b.kind === "advance" ? "First half of the start-up amount" : b.kind === "final" ? "Second half of the start-up amount" : `Monthly bill ${b.n}`;
export const gstPercent = () => Number(setting("gst", "0"));

function insertBill(p: Project, kind: Invoice["kind"], n: number, due: number, now: number) {
  const amount = kind === "month" ? p.monthly : startupHalves(p.startup)[kind === "advance" ? 0 : 1];
  if (!amount) return null;
  const billId = id();
  const made = run("INSERT OR IGNORE INTO invoices (id, project_id, kind, n, amount, gst, due_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", billId, p.id, kind, n, amount, Math.round((amount * gstPercent()) / 100), due, now);
  return made ? findInvoice(billId)! : null;
}
/** Makes a bill once and tells the client. */
export function addBill(p: Project, kind: Invoice["kind"], n: number, due: number, now = Date.now()) {
  const b = insertBill(p, kind, n, due, now);
  if (!b) return;
  const total = inr(billTotal(b));
  const what = findService(p.service)?.name ?? "system";
  const brief = {
    advance: `thank you for choosing us. We start on your ${what} as soon as the first half, ${total}, is paid.`,
    final: `your ${what} is ready. Once 10 live transactions have gone through, please pay the second half, ${total}.`,
    month: `your ${what} bill for month ${n} is ${total}.`,
  }[kind];
  tellClient(p.lead_id, `bill:${b.id}`, b.id, `${billName(b)}: ${total}`, brief);
  log("Billing", `Made a bill for ${p.business}: ${billName(b)}, ${total}`);
}

function thank(p: Project, b: Invoice, now: number, reference: string) {
  run("UPDATE invoices SET status = 'paid', paid_at = ?, reference = ?, claim = '' WHERE id = ?", now, reference, b.id);
  dropMessages(b.id);
  tellClient(p.lead_id, `paid:${b.id}`, p.id, "We received your payment", `we received ${inr(billTotal(b))} for ${billName(b).toLowerCase()}. Thank you.`);
}
/** Money that HQ recorded by hand also settles the matching bill, so the client is not asked again. */
function closeBill(p: Project, kind: Invoice["kind"], now: number) {
  const due = get<Invoice>("SELECT * FROM invoices WHERE project_id = ? AND kind = ? AND status = 'due' ORDER BY n LIMIT 1", p.id, kind)
    ?? insertBill(p, kind, Math.max(p.months_paid * Number(kind === "month"), count("SELECT MAX(n) AS n FROM invoices WHERE project_id = ? AND kind = ?", p.id, kind)) + 1, now, now);
  if (due) thank(p, due, now, "Recorded by HQ");
}

export function payInvoice(who: string, billId: string, reference: string, now = Date.now()) {
  tx(() => {
    const b = must(findInvoice(billId), "bill");
    if (b.status !== "due") throw new Problem("This bill is already settled.");
    const p = findProject(b.project_id)!;
    thank(p, b, now, reference);
    projectStep(who, p.id, b.kind, now, true);
  });
}
/** The client says they paid by UPI. HQ checks the bank before it counts. */
export function claimPaid(leadId: string, billId: string, reference: string) {
  const clean = reference.replace(/\s/g, "");
  if (!/^[A-Za-z0-9]{6,35}$/.test(clean)) throw new Problem("Enter the reference number from your UPI app.");
  const done = run("UPDATE invoices SET claim = ? WHERE id = ? AND status = 'due' AND claim = '' AND project_id IN (SELECT id FROM projects WHERE lead_id = ?)", clean, billId, leadId);
  if (!done) throw new Problem("This bill is already being checked.");
  dropMessages(billId);
}
export const rejectClaim = (billId: string) => run("UPDATE invoices SET claim = '', claim_wrong = claim_wrong + 1 WHERE id = ? AND status = 'due'", billId);

/* Client questions --------------------------------------------------------- */

export const leadProject = (leadId: string) => get<Project>("SELECT * FROM projects WHERE lead_id = ?", leadId);
export const leadTickets = (leadId: string) => all<Ticket>("SELECT * FROM tickets WHERE lead_id = ? ORDER BY created_at DESC LIMIT 20", leadId);
export const findTicket = (ticketId: string) => get<Ticket>("SELECT * FROM tickets WHERE id = ?", ticketId);
export const openTickets = () => all<Ticket & { business: string }>("SELECT t.*, l.business FROM tickets t JOIN leads l ON l.id = t.lead_id WHERE t.status = 'open' ORDER BY t.created_at");

export function askQuestion(lead: Lead, question: string) {
  if (question.length < 5) throw new Problem("Tell us a little more.");
  if (count("SELECT COUNT(*) AS n FROM tickets WHERE lead_id = ? AND status = 'open'", lead.id) >= 5) throw new Problem("We already have five open questions from you. We will answer those first.");
  const ticketId = id();
  run("INSERT INTO tickets (id, lead_id, question, created_at) VALUES (?, ?, ?, ?)", ticketId, lead.id, question, Date.now());
  run("UPDATE leads SET updated_at = ? WHERE id = ?", Date.now(), lead.id);
  emailHq(`ticket:${ticketId}`, `${lead.business} asked a question`, question);
  log(lead.business, "Asked a question");
}
export function answerTicket(who: string, ticketId: string, answer: string) {
  if (!answer.trim()) throw new Problem("Write an answer first.");
  tx(() => {
    const ticket = must(findTicket(ticketId), "question");
    if (!run("UPDATE tickets SET answer = ?, status = 'answered', answered_at = ? WHERE id = ? AND status = 'open'", answer.trim(), Date.now(), ticketId)) throw new Problem("This was already answered.");
    tellClient(ticket.lead_id, `answer:${ticketId}`, ticketId, "We answered your question", "we answered your question. You can read it on your page.", `You asked: ${ticket.question}\n\n${answer.trim()}`);
    log(who, `Answered ${findLead(ticket.lead_id)?.business}`);
  });
}

export type ProjectStep = "advance" | "handover" | "final" | "month" | "cancel";

export function projectStep(who: string, projectId: string, step: ProjectStep, now = Date.now(), billPaid = false) {
  tx(() => {
    const p = must(findProject(projectId), "project");
    if (p.status === "cancelled") throw new Problem("This project was cancelled.");
    const [first, second] = commissionHalves(p.startup, p.scout_percent);
    if (step === "advance") {
      if (p.advance_at) throw new Problem("The advance is already recorded.");
      run("UPDATE projects SET advance_at = ? WHERE id = ?", now, p.id);
      if (p.scout_id) earn(p.scout_id, "commission-1", p.id, p.id, `${p.business}: first half of ${p.scout_percent}% commission`, first, now);
    }
    if (step === "handover") {
      if (p.handover_at) throw new Problem("Handover is already recorded.");
      const total = count("SELECT COUNT(*) AS n FROM tasks WHERE project_id = ? AND status != 'dropped'", p.id);
      const left = count("SELECT COUNT(*) AS n FROM tasks WHERE project_id = ? AND status NOT IN ('approved','dropped')", p.id);
      if (!total || left) throw new Problem(total ? `${left} piece${left === 1 ? "" : "s"} of work still to approve before handover.` : "Plan and finish the work before handover.");
      run("UPDATE projects SET handover_at = ?, status = 'live' WHERE id = ?", now, p.id);
    }
    if (step === "final") {
      if (!p.advance_at) throw new Problem("Record the advance first.");
      if (p.final_at) throw new Problem("The final payment is already recorded.");
      run("UPDATE projects SET final_at = ? WHERE id = ?", now, p.id);
    }
    if (step === "handover" || step === "final") {
      const after = findProject(p.id)!;
      if (p.scout_id && after.handover_at && after.final_at) earn(p.scout_id, "commission-2", p.id, p.id, `${p.business}: second half of ${p.scout_percent}% commission`, second, now);
    }
    if (!billPaid && (step === "advance" || step === "final" || step === "month") && (step !== "month" || p.handover_at)) closeBill(p, step, now);
    if (step === "month") {
      if (!p.handover_at) throw new Problem("Monthly bills start after handover.");
      const month = p.months_paid + 1;
      run("UPDATE projects SET months_paid = ? WHERE id = ?", month, p.id);
      if (p.scout_id && month <= MONTHLY_SHARE_MONTHS)
        earn(p.scout_id, "monthly", `${p.id}:${month}`, p.id, `${p.business}: ${p.scout_monthly_percent}% of monthly bill ${month} of ${MONTHLY_SHARE_MONTHS}`, Math.round((p.monthly * p.scout_monthly_percent) / 100), now);
    }
    if (step === "cancel") {
      run("UPDATE projects SET status = 'cancelled', cancelled_at = ? WHERE id = ?", now, p.id);
      for (const b of projectBills(p.id)) if (b.status === "due") dropMessages(b.id);
      run("UPDATE invoices SET status = 'void', claim = '' WHERE project_id = ? AND status = 'due'", p.id);
      // Approved work stays paid, and work already handed in still gets its review. Everything else stops.
      run("UPDATE tasks SET status = 'dropped' WHERE project_id = ? AND status IN ('open','doing','changes')", p.id);
      if (p.scout_id && (!p.handover_at || now - p.handover_at <= CLAWBACK_DAYS * DAY)) {
        const earned = count("SELECT SUM(amount) AS n FROM ledger WHERE project_id = ? AND kind IN ('commission-1','commission-2')", p.id);
        earn(p.scout_id, "refund", p.id, p.id, `${p.business}: commission returned, client was refunded`, -earned, now);
      }
    }
    const names: Record<ProjectStep, string> = {
      advance: "Advance received from", handover: "Handed over", final: "Final payment received from", month: "Monthly bill received from", cancel: "Cancelled and refunded",
    };
    log(who, `${names[step]} ${p.business}`);
  });
}

/* Work -------------------------------------------------------------------- */

export interface TaskInput { title: string; brief: string; skill: string; pay: number; days: number }

export function addTasks(who: string, projectId: string, items: TaskInput[], now = Date.now()) {
  tx(() => {
    const p = must(findProject(projectId), "project");
    if (p.status !== "building") throw new Problem("Work can only be added while a project is being built.");
    const used = count("SELECT SUM(pay) AS n FROM tasks WHERE project_id = ? AND status != 'dropped'", p.id);
    const pay = items.reduce((sum, t) => sum + t.pay, 0);
    const pool = devPool(p.startup);
    if (items.some((t) => !Number.isInteger(t.pay) || t.pay < 1 || !Number.isInteger(t.days) || t.days < 1 || !t.title)) throw new Problem("Each piece of work needs a title, pay and number of days.");
    if (used + pay > pool) throw new Problem(`That goes over the ${inr(pool)} set aside for developers. ${inr(pool - used)} is left.`);
    for (const t of items)
      run("INSERT INTO tasks (id, project_id, title, brief, skill, pay, days, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", id(), p.id, t.title, t.brief, t.skill, t.pay, t.days, now);
    log(who, `Added ${items.length} piece${items.length === 1 ? "" : "s"} of work to ${p.business}`);
  });
}

export const MAX_ACTIVE_TASKS = 2;
export const findTask = (taskId: string) => get<Task>("SELECT * FROM tasks WHERE id = ?", taskId);
export const activeTasks = (devId: string) => count("SELECT COUNT(*) AS n FROM tasks WHERE dev_id = ? AND status IN ('doing','changes')", devId);

type WorkRow = Task & { service: string };
/** Developers see what kind of business it is, never the client's name, contact or price. */
export const openWork = () => all<WorkRow>("SELECT t.*, p.service FROM tasks t JOIN projects p ON p.id = t.project_id WHERE t.status = 'open' AND p.advance_at IS NOT NULL ORDER BY t.created_at");
export const devWork = (devId: string) => all<WorkRow>("SELECT t.*, p.service FROM tasks t JOIN projects p ON p.id = t.project_id WHERE t.dev_id = ? AND t.status != 'dropped' ORDER BY t.status = 'approved', t.due_at", devId);

export function takeTask(who: string, taskId: string, devId: string, now = Date.now()) {
  tx(() => {
    const dev = must(findUser(devId), "developer");
    const task = must(findTask(taskId), "piece of work");
    if (dev.role !== "dev" || dev.status !== "active") throw new Problem("Your account has to be approved before you can take work.");
    if (activeTasks(devId) >= MAX_ACTIVE_TASKS) throw new Problem(`You can work on ${MAX_ACTIVE_TASKS} things at a time. Finish one first.`);
    const taken = run(
      "UPDATE tasks SET dev_id = ?, status = 'doing', due_at = ? WHERE id = ? AND status = 'open' AND EXISTS (SELECT 1 FROM projects p WHERE p.id = tasks.project_id AND p.advance_at IS NOT NULL)",
      devId, now + task.days * DAY, taskId,
    );
    if (!taken) throw new Problem("Someone else just took this one.");
    log(who, `${dev.name} took “${task.title}”`);
  });
}

export function releaseTask(devId: string, taskId: string) {
  const task = must(findTask(taskId), "piece of work");
  if (!run("UPDATE tasks SET dev_id = NULL, status = 'open', due_at = NULL WHERE id = ? AND dev_id = ? AND status = 'doing'", taskId, devId)) throw new Problem("You can only give back work you have not handed in.");
  log(findUser(devId)?.name ?? "", `Gave back “${task.title}”`);
}

export const CHECKS = ["Works on a phone and a computer", "Forms and buttons tested", "No passwords or keys in the code", "README says how to run it"];

export function submitTask(devId: string, taskId: string, input: { link: string; note: string; checks: string[] }) {
  if (!/^https:\/\/\S+\.\S+$/.test(input.link)) throw new Problem("Paste the full https:// link to your pull request or preview.");
  const changed = run(
    "UPDATE tasks SET status = 'review', link = ?, note = ?, checks = ?, submissions = submissions + 1 WHERE id = ? AND dev_id = ? AND status IN ('doing','changes')",
    input.link, input.note, JSON.stringify(input.checks.filter((c) => CHECKS.includes(c))), taskId, devId,
  );
  if (!changed) throw new Problem("This work is not waiting for you.");
  log(findUser(devId)?.name ?? "", `Handed in “${findTask(taskId)?.title}”`);
}

export function reviewTask(who: string, taskId: string, ok: boolean, feedback: string, now = Date.now()) {
  tx(() => {
    const task = must(findTask(taskId), "piece of work");
    if (task.status !== "review" || !task.dev_id) throw new Problem("This work is not waiting for review.");
    if (!ok && !feedback.trim()) throw new Problem("Say what needs to change.");
    const project = findProject(task.project_id)!;
    if (ok) {
      run("UPDATE tasks SET status = 'approved', feedback = ? WHERE id = ?", feedback, taskId);
      earn(task.dev_id, "work", taskId, task.project_id, task.title, task.pay, now);
      notify(task.dev_id, `“${task.title}” is approved. ${inr(task.pay)} was added to your balance.`);
    } else {
      if (project.status === "cancelled") throw new Problem("The project was cancelled. Approve the work, or contact the developer directly.");
      run("UPDATE tasks SET status = 'changes', feedback = ?, due_at = ? WHERE id = ?", feedback, Math.max(task.due_at ?? 0, now + 2 * DAY), taskId);
      notify(task.dev_id, `“${task.title}” needs changes: ${feedback}`);
    }
    log(who, `${ok ? "Approved" : "Sent back"} “${task.title}”`);
  });
}

/* Payouts ----------------------------------------------------------------- */

export const entries = (userId: string) => all<Entry>("SELECT * FROM ledger WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 100", userId);
export const balance = (userId: string) => count("SELECT SUM(amount) AS n FROM ledger WHERE user_id = ? AND payout_id IS NULL", userId);
export const paidTotal = (userId: string) => count("SELECT SUM(net) AS n FROM payouts WHERE user_id = ? AND status = 'paid'", userId);
export const userPayouts = (userId: string) => all<Payout>("SELECT * FROM payouts WHERE user_id = ? ORDER BY created_at DESC", userId);
export const findPayout = (payoutId: string) => get<Payout>("SELECT * FROM payouts WHERE id = ?", payoutId);
export const listPayouts = () =>
  all<Payout & { name: string; role: Role; upi: string; pan_ok: number }>("SELECT p.*, u.name, u.role, u.upi, u.pan_ok FROM payouts p JOIN users u ON u.id = p.user_id ORDER BY p.status IN ('proposed','approved') DESC, p.created_at DESC LIMIT 200");

export const tdsPercent = (role: Role) => Number(setting(`tds-${role}`, role === "scout" ? "2" : "0"));

/** Why this person cannot be paid yet, or null when they can. */
export function payoutBlock(user: User) {
  if (user.status !== "active" && user.status !== "paused") return "The account is not active.";
  if (get("SELECT 1 FROM payouts WHERE user_id = ? AND status IN ('proposed','approved')", user.id)) return "A payout is already on its way.";
  if (balance(user.id) < MIN_PAYOUT) return `Payouts start at ${inr(MIN_PAYOUT)}. Smaller amounts wait for next time.`;
  if (!user.upi) return "Add a UPI ID first.";
  if (!user.pan_ok) return "We need to check your PAN once before the first payout. HQ will contact you.";
  return null;
}

/** Gathers everything a person is owed into one payout. HQ still has to approve it. */
export function requestPayout(who: string, userId: string, now = Date.now()) {
  return tx(() => {
    const user = must(findUser(userId), "person");
    const blocked = payoutBlock(user);
    if (blocked) throw new Problem(blocked);
    const { gross, tds, net } = withTds(balance(userId), tdsPercent(user.role));
    const payoutId = id();
    run("INSERT INTO payouts (id, user_id, gross, tds, net, created_at) VALUES (?, ?, ?, ?, ?, ?)", payoutId, userId, gross, tds, net, now);
    run("UPDATE ledger SET payout_id = ? WHERE user_id = ? AND payout_id IS NULL", payoutId, userId);
    log(who, `Asked for a payout of ${inr(net)} to ${user.name}`);
    return payoutId;
  });
}

export function decidePayout(who: string, payoutId: string, ok: boolean) {
  tx(() => {
    const payout = must(findPayout(payoutId), "payout");
    if (payout.status !== "proposed" && !(payout.status === "approved" && !ok)) throw new Problem("This payout was already decided.");
    run("UPDATE payouts SET status = ? WHERE id = ?", ok ? "approved" : "declined", payoutId);
    if (!ok) {
      run("UPDATE ledger SET payout_id = NULL WHERE payout_id = ?", payoutId);
      notify(payout.user_id, `Your payout of ${inr(payout.net)} was put on hold. The money is back in your balance and HQ will contact you.`);
    }
    run("UPDATE actions SET status = ?, decided_by = ?, decided_at = ? WHERE kind = 'payout' AND ref = ? AND status = 'pending'", ok ? "done" : "dismissed", who, Date.now(), payoutId);
    log(who, `${ok ? "Approved" : "Declined"} payout of ${inr(payout.net)} to ${findUser(payout.user_id)?.name}`);
  });
}

export function markPaid(who: string, payoutId: string, reference: string, now = Date.now()) {
  if (reference.trim().length < 6) throw new Problem("Enter the UPI or bank reference number.");
  tx(() => {
    const payout = must(findPayout(payoutId), "payout");
    if (!run("UPDATE payouts SET status = 'paid', reference = ?, paid_at = ? WHERE id = ? AND status = 'approved'", reference.trim(), now, payoutId)) throw new Problem("Approve this payout before marking it paid.");
    notify(payout.user_id, `${inr(payout.net)} was sent to your UPI. Reference ${reference.trim()}.`);
    log(who, `Paid ${inr(payout.net)} to ${findUser(payout.user_id)?.name}, reference ${reference.trim()}`);
  });
}
