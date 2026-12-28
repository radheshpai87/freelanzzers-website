"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import type { Result } from "@/app/portal-actions";
import { findService } from "@/lib/catalog";
import { AGENTS, modeOf, runAgents } from "@/lib/server/agents";
import { address, limit } from "@/lib/server/auth";
import { makeBills, payLink, payOnline } from "@/lib/server/billing";
import { Problem } from "@/lib/server/db";
import * as store from "@/lib/server/store";

/** Whoever has the private link is the client. */
const client = (work: (lead: store.Lead, form: FormData) => Promise<Result | void> | Result | void) => async (_: Result, form: FormData): Promise<Result> => {
  try {
    limit(`client:${await address()}`, 40, 10);
    const lead = store.leadByToken(String(form.get("token") ?? ""));
    if (!lead) throw new Problem("This page is no longer available.");
    const result = (await work(lead, form)) ?? {};
    revalidatePath("/", "layout");
    return result;
  } catch (error) {
    if (error instanceof Problem) return { error: error.message };
    throw error;
  }
};
const text = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max);
type Act = (prev: Result, form: FormData) => Promise<Result>;

export const acceptAction: Act = async (p, f) =>
  client((lead, form) => {
    const service = findService(lead.service);
    if (lead.status !== "quoted" || !service) throw new Problem("This quote is not open any more. Ask us below.");
    if (!form.get("agree")) throw new Problem("Please tick the box first.");
    store.winLead(`${lead.business} (client)`, lead.id, { service: service.slug, startup: service.startup, monthly: service.monthly });
    if (modeOf(AGENTS.find((a) => a.key === "billing")!) === "auto") makeBills();
    after(runAgents);
  })(p, f);

export const declineAction: Act = async (p, f) =>
  client((lead) => {
    if (lead.status !== "quoted") throw new Problem("This quote is not open any more.");
    store.setLeadStatus(`${lead.business} (client)`, lead.id, "lost");
  })(p, f);

export const questionAction: Act = async (p, f) =>
  client((lead, form) => {
    store.askQuestion(lead, text(form, "question", 1500));
    after(runAgents);
    return { ok: "Got it. The answer will appear here." };
  })(p, f);

export const payAction: Act = async (p, f) =>
  client(async (lead, form) => {
    const bill = store.findInvoice(text(form, "bill", 40));
    if (!bill || bill.status !== "due" || store.findProject(bill.project_id)?.lead_id !== lead.id || !payOnline()) throw new Problem("This bill cannot be paid online.");
    try {
      return { go: await payLink(bill, store.clientPath(lead)) };
    } catch (error) {
      console.error("[billing]", error instanceof Error ? error.message : error);
      throw new Problem("The payment page did not open. Please try again in a minute.");
    }
  })(p, f);

export const claimAction: Act = async (p, f) =>
  client((lead, form) => {
    store.claimPaid(lead.id, text(form, "bill", 40), text(form, "reference", 60));
    after(runAgents);
  })(p, f);
