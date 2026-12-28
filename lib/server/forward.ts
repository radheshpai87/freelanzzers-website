import { all, run } from "./db";
import type { Lead } from "./store";

export interface Enquiry { source: string; contact: string; business: string; details: string }

/** Passes an enquiry to the FreeLanZZers Control Center. Its limits: source 40, business 100, details 1500 characters. */
export async function forward(e: Enquiry): Promise<"sent" | "off" | "failed"> {
  const url = process.env.CONTROL_CENTER_URL;
  const secret = process.env.CONTROL_CENTER_SECRET;
  if (!url || !secret) return "off";
  try {
    const response = await fetch(`${url.replace(/\/+$/, "")}/api/enquiry`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${secret}` },
      body: JSON.stringify({ source: e.source.slice(0, 40) || "website", contact: e.contact.slice(0, 120), business: e.business.slice(0, 100), details: e.details.slice(0, 1500) }),
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) return "sent";
    console.error("[enquiry] Control Center answered", response.status);
  } catch (error) {
    console.error("[enquiry]", error instanceof Error ? error.message : error);
  }
  return "failed";
}

/** Sends again what could not be delivered. The other side matches on contact, so a repeat adds a note, not a second lead. */
export async function retryForwards() {
  for (const lead of all<Lead>("SELECT * FROM leads WHERE forwarded = 0 ORDER BY created_at LIMIT 20")) {
    const result = await forward({ source: lead.source, contact: lead.contact, business: lead.business, details: lead.notes });
    if (result !== "sent") return;
    run("UPDATE leads SET forwarded = 1 WHERE id = ?", lead.id);
  }
}
