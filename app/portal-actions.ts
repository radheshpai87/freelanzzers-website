"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { askHq, decide, runAgents, setAll, setMode, setPaused, type Mode } from "@/lib/server/agents";
import * as auth from "@/lib/server/auth";
import { log, Problem, run, setSetting } from "@/lib/server/db";
import { saveResume } from "@/lib/server/files";
import { githubOf, type Best } from "@/lib/server/github";
import { fullPhone, mailOn } from "@/lib/server/messages";
import * as store from "@/lib/server/store";
import { SKILLS } from "@/lib/site";

export interface Result {
  error?: string;
  ok?: string;
  link?: string;
  /** Where the browser should go next. A server redirect would lose the portal's subdomain. */
  go?: string;
}
type Act = (prev: Result, form: FormData) => Promise<Result>;

const text = (form: FormData, key: string, max = 200) => String(form.get(key) ?? "").trim().slice(0, max);
const rupees = (form: FormData, key: string) => (/^\d{1,8}$/.test(text(form, key)) ? Number(text(form, key)) : NaN);

/** Turns a Problem into a message on the form. Anything else is a real bug and stays an error. */
async function safely(work: () => Promise<Result | void> | Result | void): Promise<Result> {
  try {
    const result = (await work()) ?? {};
    revalidatePath("/", "layout");
    return result;
  } catch (error) {
    if (error instanceof Problem) return { error: error.message };
    throw error;
  }
}
const wake = () => after(() => runAgents());
const portalRole = (form: FormData): store.Role => {
  const role = text(form, "role");
  if (role !== "scout" && role !== "dev" && role !== "hq") throw new Problem("Unknown portal.");
  return role;
};

/* Signing in ---------------------------------------------------------------- */

export const signInAction: Act = async (_, form) => {
  const result = await safely(() => auth.signIn(portalRole(form), text(form, "email"), String(form.get("password") ?? "")));
  if (result.error) return result;
  return { go: (await auth.portalBase(portalRole(form))) || "/" };
};

export const forgotAction: Act = async (_, form) =>
  safely(async () => {
    await auth.forgot(portalRole(form), text(form, "email", 120));
    wake();
    return { ok: "If that email has an account, a link is on its way." };
  });

export const signOutAction: Act = async (_, form) => {
  const role = portalRole(form);
  await auth.signOut();
  return { go: `${await auth.portalBase(role)}/sign-in` };
};

export const joinAction: Act = async (_, form) => {
  const result = await safely(async () => {
    const role = portalRole(form);
    if (role === "hq") throw new Problem("HQ accounts are by invitation.");
    if (!form.get("agree")) throw new Problem("Please read and accept the terms first.");
    const input = {
      name: text(form, "name", 80), email: text(form, "email", 120), phone: text(form, "phone", 20), city: text(form, "city", 40), password: String(form.get("password") ?? ""),
      link: text(form, "link", 200), about: text(form, "about", 1000), skills: form.getAll("skills").map(String).filter((s) => SKILLS.includes(s)),
    };
    if (!input.name) throw new Problem("Enter your name.");
    if (!/^(\+?91)?[6-9]\d{9}$/.test(input.phone.replace(/[\s-]/g, ""))) throw new Problem("Enter a 10-digit mobile number.");
    if (input.link && !/^https?:\/\/\S+$/.test(input.link)) throw new Problem("Links start with https://");
    if (role === "dev") throw new Problem("Developers join with GitHub. Use the GitHub button.");
    // Scouts can start at once. A lead only earns after HQ closes the deal, and payouts still need HQ.
    const userId = await auth.signUp(role, input, "active");
    store.welcome(store.findUser(userId)!);
    wake();
  });
  if (result.error) return result;
  return { go: (await auth.portalBase(portalRole(form))) || "/" };
};

/** The short form after signing in with Google or GitHub for the first time. */
export const welcomeAction: Act = async (_, form) => {
  const result = await safely(async () => {
    const user = await member(form);
    if (user.applied) return;
    if (!form.get("agree")) throw new Problem("Please read and accept the terms first.");
    const [name, phone] = [text(form, "name", 80), text(form, "phone", 20)];
    if (!name) throw new Problem("Enter your name.");
    if (!/^(\+?91)?[6-9]\d{9}$/.test(phone.replace(/[\s-]/g, ""))) throw new Problem("Enter a 10-digit mobile number.");
    if (user.role === "scout") {
      run("UPDATE users SET name = ?, phone = ?, applied = 1, status = 'active' WHERE id = ?", name, phone, user.id);
      log(name, "Joined as scout");
      store.welcome({ ...user, name });
    } else {
      if (!store.hasGithub(user.id)) throw new Problem("Connect your GitHub first.");
      const best = pickBest(user.id, form);
      if (githubOf(user.id)?.repos.length && !best.length) throw new Problem("Choose at least one project you are proud of.");
      const file = form.get("resume");
      if (!(file instanceof File) || !file.size) throw new Problem("Add your resume as a PDF.");
      const resume = await saveResume(user.id, file);
      const skills = form.getAll("skills").map(String).filter((s) => SKILLS.includes(s));
      run("UPDATE users SET name = ?, phone = ?, about = ?, skills = ?, best = ?, resume = ?, applied = 1 WHERE id = ?", name, phone, text(form, "about", 1000), JSON.stringify(skills), JSON.stringify(best), resume, user.id);
      log(name, "Applied as dev");
      store.mailPerson({ ...user, name }, `applied:${user.id}`, "We have your application", `Hello ${name.split(" ")[0]},\n\nThank you. A person will look at your GitHub, your best work and your resume.\n\nWe will email you as soon as you are approved. Until then you can look around the portal.`);
      store.emailHq(`applied-hq:${user.id}`, `${name} applied as a developer`, "Their GitHub projects, best work and resume are ready for you under People.");
    }
    wake();
  });
  if (result.error) return result;
  return { go: (await auth.portalBase(portalRole(form))) || "/" };
};

/** Up to three of their own projects. Names are matched with what GitHub told us, so nothing can be made up. */
function pickBest(userId: string, form: FormData): Best[] {
  const chosen = form.getAll("best").map(String);
  if (chosen.length > 3) throw new Problem("Choose up to three projects.");
  return (githubOf(userId)?.repos ?? []).filter((r) => chosen.includes(r.url)).map((r) => ({ name: r.name, url: r.url, about: r.about, live: r.live }));
}

export const resumeAction: Act = async (_, form) =>
  safely(async () => {
    const user = await auth.requireUser("dev");
    auth.limit(`resume:${user.id}`, 10, 60);
    const file = form.get("resume");
    if (!(file instanceof File) || !file.size) throw new Problem("Choose a PDF first.");
    run("UPDATE users SET resume = ? WHERE id = ?", await saveResume(user.id, file), user.id);
    return { ok: "Saved." };
  });

export const setupAction: Act = async (_, form) => {
  const result = await safely(async () => {
    auth.limit(`setup:${await auth.address()}`, 8, 15);
    if (auth.hqReady()) throw new Problem("HQ is already set up. Please sign in.");
    auth.checkSetupCode(text(form, "code"));
    if (!text(form, "name")) throw new Problem("Enter your name.");
    await auth.signUp("hq", { name: text(form, "name", 80), email: text(form, "email", 120), phone: "", city: "", password: String(form.get("password") ?? "") }, "active");
  });
  if (result.error) return result;
  return { go: (await auth.portalBase("hq")) || "/" };
};

export const passwordAction: Act = async (_, form) => {
  const result = await safely(() => auth.usePasswordLink(portalRole(form), text(form, "token"), String(form.get("password") ?? "")));
  if (result.error) return result;
  return { go: (await auth.portalBase(portalRole(form))) || "/" };
};

/* Scouts and developers ----------------------------------------------------- */

async function member(form: FormData) {
  const role = portalRole(form);
  if (role === "hq") throw new Problem("Not available here.");
  return auth.requireUser(role);
}

export const profileAction: Act = async (_, form) =>
  safely(async () => {
    const user = await member(form);
    const upi = text(form, "upi", 80);
    if (upi && !/^[\w.-]{2,}@[a-zA-Z][\w.-]+$/.test(upi)) throw new Problem("That does not look like a UPI ID. It should be like name@bank.");
    const link = form.has("link") ? text(form, "link", 200) : user.link;
    if (link && !/^https?:\/\/\S+$/.test(link)) throw new Problem("Links start with https://");
    const skills = form.getAll("skills").map(String).filter((s) => SKILLS.includes(s));
    run("UPDATE users SET phone = ?, city = ?, link = ?, about = ?, skills = ?, upi = ? WHERE id = ?", text(form, "phone", 20), text(form, "city", 40), link, text(form, "about", 1000), JSON.stringify(skills), upi, user.id);
    if (user.role === "dev" && form.get("picks")) run("UPDATE users SET best = ? WHERE id = ?", JSON.stringify(pickBest(user.id, form)), user.id);
    if (upi !== user.upi) log(user.name, "Changed their UPI ID");
    return { ok: "Saved." };
  });

export async function clearNoticesAction(form: FormData) {
  store.clearNotices((await member(form)).id);
  revalidatePath("/", "layout");
}

export const requestPayoutAction: Act = async (_, form) =>
  safely(async () => {
    const user = await member(form);
    store.requestPayout(user.name, user.id);
    wake();
    return { ok: "Requested. HQ will check it and send the money to your UPI." };
  });

export const addLeadAction: Act = async (_, form) =>
  safely(async () => {
    const user = await auth.requireActive("scout");
    auth.limit(`lead:${user.id}`, 40, 24 * 60);
    if (!text(form, "business")) throw new Problem("Enter the business name.");
    if (!form.get("consent")) throw new Problem("Please ask the owner before sharing their number with us.");
    store.addLead(user.name, {
      scoutId: user.id, source: "scout", business: text(form, "business", 100), category: text(form, "category", 40), city: text(form, "city", 40),
      person: text(form, "person", 80), contact: text(form, "contact", 120), service: text(form, "service", 20), notes: text(form, "notes", 1500),
    });
    wake();
    return { ok: "Logged. This business is yours for 90 days." };
  });

export const takeTaskAction: Act = async (_, form) =>
  safely(async () => {
    const user = await auth.requireActive("dev");
    if (!store.hasGithub(user.id)) throw new Problem("Connect your GitHub first. The button is under Profile.");
    store.takeTask(user.name, text(form, "id"), user.id);
    return { ok: "It is yours. Find it under My work." };
  });
export const releaseTaskAction: Act = async (_, form) =>
  safely(async () => store.releaseTask((await auth.requireActive("dev")).id, text(form, "id")));
export const submitTaskAction: Act = async (_, form) =>
  safely(async () => {
    const user = await auth.requireActive("dev");
    store.submitTask(user.id, text(form, "id"), { link: text(form, "link", 500), note: text(form, "note", 2000), checks: form.getAll("checks").map(String) });
    wake();
  });

/* HQ ------------------------------------------------------------------------ */

const hq = (work: (who: store.User, form: FormData) => Promise<Result | void> | Result | void): Act => async (_, form) =>
  safely(async () => work(await auth.requireActive("hq"), form));

export const decideAction: Act = async (p, f) => hq((me, form) => { decide(me.name, text(form, "id"), text(form, "answer") === "yes"); wake(); })(p, f);
export const modeAction: Act = async (p, f) => hq((me, form) => { setMode(me.name, text(form, "key"), text(form, "mode") as Mode); wake(); })(p, f);
/** The one switch on the dashboard. */
export const autopilotAction: Act = async (p, f) =>
  hq((me, form) => {
    const to = text(form, "to");
    if (to === "paused") setPaused(me.name, true);
    else if (to === "resume") setPaused(me.name, false);
    else if (to === "auto" || to === "ask") setAll(me.name, to);
    else throw new Problem("Unknown choice.");
    wake();
  })(p, f);
export const whatsappAction: Act = async (p, f) =>
  hq(async (me, form) => {
    const what = text(form, "do");
    const link = await import("@/lib/server/wa-link");
    if (what === "on") { await link.turnOn(); log(me.name, "Started linking a WhatsApp number"); }
    else if (what === "off") { await link.turnOff(); log(me.name, "Unlinked WhatsApp"); }
    else if (what === "code") {
      const phone = fullPhone(text(form, "phone", 20));
      if (phone.length < 11 || phone.length > 15) throw new Problem("Enter the full phone number.");
      try { await link.pairWith(phone); } catch { throw new Problem("WhatsApp did not give a code. Scan the picture instead, or try again in a minute."); }
    }
    else if (what === "leads-on" || what === "leads-off") setSetting("wa-new-leads", what === "leads-on" ? "1" : "");
    else throw new Problem("Unknown choice.");
  })(p, f);
export const nemotronAction: Act = async (p, f) =>
  hq((me, form) => {
    const on = text(form, "to") === "on";
    setSetting("nemotron", on ? "1" : "");
    log(me.name, on ? "Turned Nemotron on" : "Turned Nemotron off");
    if (on) wake();
  })(p, f);
export const reviewLinkAction: Act = async (p, f) =>
  hq((me, form) => {
    const link = text(form, "link", 300);
    if (link && !/^https:\/\/\S+\.\S+$/.test(link)) throw new Problem("Paste the full https:// link.");
    setSetting("review-link", link);
    log(me.name, link ? "Saved the Google review link" : "Removed the Google review link");
    wake();
    return { ok: "Saved." };
  })(p, f);
export const runNowAction: Act = async (p, f) => hq(async () => { await runAgents(); return { ok: "Done. Everything is up to date." }; })(p, f);
export const tdsAction: Act = async (p, f) =>
  hq((me, form) => {
    for (const role of ["scout", "dev"]) {
      const value = Number(text(form, role));
      if (!text(form, role) || !(value >= 0 && value <= 30)) throw new Problem("Enter a percent between 0 and 30.");
      setSetting(`tds-${role}`, String(value));
    }
    log(me.name, `Set TDS to ${text(form, "scout")}% for scouts and ${text(form, "dev")}% for developers`);
    return { ok: "Saved. New payouts will use it." };
  })(p, f);

export const companyAction: Act = async (p, f) =>
  hq((me, form) => {
    const upi = text(form, "upi", 80);
    const gst = text(form, "gst");
    if (upi && !/^[\w.-]{2,}@[a-zA-Z][\w.-]+$/.test(upi)) throw new Problem("That does not look like a UPI ID. It should be like name@bank.");
    if (!gst || !(Number(gst) >= 0 && Number(gst) <= 28)) throw new Problem("Enter a GST percent between 0 and 28.");
    const gstin = text(form, "gstin", 15).toUpperCase();
    if (gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(gstin)) throw new Problem("That does not look like a GST number.");
    if (Number(gst) > 0 && !gstin) throw new Problem("Enter your GST number before you charge GST.");
    setSetting("company-upi", upi); setSetting("gst", gst); setSetting("gstin", gstin);
    log(me.name, `Changed the company details: UPI ${upi || "none"}, GST ${gst}%`);
    return { ok: "Saved. New bills will use it." };
  })(p, f);
export const answerAction: Act = async (p, f) => hq((me, form) => { store.answerTicket(me.name, text(form, "id"), text(form, "answer", 3000)); wake(); })(p, f);
export const messageAction: Act = async (p, f) =>
  hq((me, form) => {
    const sent = text(form, "what") === "sent";
    run("UPDATE messages SET status = ?, channel = ?, sent_at = ? WHERE id = ? AND status IN ('waiting','failed')", sent ? "sent" : "dropped", sent ? `By ${me.name}` : "", Date.now(), text(form, "id"));
  })(p, f);
/** Mail from HQ to one person or a whole group. Everyone gets their own copy, so nobody sees the others. */
export const mailAction: Act = async (p, f) =>
  hq((me, form) => {
    auth.limit(`mail:${me.id}`, 20, 60);
    const [to, subject, body] = [text(form, "to"), text(form, "subject", 120), text(form, "body", 5000)];
    if (!subject || !body) throw new Problem("Write a subject and a message.");
    const people = store.listPeople().filter((u) => u.role !== "hq" && u.applied && (u.id === to || (u.status === "active" && (to === "all" || to === u.role))));
    if (!people.length) throw new Problem("Nobody matches that yet.");
    const batch = store.id();
    for (const u of people) store.mailPerson(u, `mail:${batch}:${u.id}`, subject, body.replaceAll("{name}", u.name.split(" ")[0]));
    log(me.name, `Wrote “${subject}” to ${people.length === 1 ? people[0].name : `${people.length} people`}`);
    wake();
    return { ok: mailOn() ? `On its way to ${people.length === 1 ? people[0].name : `${people.length} people`}.` : "Saved in the inbox. Email is not connected yet, so send it from there." };
  })(p, f);
export const askHqAction: Act = async (p, f) =>
  hq(async (me, form) => {
    auth.limit(`ask:${me.id}`, 30, 60);
    if (!text(form, "question", 500)) throw new Problem("Type a question first.");
    return { ok: await askHq(text(form, "question", 500)) };
  })(p, f);

export const leadStatusAction: Act = async (p, f) =>
  hq((me, form) => {
    const to = text(form, "to");
    if (to !== "new" && to !== "verified" && to !== "quoted" && to !== "lost") throw new Problem("Unknown step.");
    store.setLeadStatus(me.name, text(form, "id"), to);
    wake();
  })(p, f);
export const winLeadAction: Act = async (p, f) =>
  hq((me, form) => {
    store.winLead(me.name, text(form, "id"), { service: text(form, "service"), startup: rupees(form, "startup"), monthly: rupees(form, "monthly") });
    wake();
    return { ok: "It is now a project." };
  })(p, f);
export const projectStepAction: Act = async (p, f) =>
  hq((me, form) => {
    const step = text(form, "step");
    if (!["advance", "handover", "final", "month", "cancel"].includes(step)) throw new Problem("Unknown step.");
    store.projectStep(me.name, text(form, "id"), step as store.ProjectStep);
    wake();
  })(p, f);
export const addTaskAction: Act = async (p, f) =>
  hq((me, form) => {
    store.addTasks(me.name, text(form, "id"), [{ title: text(form, "title", 100), brief: text(form, "brief", 800), skill: text(form, "skill", 40), pay: rupees(form, "pay"), days: rupees(form, "days") }]);
    return { ok: "Added." };
  })(p, f);
export const reviewAction: Act = async (p, f) => hq((me, form) => { store.reviewTask(me.name, text(form, "id"), text(form, "answer") === "yes", text(form, "feedback", 1000)); wake(); })(p, f);
export const personAction: Act = async (p, f) =>
  hq((me, form) => {
    const userId = text(form, "id");
    const what = text(form, "what");
    if (what === "pan" || what === "nopan") return void store.setPanChecked(me.name, userId, what === "pan");
    if (what !== "active" && what !== "paused" && what !== "declined") throw new Problem("Unknown step.");
    if (userId === me.id) throw new Problem("You cannot change your own access.");
    store.setUserStatus(me.name, userId, what);
  })(p, f);
export const linkAction: Act = async (p, f) =>
  hq(async (me, form) => {
    const made = form.get("invite") ? await auth.inviteHq(me.name, text(form, "name", 80), text(form, "email", 120)) : auth.resetToken(me.name, text(form, "id"));
    return { ok: "Send this link privately. It works once, for 24 hours.", link: `${made.role}/password?token=${made.token}` };
  })(p, f);
export const payoutAction: Act = async (p, f) =>
  hq((me, form) => {
    const payoutId = text(form, "id");
    const what = text(form, "what");
    if (what === "paid") store.markPaid(me.name, payoutId, text(form, "reference", 60));
    else store.decidePayout(me.name, payoutId, what === "approve");
  })(p, f);
