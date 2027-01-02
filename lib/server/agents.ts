import { findService, inr, SERVICES, yearOne } from "@/lib/catalog";
import { DAY, devPool, split } from "@/lib/rules";
import { CITIES, SKILLS } from "@/lib/site";
import { chaseBills, makeBills, syncPayments } from "./billing";
import { backUp } from "./backup";
import { all, get, log, Problem, run, setSetting, setting } from "./db";
import { retryForwards } from "./forward";
import { readPullRequest } from "./github";
import { deliver } from "./messages";
import { sendBriefing, snapshot } from "./briefing";
import {
  activeTasks, addTasks, answerTicket, balance, billName, billTotal, CHECKS, decidePayout, findLead, findTask, findUser, id, leadProject, listProjects, MAX_ACTIVE_TASKS,
  notify, payInvoice, payoutBlock, projectBills, projectStep, projectTasks, rejectClaim, requestPayout, reviewTask, setLeadStatus, setUserStatus, takeTask, tellClient, type Invoice, type Lead, type Payout, type Task, type TaskInput, type Ticket, type User,
} from "./store";
import { githubOf, type Best } from "./github";
import { object, think, writtenBy } from "./think";

export type Mode = "off" | "ask" | "auto";
type Kind = "screen" | "triage" | "quote" | "plan" | "assign" | "review" | "payout" | "nudge" | "handover" | "support" | "claim" | "post" | "update" | "praise" | "lesson";

export const DEPARTMENTS = [
  { key: "sales", name: "Sales" }, { key: "marketing", name: "Marketing" }, { key: "customer", name: "Customers" },
  { key: "operations", name: "Operations" }, { key: "office", name: "Back office" }, { key: "insight", name: "Insight" },
] as const;
export type Department = (typeof DEPARTMENTS)[number]["key"];

export interface AgentInfo {
  key: string; kind: Kind; name: string; dept: Department; job: string; mode: Mode; locked?: string; modes?: Mode[];
  /** The rest of its job card. */
  when: string; reads: string; never: string;
}

/** In the order they run. */
export const AGENTS: AgentInfo[] = [
  { key: "triage", kind: "triage", name: "Lead desk", dept: "sales", job: "Reads every new enquiry, scores it and filters out junk.", mode: "auto", when: "As soon as an enquiry or a scout's lead arrives", reads: "What the business wrote, its type and city", never: "Deletes a lead or contacts anyone" },
  { key: "quotes", kind: "quote", name: "Quote writer", dept: "sales", job: "Writes the quote message for each good lead, at brochure prices.", mode: "auto", when: "When a lead has been checked", reads: "The lead's notes and our price list", never: "Chooses a price or gives a discount" },
  { key: "planner", kind: "plan", name: "Planner", dept: "operations", job: "Splits a won project into pieces of work with pay and days.", mode: "ask", when: "When a client says yes", reads: "The solution and the client's notes", never: "Goes over the 40% set aside for developers" },
  { key: "staffing", kind: "assign", name: "Staffing", dept: "operations", job: "Matches work nobody has taken for a day with a developer who has the skill.", mode: "ask", when: "When work has been open for a day", reads: "Skills and how busy each developer is", never: "Uses AI to choose who gets paid work" },
  { key: "nudges", kind: "nudge", name: "Follow-ups", dept: "sales", job: "Reminds quiet clients on day 3 and 7, scouts about their leads, and developers about due dates. Closes website leads after 30 silent days.", mode: "auto", when: "Every few minutes, when something has gone quiet", reads: "Dates of leads, quotes and work", never: "Reminds anyone twice about the same thing" },
  { key: "billing", kind: "claim", name: "Billing", dept: "office", job: "Makes every bill on time, takes online payments, sends reminders and tells you when a call is needed.", mode: "auto", modes: ["auto", "off"], when: "On each due date, and 1, 4 and 10 days after", reads: "Agreed prices and payments", never: "Marks a UPI payment as received without you" },
  { key: "handover", kind: "handover", name: "Handover", dept: "operations", job: "Notices when all work on a project is approved and hands it over. That starts the client's final bill.", mode: "ask", when: "When the last piece of work is approved", reads: "The state of each piece of work", never: "Hands over unfinished work" },
  { key: "support", kind: "support", name: "Support desk", dept: "customer", job: "Answers client questions. Even when it works alone, it asks you about complaints, prices, discounts and anything it is not sure of. Needs AI.", mode: "ask", when: "When a client asks something on their page", reads: "The question, their solution, bills and progress", never: "Promises a discount, a refund or a date" },
  { key: "updates", kind: "update", name: "Client updates", dept: "operations", job: "Every Friday, tells each client whose project is being built what is done and what comes next.", mode: "ask", when: "Every Friday", reads: "Finished and open pieces of work", never: "Promises a finish date" },
  { key: "praise", kind: "praise", name: "Review asker", dept: "customer", job: "Asks a happy client for a Google review two weeks after handover. Needs our review link under Settings.", mode: "ask", when: "14 days after handover", reads: "Bills and open questions", never: "Asks a client with a late bill or an open question" },
  { key: "care", kind: "nudge", name: "Client care", dept: "customer", job: "Tells you which client to call: a question left open for a day, or the first month after handover.", mode: "ask", modes: ["ask", "off"], when: "Every few minutes", reads: "Open questions and handover dates", never: "Calls or writes to a client" },
  { key: "posts", kind: "post", name: "Post writer", dept: "marketing", job: "Writes three posts about our services every week, ready to copy to Instagram or WhatsApp.", mode: "ask", when: "At the start of each week", reads: "Our own service list, nothing about clients", never: "Publishes by itself, or invents a price or a customer" },
  { key: "welcome", kind: "screen", name: "Applications", dept: "operations", job: "Reads each developer's GitHub, best work and form, and recommends yes or no.", mode: "ask", locked: "Letting someone in is always your decision.", when: "When someone applies", reads: "Their form and public GitHub projects", never: "Lets anyone in or turns anyone away" },
  { key: "qa", kind: "review", name: "Quality check", dept: "operations", job: "Goes through handed-in work and the checklist before you approve it.", mode: "ask", locked: "Approving work releases pay, so it is always your decision.", when: "When a developer hands in work", reads: "The brief, the checklist and the code changes", never: "Runs the code or releases pay" },
  { key: "payouts", kind: "payout", name: "Payouts", dept: "office", job: "Adds up what each person is owed, takes off TDS and prepares the payout.", mode: "ask", locked: "Money only moves when you approve it.", when: "Once a month for each person", reads: "What each person has earned", never: "Sends money" },
  { key: "lessons", kind: "lesson", name: "Win-loss reader", dept: "insight", job: "Looks at won and lost leads once a month and gives the Lead desk and Quote writer up to three lessons. Waits for 10 closed leads.", mode: "ask", modes: ["ask", "off"], when: "Once a month", reads: "Counts of won and lost leads", never: "Changes prices" },
  { key: "briefing", kind: "nudge", name: "Morning briefing", dept: "insight", job: "Writes a short summary every morning at 8, and emails it to the founders.", mode: "auto", modes: ["auto", "off"], when: "Every morning at 8", reads: "Yesterday's numbers", never: "Uses AI for numbers" },
  { key: "backup", kind: "nudge", name: "Backup", dept: "office", job: "Saves a copy of all data every day and keeps the last 14.", mode: "auto", modes: ["auto", "off"], when: "Once a day, even when the agents are paused", reads: "The database", never: "Sends data anywhere" },
  { key: "sender", kind: "nudge", name: "Sender", dept: "office", job: "Sends messages to clients by WhatsApp or email, between 9 in the morning and 8 in the evening. On “Asks me first” they wait in your inbox.", mode: "auto", modes: ["auto", "ask"], when: "Between 9 am and 8 pm", reads: "Messages the other agents prepared", never: "Sends the same message twice" },
];

export const modesOf = (agent: AgentInfo): Mode[] => agent.modes ?? (agent.locked ? ["ask", "off"] : ["auto", "ask", "off"]);
export const modeOf = (agent: AgentInfo): Mode => {
  const saved = setting(`agent-${agent.key}`, agent.mode) as Mode;
  return modesOf(agent).includes(saved) ? saved : agent.mode;
};
export function setMode(who: string, key: string, mode: Mode) {
  const agent = AGENTS.find((a) => a.key === key);
  if (!agent || !["off", "ask", "auto"].includes(mode)) throw new Problem("Unknown agent.");
  if (!modesOf(agent).includes(mode)) throw new Problem(agent.locked ?? "This agent cannot work that way.");
  setSetting(`agent-${key}`, mode);
  log(who, `Set ${agent.name} to ${mode}`);
}

/* One switch for all of them ------------------------------------------------ */

export const paused = () => setting("agents-paused", "") === "1";
export function setPaused(who: string, on: boolean) {
  setSetting("agents-paused", on ? "1" : "");
  log(who, on ? "Paused all agents" : "Started the agents again");
}
/** "auto" gives every agent as much freedom as it may have. The locked ones still ask. */
export function setAll(who: string, mode: "auto" | "ask") {
  for (const agent of AGENTS) {
    if (modesOf(agent).includes(mode)) setSetting(`agent-${agent.key}`, mode);
    else setSetting(`agent-${agent.key}`, modesOf(agent)[0]);
  }
  setSetting("agents-paused", "");
  log(who, mode === "auto" ? "Turned autopilot on" : "Set every agent to ask first");
}
/** Which of the three the whole company is on right now, or "mixed". */
export function autopilot(): "auto" | "ask" | "paused" | "mixed" {
  if (paused()) return "paused";
  for (const mode of ["auto", "ask"] as const)
    if (AGENTS.every((a) => modeOf(a) === (modesOf(a).includes(mode) ? mode : modesOf(a)[0]))) return mode;
  return "mixed";
}

export interface Action {
  id: string; agent: string; kind: Kind; ref: string; title: string; reason: string; payload: string; engine: string;
  status: "pending" | "done" | "dismissed" | "failed"; decided_by: string; created_at: number; decided_at: number | null;
}
interface Draft { ref: string; title: string; reason: string; payload: Record<string, unknown>; engine: string; ask?: boolean }

/** SQL that skips what was already suggested, so old items never crowd out new ones. */
const fresh = (kind: Kind, ref: string) => `NOT EXISTS (SELECT 1 FROM actions a WHERE a.kind = '${kind}' AND a.ref = ${ref})`;
const known = (kind: Kind, ref: string) => Boolean(get("SELECT 1 FROM actions WHERE kind = ? AND ref = ?", kind, ref));

/* What each approval does -------------------------------------------------- */

function apply(who: string, action: Pick<Action, "kind" | "ref" | "payload">) {
  const data = JSON.parse(action.payload);
  switch (action.kind) {
    case "triage": {
      const lead = findLead(action.ref);
      if (!lead) return;
      run("UPDATE leads SET score = ?, score_why = ?, status = CASE WHEN status = 'new' AND ? THEN 'verified' ELSE status END, updated_at = ? WHERE id = ?", data.score, data.why, data.good ? 1 : 0, Date.now(), lead.id);
      return;
    }
    case "quote": {
      const lead = findLead(action.ref);
      if (!lead || lead.status === "won" || lead.status === "lost") return;
      run("UPDATE leads SET quote = ?, service = ?, status = CASE WHEN status = 'verified' THEN 'quoted' ELSE status END, updated_at = ? WHERE id = ?", data.message, data.service, Date.now(), action.ref);
      tellClient(lead.id, `quote:${lead.id}`, lead.id, `Your quote for ${findService(data.service)?.title ?? "our service"}`, `your ${findService(data.service)?.name ?? ""} quote is ready. You can see the price, ask questions or say yes on your page.`, data.message);
      return;
    }
    case "plan":
      if (projectTasks(action.ref).length) throw new Problem("This project already has work planned.");
      return addTasks(who, action.ref, data.tasks as TaskInput[]);
    case "assign":
      takeTask(who, action.ref, data.devId);
      return notify(data.devId, `You were matched with “${findTask(action.ref)?.title}”. If it does not suit you, give it back from My work.`);
    case "review":
      return reviewTask(who, data.taskId, data.ok, data.note);
    case "payout":
      return decidePayout(who, action.ref, true);
    case "screen":
      return setUserStatus(who, action.ref, data.ok ? "active" : "declined");
    case "handover":
      return projectStep(who, action.ref, "handover");
    case "support":
      return answerTicket(who, action.ref, data.answer);
    case "claim":
      return payInvoice(who, data.billId, `UPI ${data.reference}`);
    case "update":
    case "praise":
      return tellClient(data.leadId, `${action.kind}:${action.ref}`, data.leadId, data.subject, data.brief);
    case "lesson":
      return void setSetting("lessons", JSON.stringify(data.lessons));
    case "post":
      // Approved posts are listed on the dashboard, ready to copy.
      return;
    case "nudge":
      if (data.userId) notify(data.userId, data.text);
      if (data.client) tellClient(action.ref.split(":")[0], `chase:${action.ref}`, action.ref.split(":")[0], "About your quote", data.client);
      if (data.close) setLeadStatus(who, action.ref.split(":")[0], "lost");
  }
}

const finish = (actionId: string, status: Action["status"], who: string) =>
  run("UPDATE actions SET status = ?, decided_by = ?, decided_at = ? WHERE id = ? AND status = 'pending'", status, who, Date.now(), actionId);

function propose(agent: AgentInfo, draft: Draft) {
  const action = { id: id(), kind: agent.kind, ref: draft.ref, payload: JSON.stringify(draft.payload) };
  run(
    "INSERT OR IGNORE INTO actions (id, agent, kind, ref, title, reason, payload, engine, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    action.id, agent.key, agent.kind, draft.ref, draft.title, draft.reason, action.payload, draft.engine, Date.now(),
  );
  if (modeOf(agent) !== "auto" || draft.ask) return;
  try {
    apply(agent.name, action);
    finish(action.id, "done", agent.name);
  } catch (error) {
    finish(action.id, "failed", agent.name);
    log(agent.name, `Could not finish “${draft.title}”: ${error instanceof Error ? error.message : error}`);
  }
}

export function decide(who: string, actionId: string, ok: boolean) {
  const action = get<Action>("SELECT * FROM actions WHERE id = ? AND status = 'pending'", actionId);
  if (!action) throw new Problem("This was already decided.");
  if (ok) apply(who, action);
  else if (action.kind === "payout") decidePayout(who, action.ref, false);
  else if (action.kind === "claim") rejectClaim(JSON.parse(action.payload).billId);
  finish(actionId, ok ? "done" : "dismissed", who);
  log(who, `${ok ? "Approved" : "Dismissed"}: ${action.title}`);
}

/** Drops suggestions that no longer apply because someone already handled the thing by hand. */
function tidy() {
  const stale: Partial<Record<Kind, string>> = {
    handover: "NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = actions.ref AND p.status = 'building') OR EXISTS (SELECT 1 FROM tasks t WHERE t.project_id = actions.ref AND t.status NOT IN ('approved','dropped'))",
    support: "NOT EXISTS (SELECT 1 FROM tickets t WHERE t.id = actions.ref AND t.status = 'open')",
    claim: "NOT EXISTS (SELECT 1 FROM invoices i WHERE actions.ref = i.id || ':' || i.claim || ':' || i.claim_wrong AND i.status = 'due')",
    review: "NOT EXISTS (SELECT 1 FROM tasks t WHERE t.status = 'review' AND actions.ref = t.id || ':' || t.submissions)",
    assign: "NOT EXISTS (SELECT 1 FROM tasks t WHERE t.id = actions.ref AND t.status = 'open')",
    screen: "NOT EXISTS (SELECT 1 FROM users u WHERE u.id = actions.ref AND u.status = 'pending')",
    payout: "NOT EXISTS (SELECT 1 FROM payouts p WHERE p.id = actions.ref AND p.status = 'proposed')",
    plan: "(EXISTS (SELECT 1 FROM tasks t WHERE t.project_id = actions.ref AND t.status != 'dropped') OR EXISTS (SELECT 1 FROM projects p WHERE p.id = actions.ref AND p.status != 'building'))",
    quote: "NOT EXISTS (SELECT 1 FROM leads l WHERE l.id = actions.ref AND l.status = 'verified')",
    triage: "NOT EXISTS (SELECT 1 FROM leads l WHERE l.id = actions.ref AND l.status = 'new')",
  };
  for (const [kind, gone] of Object.entries(stale))
    run(`UPDATE actions SET status = 'dismissed', decided_by = 'No longer needed', decided_at = ? WHERE kind = ? AND status = 'pending' AND (${gone})`, Date.now(), kind);
}
export function pendingActions() {
  tidy();
  return all<Action>("SELECT * FROM actions WHERE status = 'pending' ORDER BY kind = 'payout' DESC, kind = 'review' DESC, created_at");
}
export const recentActions = (limit = 40) => all<Action>("SELECT * FROM actions WHERE status != 'pending' ORDER BY decided_at DESC LIMIT ?", limit);

/* How each agent works out what to suggest --------------------------------- */

const text = { type: "string" };
const clip = (value: string, max: number) => value.trim().slice(0, max);
const BATCH = 10;

async function triage(agent: AgentInfo) {
  for (const lead of all<Lead>(`SELECT * FROM leads WHERE status = 'new' AND score IS NULL AND ${fresh("triage", "leads.id")} ORDER BY created_at LIMIT ?`, BATCH)) {
    const ruled = scoreLead(lead);
    const ai = await think<{ good: boolean; score: number; why: string }>(
      "Judge this enquiry. good = a real local business we could serve. score = 0 to 100, how likely it is to buy soon. why = one sentence for the founders. Missing details lower the score but do not make a lead bad. Mark good=false only for spam, tests, abuse or something we clearly do not do.",
      { business: lead.business, category: lead.category, city: lead.city, wants: findService(lead.service)?.name ?? "", notes: lead.notes, cameFrom: lead.source, workingContactGiven: ruled.contactOk, lessonsFromPastDeals: lessons() },
      object({ good: { type: "boolean" }, score: { type: "integer" }, why: text }),
      { agent: agent.key },
    );
    const result = ai ? { good: ai.good, score: Math.max(0, Math.min(100, ai.score)), why: clip(ai.why, 300) } : ruled;
    propose(agent, { ref: lead.id, title: `${lead.business}: ${result.good ? "looks real" : "looks like junk"} (${result.score}/100)`, reason: result.why, payload: { good: result.good, score: result.score, why: result.why }, engine: writtenBy(ai) });
  }
}

export function scoreLead(lead: Pick<Lead, "business" | "contact" | "city" | "service" | "category" | "notes" | "source" | "scout_id">) {
  const digits = lead.contact.replace(/\D/g, "").slice(-10);
  const contactOk = lead.contact.includes("@") || /^[6-9]\d{9}$/.test(digits);
  const junk = /\b(test|asdf|qwerty|crypto|casino|backlinks?|loan offer)\b/i.test(`${lead.business} ${lead.notes}`) || /^(\d)\1{9}$/.test(digits);
  const parts: [boolean, number, string][] = [
    [contactOk, 25, "working contact"],
    [CITIES.slice(0, 4).includes(lead.city), 25, `in ${lead.city}`],
    [Boolean(lead.service), 20, "knows what they want"],
    [Boolean(lead.scout_id), 15, "met by a scout"],
    [Boolean(lead.category), 5, "type of business given"],
    [lead.notes.length > 20, 10, "explained the need"],
  ];
  const good = contactOk && !junk;
  const score = good ? parts.reduce((sum, [ok, points]) => sum + (ok ? points : 0), 0) : 5;
  const why = junk ? "The text looks like a test or an advert." : !contactOk ? "The phone number does not look like a real mobile number." : `Counted for it: ${parts.filter(([ok]) => ok).map((p) => p[2]).join(", ")}.`;
  return { good, score, why, contactOk };
}

const GUESS: Record<string, string> = {
  "Restaurant or cafe": "restaurant", Bakery: "pos", "Supermarket or grocery": "supermarket", "Retail shop": "pos", "Medical store": "pos", Clinic: "clinic",
};

/** The priced lines of a bill built in the calculator. More than one means several solutions or extras, which a standard quote would leave out. */
const ownBill = (lead: Lead) => (lead.source === "calculator" ? lead.notes.split("\n").filter((l) => /: ₹[\d,]+/.test(l)) : []);

async function quotes(agent: AgentInfo) {
  for (const lead of all<Lead>(`SELECT * FROM leads WHERE status = 'verified' AND quote = '' AND ${fresh("quote", "leads.id")} ORDER BY created_at LIMIT ?`, BATCH)) {
    const bill = ownBill(lead);
    if (bill.filter((l) => !l.startsWith("First year")).length > 1) {
      const ref = `${lead.id}:bill`;
      if (!known("nudge", ref)) propose({ ...agent, kind: "nudge" }, { ref, title: `Agree a price with ${lead.business}`, reason: `They built their own bill with more than one item, so no standard quote was sent:\n${bill.map((l) => `• ${l}`).join("\n")}\nCall them. When they agree, open Leads, press “They said yes” and enter the full amounts.`, payload: {}, engine: "rules", ask: true });
      continue;
    }
    const guess = findService(lead.service) ?? findService(GUESS[lead.category] ?? "website")!;
    const ai = await think<{ service: string; opening: string; benefits: string[] }>(
      `Prepare a WhatsApp quote for this business. service = the solution that fits best (keep "${guess.slug}" unless the notes clearly ask for another). opening = one or two sentences that show we understood their need. benefits = exactly three short points, taken only from the chosen solution's list. Do not mention any price: it is added afterwards.`,
      { business: lead.business, category: lead.category, notes: lead.notes, lessonsFromPastDeals: lessons(), solutions: SERVICES.map((s) => ({ service: s.slug, for: s.who, includes: s.includes })) },
      object({ service: { type: "string", enum: SERVICES.map((s) => s.slug) }, opening: text, benefits: { type: "array", items: text } }),
      { agent: agent.key },
    );
    const service = (ai && findService(ai.service)) || guess;
    const message = [
      `Hello${lead.person ? ` ${lead.person}` : ""}, this is FreeLanZZers.`,
      ai ? clip(ai.opening, 400) : `Thank you for telling us about ${lead.business}. Here is what we suggest.`,
      `*${service.title}*\n${(ai?.benefits.length ? ai.benefits.slice(0, 3).map((b) => clip(b, 140)) : service.why.slice(0, 3)).map((b) => `• ${b}`).join("\n")}`,
      `Start-up amount: ${inr(service.startup)} (once, covers the first 12 months of set-up, data import and training)\nMonthly bill: ${inr(service.monthly)}\nFirst year in total: ${inr(yearOne(service))}, before GST`,
      "Shall we show you a demo at your shop this week?",
    ].join("\n\n");
    propose(agent, { ref: lead.id, title: `Quote for ${lead.business}: ${service.name}`, reason: message, payload: { service: service.slug, message }, engine: writtenBy(ai) });
  }
}

const PLAN: { title: string; brief: string; skill: (s: string[]) => string; weight: number; days: number }[] = [
  { title: "Set-up and branding", brief: "Create the client's workspace from our template. Add their logo, colours, users and settings.", skill: (s) => s[0], weight: 25, days: 3 },
  { title: "Data import and configuration", brief: "Import the client's products, menu, patients or pages. Set prices, taxes, roles and devices, and check totals against their own list.", skill: (s) => s[1] ?? s[0], weight: 45, days: 5 },
  { title: "Full test and fixes", brief: "Run every flow in the plan with real examples on a phone and a computer. Fix what fails and write down what was tested.", skill: () => "Testing", weight: 30, days: 3 },
];

async function planner(agent: AgentInfo) {
  for (const project of listProjects().filter((p) => p.status === "building")) {
    if (known("plan", project.id) || projectTasks(project.id).length) continue;
    const service = findService(project.service)!;
    const lead = findLead(project.lead_id);
    const pool = devPool(project.startup);
    const ai = await think<{ tasks: { title: string; brief: string; skill: string; share: number; days: number }[]; why: string }>(
      "Split this installation into 2 to 4 pieces of work that different student developers can do on their own. We configure our existing product: do not plan to build it from nothing. title = short. brief = two or three sentences saying what done looks like, without the client's name. share = this piece's percent of the total pay. days = working days, 1 to 10. why = one sentence for the founders.",
      { solution: service.title, includes: service.includes, clientNotes: lead?.notes ?? "", usefulSkills: service.skills },
      object({
        tasks: { type: "array", items: object({ title: text, brief: text, skill: { type: "string", enum: SKILLS }, share: { type: "integer" }, days: { type: "integer" } }) },
        why: text,
      }),
      { agent: agent.key },
    );
    const usable = ai && ai.tasks.length >= 2 && ai.tasks.length <= 5 && ai.tasks.every((t) => t.share > 0 && t.title && t.brief);
    const items = usable ? ai.tasks : PLAN.map((t) => ({ title: t.title, brief: t.brief, skill: t.skill(service.skills), share: t.weight, days: t.days }));
    const pay = split(pool, items.map((t) => t.share));
    const tasks: TaskInput[] = items.map((t, i) => ({ title: clip(t.title, 100), brief: clip(t.brief, 800), skill: t.skill, pay: pay[i], days: Math.max(1, Math.min(14, t.days)) }));
    if (tasks.some((t) => t.pay < 1)) continue;
    propose(agent, {
      ref: project.id, title: `Work plan for ${project.business}`,
      reason: `${usable ? clip(ai.why, 300) : `Our standard ${service.name} installation.`}\n${tasks.map((t) => `• ${t.title}: ${inr(t.pay)}, ${t.days} days, ${t.skill}`).join("\n")}`,
      payload: { tasks }, engine: usable ? writtenBy(ai) : "rules",
    });
  }
}

/** No AI here: picking who gets paid work should be easy to explain. */
function staffing(agent: AgentInfo) {
  const waiting = all<Task>(`SELECT t.* FROM tasks t JOIN projects p ON p.id = t.project_id WHERE t.status = 'open' AND p.advance_at < ? AND t.created_at < ? AND ${fresh("assign", "t.id")} ORDER BY t.created_at LIMIT ?`, Date.now() - DAY, Date.now() - DAY, BATCH);
  const planned = new Map<string, number>();
  for (const task of waiting) {
    const best = all<User>("SELECT * FROM users WHERE role = 'dev' AND status = 'active'")
      .filter((d) => (JSON.parse(d.skills) as string[]).includes(task.skill))
      .map((d) => ({ d, busy: activeTasks(d.id) + (planned.get(d.id) ?? 0), done: Number(get<{ n: number }>("SELECT COUNT(*) AS n FROM tasks WHERE dev_id = ? AND status = 'approved'", d.id)?.n) }))
      .filter((x) => x.busy < MAX_ACTIVE_TASKS)
      .sort((a, b) => a.busy - b.busy || a.done - b.done)[0];
    if (!best) continue;
    planned.set(best.d.id, (planned.get(best.d.id) ?? 0) + 1);
    propose(agent, {
      ref: task.id, title: `Give “${task.title}” to ${best.d.name}`,
      reason: `Knows ${task.skill}, has ${best.busy} active ${best.busy === 1 ? "piece" : "pieces"} of work and ${best.done} finished. The work has been open for over a day.`,
      payload: { devId: best.d.id }, engine: "rules",
    });
  }
}

async function quality(agent: AgentInfo) {
  for (const task of all<Task>(`SELECT * FROM tasks WHERE status = 'review' AND ${fresh("review", "tasks.id || ':' || tasks.submissions")} ORDER BY created_at LIMIT ?`, BATCH)) {
    const ref = `${task.id}:${task.submissions}`;
    const ticked = JSON.parse(task.checks) as string[];
    const missing = CHECKS.filter((c) => !ticked.includes(c));
    const pull = await readPullRequest(task.link);
    const ai = await think<{ ok: boolean; note: string }>(
      `A developer handed in this work. ${pull ? "The code changes from their GitHub pull request are included, possibly cut short. Check that they fit the brief, and look for bugs, secrets in the code and anything unrelated." : "You cannot open the link, so compare only the brief, their note and the checklist."} ok = everything in the brief is covered, nothing on the checklist is missing and you found no real problem. note = feedback to the developer, one to three sentences: say exactly what is missing or wrong, or thank them. Never claim that you ran the work.`,
      { pullRequest: pull, title: task.title, brief: task.brief, developerNote: task.note, checklistDone: ticked, checklistMissing: missing },
      object({ ok: { type: "boolean" }, note: text }),
      { agent: agent.key },
    );
    const ok = missing.length === 0 && (ai ? ai.ok : task.note.length >= 20);
    const note = ai?.note ? clip(ai.note, 600) : missing.length ? `Please finish these first: ${missing.join("; ")}.` : ok ? "Thank you. Everything on the checklist is done." : "Please add a short note on what you built and tested.";
    propose(agent, {
      ref, title: `${ok ? "Approve" : "Send back"} “${task.title}” by ${findUser(task.dev_id!)?.name}${ok ? ` and add ${inr(task.pay)} to their balance` : ""}`,
      reason: `${note}\n${pull ? `Pull request: ${pull.state}, ${pull.files} files, +${pull.added} −${pull.removed}. ${ai ? "AI read the changes but did not run them." : "Nobody has read the changes yet."}` : "This check covers the note and checklist only."} Open the work yourself: ${task.link}`,
      payload: { taskId: task.id, ok, note }, engine: writtenBy(ai),
    });
  }
}

function payouts(agent: AgentInfo) {
  for (const user of all<User>("SELECT * FROM users WHERE role != 'hq' AND status IN ('active','paused')")) {
    const recent = get("SELECT 1 FROM payouts WHERE user_id = ? AND created_at > ?", user.id, Date.now() - 28 * DAY);
    if (!recent && balance(user.id) > 0 && !payoutBlock(user)) requestPayout(agent.name, user.id);
  }
  for (const payout of all<Payout>("SELECT * FROM payouts WHERE status = 'proposed'")) {
    if (known("payout", payout.id)) continue;
    const lines = all<{ label: string; amount: number }>("SELECT label, amount FROM ledger WHERE payout_id = ? ORDER BY created_at", payout.id);
    const adds = lines.reduce((sum, l) => sum + l.amount, 0) === payout.gross;
    propose(agent, {
      ref: payout.id, title: `Pay ${findUser(payout.user_id)?.name} ${inr(payout.net)}`,
      reason: `${lines.map((l) => `• ${l.label}: ${inr(l.amount)}`).join("\n")}\nTotal ${inr(payout.gross)}, TDS ${inr(payout.tds)}, to send ${inr(payout.net)}.${adds ? "" : " Warning: the lines do not add up to the total. Do not pay this."}`,
      payload: {}, engine: "rules",
    });
  }
}

async function applications(agent: AgentInfo) {
  for (const user of all<User>(`SELECT * FROM users WHERE status = 'pending' AND applied = 1 AND ${fresh("screen", "users.id")} ORDER BY created_at LIMIT ?`, BATCH)) {
    const skills = JSON.parse(user.skills) as string[];
    // Sign-up asks for four things only. The rest is filled in later, so its absence is never held against anyone.
    const later = [!user.about && "a few words about themselves", user.role === "dev" && !skills.length && "skills"].filter(Boolean) as string[];
    const code = githubOf(user.id);
    const best = JSON.parse(user.best) as Best[];
    const ai = await think<{ ok: boolean; why: string }>(
      `Someone applied as a ${user.role === "dev" ? "student developer" : "local scout who introduces businesses to us"}. Recommend yes or no from what they wrote. We welcome beginners who show interest. Say no only for spam or nonsense. Our sign-up form is short, so people often have not filled in notYetFilledIn: mention it, but never say no because of it. why = one or two sentences for the founders. You cannot open links, so do not judge their content.`,
      { about: user.about, skills, city: user.city, gaveLink: Boolean(user.link), notYetFilledIn: later, gaveResume: Boolean(user.resume), bestWork: best.map((b) => ({ name: b.name, about: b.about })), github: code && { publicProjects: code.total, contributionsLastYear: code.contributions, mergedPullRequests: code.merged, languages: code.languages, recent: code.repos.filter((r) => !r.fork).slice(0, 12).map((r) => ({ name: r.name, about: r.about, language: r.language, commits: r.commits, stars: r.stars, topics: r.topics })) } },
      object({ ok: { type: "boolean" }, why: text }),
      { agent: agent.key },
    );
    const ok = ai ? ai.ok : Boolean(user.phone);
    const facts = [user.city, skills.join(", "), code ? `GitHub ${code.login}: ${code.total} public projects, ${code.contributions} contributions in a year${code.languages.length ? `, mostly ${code.languages.slice(0, 3).map((l) => l.name).join(", ")}` : ""}` : user.link || (user.role === "dev" && "No GitHub details"), best.length > 0 && `Best work: ${best.map((b) => b.name).join(", ")}`, user.resume && "Resume attached"].filter(Boolean).join(" · ");
    propose(agent, {
      ref: user.id, title: `${ok ? "Accept" : "Decline"} ${user.name} as a ${user.role === "dev" ? "developer" : "scout"}`,
      reason: `${ai ? clip(ai.why, 400) : !user.phone ? "There is no phone number." : later.length ? `A short call would help. Not filled in yet: ${later.join(", ")}.` : "The profile is complete."}${facts ? `\n${facts}` : ""}${user.about ? `\n“${clip(user.about, 300)}”` : ""}`,
      payload: { ok }, engine: writtenBy(ai),
    });
  }
}

function nudges(agent: AgentInfo) {
  const now = Date.now();
  for (const lead of all<Lead>("SELECT * FROM leads WHERE status IN ('verified','quoted') AND updated_at < ? ORDER BY updated_at LIMIT 500", now - 3 * DAY)) {
    const quiet = Math.floor((now - lead.updated_at) / DAY);
    const once = (what: string) => `${lead.id}:${what}:${lead.updated_at}`;
    // Our own quote has to reach them before we can ask about it.
    const reached = !get("SELECT 1 FROM messages WHERE ref = ? AND status = 'waiting'", lead.id);
    const step = quiet >= 7 ? 7 : 3;
    if (lead.status === "quoted" && reached && quiet < 20 && !known("nudge", once(`client${step}`)))
      propose(agent, {
        ref: once(`client${step}`), title: `Ask ${lead.business} about the quote`, reason: `Quiet for ${quiet} days.`, engine: "rules",
        payload: { client: step === 3 ? "did you get a chance to look at your quote? If anything is unclear, ask us on your page." : "your quote is still open. You can say yes, ask a question or tell us it is not for you, all on your page." },
      });
    if (lead.scout_id) {
      if (quiet < 4) continue;
      // One reminder a week for as long as nothing moves.
      const ref = once(String(Math.floor(quiet / 7)));
      const words = lead.status === "quoted" ? "has a quote and has been quiet" : "has been waiting";
      if (!known("nudge", ref)) propose(agent, { ref, title: `Remind the scout about ${lead.business}`, reason: `Quiet for ${quiet} days.`, payload: { userId: lead.scout_id, text: `${lead.business} ${words} for ${quiet} days. A short visit or call this week could close it.` }, engine: "rules" });
    } else if (quiet >= 30) {
      if (!known("nudge", once("close"))) propose(agent, { ref: once("close"), title: `Close ${lead.business}`, reason: `No sign of interest for ${quiet} days. You can open it again under Leads.`, payload: { close: true }, engine: "rules" });
    } else if (quiet >= 10 && !known("nudge", once("call")))
      propose(agent, { ref: once("call"), title: `Call ${lead.business}`, reason: `This enquiry came from our website, so no scout is following it. It has been quiet for ${quiet} days.`, payload: {}, engine: "rules", ask: true });
  }
  for (const task of all<Task>("SELECT * FROM tasks WHERE status IN ('doing','changes') AND due_at < ? LIMIT 500", now + DAY)) {
    const late = task.due_at! < now;
    const ref = `${task.id}:${task.due_at}:${late ? "late" : "soon"}`;
    if (known("nudge", ref)) continue;
    propose(agent, { ref, title: `Remind ${findUser(task.dev_id!)?.name} about “${task.title}”`, reason: late ? "It is past its due date." : "It is due within a day.", payload: { userId: task.dev_id, text: late ? `“${task.title}” is past its due date. Hand it in, or tell HQ if you are stuck.` : `“${task.title}” is due within a day.` }, engine: "rules" });
  }
}

async function billing(agent: AgentInfo) {
  await syncPayments();
  makeBills();
  chaseBills();
  for (const b of all<Invoice & { business: string }>("SELECT i.*, p.business FROM invoices i JOIN projects p ON p.id = i.project_id WHERE i.status = 'due' AND i.claim != ''")) {
    const ref = `${b.id}:${b.claim}:${b.claim_wrong}`;
    if (known("claim", ref)) continue;
    propose(agent, {
      ref, title: `Did ${inr(billTotal(b))} from ${b.business} arrive?`, reason: `${billName(b)}. They say they paid by UPI with reference ${b.claim}. Look for it in your bank before you say yes.`,
      payload: { billId: b.id, reference: b.claim }, engine: "rules", ask: true,
    });
  }
}

function handover(agent: AgentInfo) {
  for (const p of listProjects().filter((x) => x.status === "building" && x.advance_at)) {
    const tasks = projectTasks(p.id);
    if (!tasks.length || tasks.some((t) => t.status !== "approved") || known("handover", p.id)) continue;
    propose(agent, { ref: p.id, title: `Hand over ${p.business}`, reason: `All ${tasks.length} pieces of work are approved. Handing over tells the client, sends the second half of the start-up bill and starts their monthly bills a month from now.`, payload: {}, engine: "rules" });
  }
}

/** Prices, complaints and Indian languages always go to a person, whatever the AI thinks of its own answer. */
const forPerson = (question: string) => /discount|reduce|cheaper|refund|money back|cancel|legal|complain|not work|broken|problem|error|[\u0900-\u0D7F]/i.test(question);

const SCRIPTS = [/[\u0900-\u097F]/, /[\u0B80-\u0BFF]/, /[\u0C00-\u0C7F]/, /[\u0C80-\u0CFF]/, /[\u0D00-\u0D7F]/];
/** Free AI sometimes slips letters of another language into Malayalam or Kannada. "WhatsApp" with a local ending is fine, English letters after local ones are not. */
export const garbled = (answer: string) => SCRIPTS.filter((s) => s.test(answer)).length > 1 || /[\u0900-\u0D7F][A-Za-z]/.test(answer);

async function support(agent: AgentInfo) {
  for (const ticket of all<Ticket>(`SELECT * FROM tickets WHERE status = 'open' AND ${fresh("support", "tickets.id")} ORDER BY created_at LIMIT ?`, BATCH)) {
    const lead = findLead(ticket.lead_id)!;
    const project = leadProject(lead.id);
    const service = findService(lead.service);
    const ask = () => think<{ answer: string; sure: boolean }>(
      "A client asked us this on their private page. Write the answer we send back, in two to five short sentences, in the language they wrote in. For Malayalam or Kannada, use only that script, apart from names like WhatsApp and UPI. Use only the facts given here. Never say that something works with their device or software unless the facts say so. sure = true only when these facts fully answer the question. sure = false for complaints, faults, discounts, refunds, legal or medical matters, anything we would have to do or promise, and anything you do not know. When unsure, still write a kind reply that says a person will look at it.",
      {
        question: ticket.question,
        facts: {
          solution: service && { name: service.title, startup: inr(service.startup), monthly: inr(service.monthly), includes: service.includes, extras: service.addOns.map((a) => `${a.name}: ${inr(a.price)} ${a.per === "month" ? "a month" : "once"}`), note: service.note },
          rules: ["Prices exclude GST.", "The client pays half the start-up amount to begin and the other half after handover, once 10 live transactions have gone through.", "Monthly bills start one month after handover.", "Bills are paid on this same page."],
          stage: project ? project.status : "quote sent, not accepted yet",
          work: project && projectTasks(project.id).map((t) => ({ part: t.title, done: t.status === "approved" })),
          bills: project && projectBills(project.id).map((b) => ({ bill: billName(b), amount: inr(billTotal(b)), status: b.status })),
        },
      },
      object({ answer: text, sure: { type: "boolean" } }),
      { agent: agent.key },
    );
    let ai = await ask();
    for (let tries = 0; ai && garbled(ai.answer) && tries < 2; tries++) ai = await ask();
    // Without a clean answer the question simply waits in the inbox.
    if (!ai?.answer || garbled(ai.answer)) continue;
    propose(agent, { ref: ticket.id, title: `Answer ${lead.business}`, reason: `They asked: “${clip(ticket.question, 600)}”\n\n${clip(ai.answer, 1500)}`, payload: { answer: clip(ai.answer, 1500) }, engine: writtenBy(ai), ask: !ai.sure || forPerson(ticket.question) });
  }
}

const india = (now = Date.now()) => new Date(now + 5.5 * 3_600_000);
/** The Monday of this week in India, used so weekly work happens once a week. */
export const weekOf = (now = Date.now()) => { const d = india(now); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };

export function updates(agent: AgentInfo, now = Date.now()) {
  if (india(now).getUTCDay() !== 5) return;
  for (const p of listProjects().filter((x) => x.status === "building" && x.advance_at)) {
    const ref = `${p.id}:${weekOf(now)}`;
    const tasks = projectTasks(p.id);
    if (!tasks.length || known("update", ref)) continue;
    const done = tasks.filter((t) => t.status === "approved"), next = tasks.filter((t) => t.status !== "approved" && t.status !== "dropped");
    if (!next.length) continue;
    const list = (items: Task[]) => items.map((t) => t.title).join(", ");
    const brief = `here is your project this week. ${done.length ? `Finished: ${list(done)}.` : "The work has started."} Next: ${list(next)}. You can follow it on your page.`;
    propose(agent, { ref, title: `Weekly update for ${p.business}`, reason: brief, payload: { leadId: p.lead_id, subject: "Your project this week", brief }, engine: "rules" });
  }
}

export const reviewLink = () => setting("review-link", "");
export function praise(agent: AgentInfo, now = Date.now()) {
  if (!reviewLink()) return;
  for (const p of listProjects().filter((x) => x.status === "live" && x.handover_at && x.handover_at < now - 14 * DAY && x.handover_at > now - 90 * DAY)) {
    const unhappy = get("SELECT 1 FROM tickets WHERE lead_id = ? AND status = 'open'", p.lead_id) || projectBills(p.id).some((b) => b.status === "due" && b.due_at < now);
    if (unhappy || known("praise", p.id)) continue;
    const brief = `your new system has been running for two weeks. If it helps you, a short Google review would help other shops find us: ${reviewLink()}`;
    propose(agent, { ref: p.id, title: `Ask ${p.business} for a Google review`, reason: `Handed over ${Math.floor((now - p.handover_at!) / DAY)} days ago. No late bills or open questions.`, payload: { leadId: p.lead_id, subject: "How is it going?", brief }, engine: "rules" });
  }
}

export function care(agent: AgentInfo, now = Date.now()) {
  const call = (ref: string, title: string, reason: string) => { if (!known("nudge", ref)) propose(agent, { ref, title, reason, payload: {}, engine: "rules", ask: true }); };
  for (const t of all<Ticket & { business: string }>("SELECT t.*, l.business FROM tickets t JOIN leads l ON l.id = t.lead_id WHERE t.status = 'open' AND t.created_at < ?", now - DAY))
    call(`${t.id}:care`, `Call ${t.business}`, `They have waited over a day for an answer: “${clip(t.question, 300)}”`);
  for (const p of listProjects().filter((x) => x.status === "live" && x.handover_at && x.handover_at < now - 30 * DAY && x.handover_at > now - 60 * DAY))
    call(`${p.id}:care`, `Call ${p.business} to ask how it is going`, "It is a month since handover. A short call now keeps a client for years.");
}

export async function posts(agent: AgentInfo, now = Date.now()) {
  const week = weekOf(now), turn = Math.floor(Date.parse(week) / (7 * DAY));
  for (let i = 0; i < 3; i++) {
    const ref = `${week}:${i}`, service = SERVICES[(turn * 3 + i) % SERVICES.length];
    if (known("post", ref)) continue;
    const ai = await think<{ caption: string; hashtags: string[] }>(
      `Write one Instagram post for our own page. Write for: ${service.name}. Language: English, warm and simple, as our company speaking to a shop owner. Never pretend to be a customer or tell a made-up story. caption = two to four short sentences that start with the owner's problem and end by inviting them to message us. hashtags = three to five, without spaces. Do not mention a price, discount, number, result or customer.`,
      { solution: service.title, problem: service.problem, for: service.who, includes: service.includes }, object({ caption: text, hashtags: { type: "array", items: text } }),
      { agent: agent.key, open: true },
    );
    // A made-up price or customer is worse than a plain post.
    const usable = ai && !/₹|\d\s?%|discount|\b(I|me|my)\b/.test(ai.caption);
    const post = usable ? `${clip(ai.caption, 600)}\n\n${ai.hashtags.slice(0, 5).map((h) => `#${h.replace(/[#\s]/g, "")}`).join(" ")}` : `${service.problem} ${service.short}\n\nMessage us and we will look at your business for free.\n\n#FreeLanZZers #LocalBusiness`;
    propose(agent, { ref, title: `Post about ${service.name}`, reason: post, payload: { post }, engine: usable ? writtenBy(ai) : "rules" });
  }
}
export const readyPosts = () => all<Action>("SELECT * FROM actions WHERE kind = 'post' AND status = 'done' ORDER BY created_at DESC LIMIT 3");

/** What the Win-loss reader taught us. Given to the Lead desk and the Quote writer. */
export const lessons = () => JSON.parse(setting("lessons", "[]")) as string[];

export async function winLoss(agent: AgentInfo, now = Date.now()) {
  const ref = india(now).toISOString().slice(0, 7);
  const closed = all<Lead>("SELECT * FROM leads WHERE status IN ('won','lost')");
  if (closed.length < 10 || known("lesson", ref)) return;
  const by = (of: (l: Lead) => string) => {
    const groups = new Map<string, { won: number; lost: number }>();
    for (const l of closed) { const g = groups.get(of(l) || "not given") ?? { won: 0, lost: 0 }; g[l.status as "won" | "lost"]++; groups.set(of(l) || "not given", g); }
    return Object.fromEntries(groups);
  };
  const counts = { solution: by((l) => findService(l.service)?.name ?? ""), typeOfBusiness: by((l) => l.category), city: by((l) => l.city), cameFrom: by((l) => (l.scout_id ? "scout" : l.source)) };
  const ai = await think<{ lessons: string[] }>(
    "These are counts of leads we won and lost. Write one to three short lessons that help us judge new leads and write better quotes. Keep each under 30 words. Each lesson must follow from the counts and name them. Groups with fewer than three leads prove nothing. Never suggest a price or a discount.",
    counts, object({ lessons: { type: "array", items: text } }), { agent: agent.key },
  );
  const found = (ai?.lessons ?? []).slice(0, 3).map((l) => clip(l, 500)).filter(Boolean);
  if (!found.length) {
    const sure = Object.entries(counts.cameFrom).filter(([, g]) => g.won + g.lost >= 3).sort((a, b) => b[1].won / (b[1].won + b[1].lost) - a[1].won / (a[1].won + a[1].lost))[0];
    if (!sure) return;
    found.push(`Leads from ${sure[0]} do best: ${sure[1].won} won and ${sure[1].lost} lost.`);
  }
  propose(agent, { ref, title: `Lessons from ${closed.length} closed leads`, reason: found.map((l) => `• ${l}`).join("\n"), payload: { lessons: found }, engine: ai?.lessons.length ? writtenBy(ai) : "rules" });
}

/** "2 January 2027". Written as 2027-01-02 it looks like a phone number and is hidden from the AI. */
const inWords = (at: number) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
/** Who paid and who still owes, newest first. */
export const latestBills = () =>
  all<Pick<Invoice, "kind" | "n" | "status" | "due_at" | "paid_at"> & { business: string; total: number }>("SELECT l.business, i.kind, i.n, i.amount + i.gst AS total, i.status, i.due_at, i.paid_at FROM invoices i JOIN projects p ON p.id = i.project_id JOIN leads l ON l.id = p.lead_id WHERE i.status != 'void' ORDER BY COALESCE(i.paid_at, i.due_at) DESC LIMIT 30")
    .map((b) => ({ client: b.business, bill: billName(b), rupees: b.total, ...(b.paid_at ? { paidOn: inWords(b.paid_at) } : { stillOwedDueOn: inWords(b.due_at) }) }));

/** Answers a founder's question from today's numbers. */
export async function askHq(question: string) {
  const ai = await think<{ answer: string }>("A founder of our company asks a question about the business. Answer from the data in at most six short sentences or a short list. Say so plainly when the data does not contain the answer.", { question, today: snapshot(), latestBills: latestBills() }, object({ answer: text }), { agent: "ask" });
  if (!ai) throw new Problem("No AI service answered. Check the connections under Settings.");
  return ai.answer;
}

/* Running them ------------------------------------------------------------- */

const WORK: Record<string, (agent: AgentInfo) => void | Promise<void>> = { triage, quotes, planner, staffing, nudges, billing, handover, support, updates: (a) => updates(a), praise: (a) => praise(a), care: (a) => care(a), posts: (a) => posts(a), lessons: (a) => winLoss(a), welcome: applications, qa: quality, payouts, briefing: () => sendBriefing(), backup: () => backUp(), sender: (agent) => deliver(modeOf(agent) === "auto") };

const state = globalThis as unknown as { __agents?: { running: Promise<void> | null; again: boolean } };
const status = (state.__agents ??= { running: null, again: false });

async function round() {
  tidy();
  await retryForwards();
  for (const agent of AGENTS) {
    if (modeOf(agent) === "off" || (paused() && agent.key !== "backup")) continue;
    try {
      await WORK[agent.key](agent);
      setSetting(`ran-${agent.key}`, String(Date.now()));
    } catch (error) {
      console.error(`[agents] ${agent.name}`, error);
      log(agent.name, `Stopped with an error: ${error instanceof Error ? error.message : "unknown"}`);
    }
  }
}

/** Only one round at a time. A call during a round queues exactly one more, so nothing new is missed. */
export function runAgents(): Promise<void> {
  if (status.running) {
    status.again = true;
    return status.running;
  }
  status.running = (async () => {
    try {
      do {
        status.again = false;
        await round();
      } while (status.again);
    } finally {
      status.running = null;
    }
  })();
  return status.running;
}
export const lastRun = (key: string) => Number(setting(`ran-${key}`, "0"));

/* Numbers for the dashboard ------------------------------------------------- */

export interface AgentView extends AgentInfo {
  now: Mode; choices: Mode[]; ran: number; finished: number; waiting: number; failed: number; askedAi: number;
  /** How often a person agreed, or null when nobody has decided anything yet. */
  agreed: number | null; decided: number; recent: { title: string; status: string; at: number }[];
}
export function agentViews(now = Date.now()): AgentView[] {
  const week = now - 7 * DAY;
  return AGENTS.map((a) => {
    const n = (where: string, ...args: (string | number)[]) => Number(get<{ n: number }>(`SELECT COUNT(*) AS n FROM actions WHERE agent = ? AND ${where}`, a.key, ...args)?.n ?? 0);
    // Left out: what it did alone, and what became pointless before anyone looked.
    const people = "decided_by NOT IN (?, 'No longer needed', '')";
    const yes = n(`status = 'done' AND ${people}`, a.name), decided = yes + n(`status = 'dismissed' AND ${people}`, a.name);
    return {
      ...a, now: modeOf(a), choices: modesOf(a), ran: lastRun(a.key), finished: a.key === "billing" ? Number(get<{ n: number }>("SELECT COUNT(*) AS n FROM log WHERE who = ? AND at > ?", a.name, week)?.n ?? 0) : n("status = 'done' AND decided_at > ?", week), waiting: n("status = 'pending'"), failed: n("status = 'failed' AND decided_at > ?", week),
      askedAi: Number(get<{ n: number }>("SELECT COUNT(*) AS n FROM ai_usage WHERE agent = ? AND at > ?", a.key, week)?.n ?? 0),
      agreed: decided ? Math.round((yes / decided) * 100) : null, decided,
      recent: all<{ title: string; status: string; at: number }>("SELECT title, status, COALESCE(decided_at, created_at) AS at FROM actions WHERE agent = ? ORDER BY at DESC LIMIT 5", a.key),
    };
  });
}
