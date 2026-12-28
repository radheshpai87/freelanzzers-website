import { after } from "next/server";
import { findService } from "@/lib/catalog";
import { runAgents } from "@/lib/server/agents";
import { address, limit } from "@/lib/server/auth";
import { Problem } from "@/lib/server/db";
import { forward } from "@/lib/server/forward";
import { addLead, goodContact } from "@/lib/server/store";

/**
 * Takes an enquiry from our own forms. It is saved here first, then passed to the Control Center.
 * The visitor sees success if either one has it, and a failed forward is tried again later.
 */
const answer = (status: number, error?: string) => Response.json(error ? { error } : { ok: true }, { status });
const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export async function POST(request: Request) {
  // Only our own pages may use this.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return answer(403, "Not allowed");

  const raw = await request.text();
  if (raw.length > 5000) return answer(413, "That is too long");
  let body: Record<string, unknown>;
  try {
    body = Object(JSON.parse(raw));
  } catch {
    return answer(400, "Something was wrong with that. Please try again.");
  }

  // A field people cannot see. Only a bot fills it in, and it is not told.
  if (text(body.website, 10)) return answer(200);

  const contact = text(body.contact, 120);
  if (!goodContact(contact)) return answer(400, "Enter a full phone number or an email address");

  try {
    limit(`enquiry:${await address()}`, 8, 60);
  } catch {
    return answer(429, "We already have your details. We will be in touch.");
  }

  const service = findService(text(body.service, 20));
  const lead = {
    source: text(body.source, 40) || "website", contact, business: text(body.business, 100), person: text(body.name, 80),
    city: text(body.city, 40), category: text(body.category, 40), service: service?.slug ?? "",
  };
  const notes = [lead.person && `Name: ${lead.person}`, lead.city && `City: ${lead.city}`, lead.category && `Type: ${lead.category}`, service && `Wants: ${service.name}`, text(body.details, 1500)]
    .filter(Boolean).join("\n").slice(0, 1500);

  const sent = await forward({ source: lead.source, contact, business: lead.business, details: notes });
  let saved = false;
  try {
    addLead("Website", { ...lead, notes, forwarded: sent !== "failed" });
    saved = true;
  } catch (error) {
    console.error("[enquiry] could not save", error instanceof Problem ? error.message : error);
  }
  if (!saved && sent !== "sent") return answer(502, "We could not send that. Please try again in a few minutes.");
  if (saved) after(runAgents);
  return answer(200);
}
