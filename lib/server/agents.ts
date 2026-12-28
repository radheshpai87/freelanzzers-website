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
import { object, think } from "./think";

export type Mode = "off" | "ask" | "auto";
type Kind = "screen" | "triage" | "quote" | "plan" | "assign" | "review" | "payout" | "nudge" | "handover" | "support" | "claim";

export interface AgentInfo { key: string; kind: Kind; name: string; job: string; mode: Mode; locked?: string; modes?: Mode[] }

export const AGENTS: AgentInfo[] = [
  { key: "triage", kind: "triage", name: "Lead desk", job: "Reads every new enquiry, scores it and filters out junk.", mode: "auto" },
  { key: "quotes", kind: "quote", name: "Quote writer", job: "Writes the quote message for each good lead, at brochure prices.", mode: "auto" },
  { key: "planner", kind: "plan", name: "Planner", job: "Splits a won project into pieces of work with pay and days.", mode: "ask" },
  { key: "staffing", kind: "assign", name: "Staffing", job: "Matches work nobody has taken for a day with a developer who has the skill.", mode: "ask" },
  { key: "nudges", kind: "nudge", name: "Follow-ups", job: "Reminds quiet clients on day 3 and 7, scouts about their leads, and developers about due dates. Closes website leads after 30 silent days.", mode: "auto" },
  { key: "billing", kind: "claim", name: "Billing", job: "Makes every bill on time, takes online payments, sends reminders and tells you when a call is needed.", mode: "auto", modes: ["auto", "off"] },
  { key: "handover", kind: "handover", name: "Handover", job: "Notices when all work on a project is approved and hands it over. That starts the client's final bill.", mode: "ask" },
  { key: "support", kind: "support", name: "Support desk", job: "Drafts answers to client questions. When it works alone it still asks you about anything it is not sure of. Needs Claude.", mode: "ask" },
  { key: "welcome", kind: "screen", name: "Applications", job: "Reads each developer's GitHub, best work and form, and recommends yes or no.", mode: "ask", locked: "Letting someone in is always your decision." },
  { key: "qa", kind: "review", name: "Quality check", job: "Goes through handed-in work and the checklist before you approve it.", mode: "ask", locked: "Approving work releases pay, so it is always your decision." },
  { key: "payouts", kind: "payout", name: "Payouts", job: "Adds up what each person is owed, takes off TDS and prepares the payout.", mode: "ask", locked: "Money only moves when you approve it." },
  { key: "briefing", kind: "nudge", name: "Morning briefing", job: "Writes a short summary every morning at 8, and emails it to the founders.", mode: "auto", modes: ["auto", "off"] },
  { key: "backup", kind: "nudge", name: "Backup", job: "Saves a copy of all data every day and keeps the last 14.", mode: "auto", modes: ["auto", "off"] },
  { key: "sender", kind: "nudge", name: "Sender", job: "Sends messages to clients by WhatsApp or email, between 9 in the morning and 8 in the evening. On “Asks me first” they wait in your inbox.", mode: "auto", modes: ["auto", "ask"] },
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

export interface Action {
  id: string; agent: string; kind: Kind; ref: string; title: string; reason: string; payload: string; engine: "claude" | "rules";
  status: "pending" | "done" | "dismissed" | "failed"; decided_by: string; created_at: number; decided_at: number | null;
}
interface Draft { ref: string; title: string; reason: string; payload: Record<string, unknown>; engine: "claude" | "rules"; ask?: boolean }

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
      { business: lead.business, category: lead.category, city: lead.city, wants: findService(lead.service)?.name ?? "", notes: lead.notes, cameFrom: lead.source, workingContactGiven: ruled.contactOk },
      object({ good: { type: "boolean" }, score: { type: "integer" }, why: text }),
    );
    const result = ai ? { good: ai.good, score: Math.max(0, Math.min(100, ai.score)), why: clip(ai.why, 300) } : ruled;
    propose(agent, { ref: lead.id, title: `${lead.business}: ${result.good ? "looks real" : "looks like junk"} (${result.score}/100)`, reason: result.why, payload: { good: result.good, score: result.score, why: result.why }, engine: ai ? "claude" : "rules" });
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

async function quotes(agent: AgentInfo) {
  for (const lead of all<Lead>(`SELECT * FROM leads WHERE status = 'verified' AND quote = '' AND ${fresh("quote", "leads.id")} ORDER BY created_at LIMIT ?`, BATCH)) {
    const guess = findService(lead.service) ?? findService(GUESS[lead.category] ?? "website")!;
    const ai = await think<{ service: string; opening: string; benefits: string[] }>(
      `Prepare a WhatsApp quote for this business. service = the solution that fits best (keep "${guess.slug}" unless the notes clearly ask for another). opening = one or two sentences that show we understood their need. benefits = exactly three short points, taken only from the chosen solution's list. Do not mention any price: it is added afterwards.`,
      { business: lead.business, category: lead.category, notes: lead.notes, solutions: SERVICES.map((s) => ({ service: s.slug, for: s.who, includes: s.includes })) },
      object({ service: { type: "string", enum: SERVICES.map((s) => s.slug) }, opening: text, benefits: { type: "array", items: text } }),
    );
    const service = (ai && findService(ai.service)) || guess;
    const message = [
      `Hello${lead.person ? ` ${lead.person}` : ""}, this is FreeLanZZers.`,
      ai ? clip(ai.opening, 400) : `Thank you for telling us about ${lead.business}. Here is what we suggest.`,
      `*${service.title}*\n${(ai?.benefits.length ? ai.benefits.slice(0, 3).map((b) => clip(b, 140)) : service.why.slice(0, 3)).map((b) => `• ${b}`).join("\n")}`,
      `Start-up amount: ${inr(service.startup)} (once, covers the first 12 months of set-up, data import and training)\nMonthly bill: ${inr(service.monthly)}\nFirst year in total: ${inr(yearOne(service))}, before GST`,
      "Shall we show you a demo at your shop this week?",
    ].join("\n\n");
    propose(agent, { ref: lead.id, title: `Quote for ${lead.business}: ${service.name}`, reason: message, payload: { service: service.slug, message }, engine: ai ? "claude" : "rules" });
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
    );
    const usable = ai && ai.tasks.length >= 2 && ai.tasks.length <= 5 && ai.tasks.every((t) => t.share > 0 && t.title && t.brief);
    const items = usable ? ai.tasks : PLAN.map((t) => ({ title: t.title, brief: t.brief, skill: t.skill(service.skills), share: t.weight, days: t.days }));
    const pay = split(pool, items.map((t) => t.share));
    const tasks: TaskInput[] = items.map((t, i) => ({ title: clip(t.title, 100), brief: clip(t.brief, 800), skill: t.skill, pay: pay[i], days: Math.max(1, Math.min(14, t.days)) }));
    if (tasks.some((t) => t.pay < 1)) continue;
    propose(agent, {
      ref: project.id, title: `Work plan for ${project.business}`,
      reason: `${usable ? clip(ai.why, 300) : `Our standard ${service.name} installation.`}\n${tasks.map((t) => `• ${t.title}: ${inr(t.pay)}, ${t.days} days, ${t.skill}`).join("\n")}`,
      payload: { tasks }, engine: usable ? "claude" : "rules",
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
    );
    const ok = missing.length === 0 && (ai ? ai.ok : task.note.length >= 20);
    const note = ai?.note ? clip(ai.note, 600) : missing.length ? `Please finish these first: ${missing.join("; ")}.` : ok ? "Thank you. Everything on the checklist is done." : "Please add a short note on what you built and tested.";
    propose(agent, {
      ref, title: `${ok ? "Approve" : "Send back"} “${task.title}” by ${findUser(task.dev_id!)?.name}${ok ? ` and add ${inr(task.pay)} to their balance` : ""}`,
      reason: `${note}\n${pull ? `Pull request: ${pull.state}, ${pull.files} files, +${pull.added} −${pull.removed}. ${ai ? "Claude read the changes but did not run them." : "Nobody has read the changes yet."}` : "This check covers the note and checklist only."} Open the work yourself: ${task.link}`,
      payload: { taskId: task.id, ok, note }, engine: ai ? "claude" : "rules",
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
    );
    const ok = ai ? ai.ok : Boolean(user.phone);
    const facts = [user.city, skills.join(", "), code ? `GitHub ${code.login}: ${code.total} public projects, ${code.contributions} contributions in a year${code.languages.length ? `, mostly ${code.languages.slice(0, 3).map((l) => l.name).join(", ")}` : ""}` : user.link || (user.role === "dev" && "No GitHub details"), best.length > 0 && `Best work: ${best.map((b) => b.name).join(", ")}`, user.resume && "Resume attached"].filter(Boolean).join(" · ");
    propose(agent, {
      ref: user.id, title: `${ok ? "Accept" : "Decline"} ${user.name} as a ${user.role === "dev" ? "developer" : "scout"}`,
      reason: `${ai ? clip(ai.why, 400) : !user.phone ? "There is no phone number." : later.length ? `A short call would help. Not filled in yet: ${later.join(", ")}.` : "The profile is complete."}${facts ? `\n${facts}` : ""}${user.about ? `\n“${clip(user.about, 300)}”` : ""}`,
      payload: { ok }, engine: ai ? "claude" : "rules",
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

async function support(agent: AgentInfo) {
  for (const ticket of all<Ticket>(`SELECT * FROM tickets WHERE status = 'open' AND ${fresh("support", "tickets.id")} ORDER BY created_at LIMIT ?`, BATCH)) {
    const lead = findLead(ticket.lead_id)!;
    const project = leadProject(lead.id);
    const service = findService(lead.service);
    const ai = await think<{ answer: string; sure: boolean }>(
      "A client asked us this on their private page. Write the answer we send back, in two to five short sentences. Use only the facts given here. sure = true only when these facts fully answer the question. sure = false for complaints, faults, discounts, refunds, legal or medical matters, anything we would have to do or promise, and anything you do not know. When unsure, still write a kind reply that says a person will look at it.",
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
    );
    // Without Claude the question simply waits in the inbox.
    if (!ai?.answer) continue;
    propose(agent, { ref: ticket.id, title: `Answer ${lead.business}`, reason: `They asked: “${clip(ticket.question, 600)}”\n\n${clip(ai.answer, 1500)}`, payload: { answer: clip(ai.answer, 1500) }, engine: "claude", ask: !ai.sure });
  }
}

/** Answers a founder's question from today's numbers. */
export async function askHq(question: string) {
  const ai = await think<{ answer: string }>("A founder of our company asks a question about the business. Answer from the data in at most six short sentences or a short list. Say so plainly when the data does not contain the answer.", { question, today: snapshot() }, object({ answer: text }));
  if (!ai) throw new Problem("Claude is not available right now. Check the connection under Settings.");
  return ai.answer;
}

/* Running them ------------------------------------------------------------- */

const WORK: Record<string, (agent: AgentInfo) => void | Promise<void>> = { triage, quotes, planner, staffing, nudges, billing, handover, support, welcome: applications, qa: quality, payouts, briefing: () => sendBriefing(), backup: () => backUp(), sender: (agent) => deliver(modeOf(agent) === "auto") };

const state = globalThis as unknown as { __agents?: { running: Promise<void> | null; again: boolean } };
const status = (state.__agents ??= { running: null, again: false });

async function round() {
  tidy();
  await retryForwards();
  for (const agent of AGENTS) {
    if (modeOf(agent) === "off") continue;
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
