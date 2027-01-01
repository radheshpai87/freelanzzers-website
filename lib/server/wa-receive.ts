import { all, get, log, run, setting } from "./db";
import { addLead, askQuestion, contactKey, type Lead } from "./store";
import { askedToStop, startFor, stopFor } from "./wa-state";
import { DAY } from "@/lib/rules";

export interface Incoming { id: string; phone: string; name: string; text: string; at: number }
export type Heard = "ignored" | "question" | "lead" | "stopped" | "noted";

const THANKS = /^(?:(?:ok(?:ay)?|k|thanks?|thank (?:you|u)|you|done|sure|fine|good|hi|hello|hey|sir|👍|🙏|ശരി|നന്ദി|ಸರಿ|ಧನ್ಯವಾದ(?:ಗಳು)?)[\s.,!]*)+$/iu;

/** One WhatsApp message. People we do not know are left alone unless HQ turned on new enquiries: it may be somebody's own phone. */
export function hear(m: Incoming, now = Date.now()): Heard {
  const key = contactKey(m.phone), words = m.text.trim().slice(0, 2000);
  if (key.length < 10 || !words || m.at < now - DAY) return "ignored";
  const lead = get<Lead>("SELECT * FROM leads WHERE contact_key = ? ORDER BY status = 'won' DESC, created_at DESC LIMIT 1", key);
  if (!lead && setting("wa-new-leads", "") !== "1") return "ignored";
  // WhatsApp may hand over the same message again after a reconnect.
  if (!run("INSERT OR IGNORE INTO wa_seen (id, at) VALUES (?, ?)", m.id, now)) return "ignored";
  run("DELETE FROM wa_seen WHERE at < ?", now - 7 * DAY);

  if (/^(stop|unsubscribe)[\s.!]*$/i.test(words)) {
    stopFor(key);
    log(lead?.business ?? m.phone, "Asked us to stop WhatsApp messages");
    return "stopped";
  }
  if (askedToStop(key)) startFor(key);
  if (!lead) {
    addLead("WhatsApp", { source: "whatsapp", business: m.name || "Unnamed business", person: m.name, contact: m.phone, notes: words });
    return "lead";
  }
  run("UPDATE leads SET updated_at = ? WHERE id = ?", now, lead.id);
  if (THANKS.test(words) || words.length < 5) return "noted";
  // Several short messages in a row are one question.
  const open = all<{ id: string; question: string }>("SELECT id, question FROM tickets WHERE lead_id = ? AND status = 'open' ORDER BY created_at DESC", lead.id);
  const fresh = open[0] && get("SELECT 1 FROM tickets WHERE id = ? AND created_at > ? AND NOT EXISTS (SELECT 1 FROM actions a WHERE a.ref = tickets.id)", open[0].id, now - 600_000);
  if (fresh || open.length >= 5) run("UPDATE tickets SET question = ? WHERE id = ?", `${open[0].question}\n${words}`.slice(0, 4000), open[0].id);
  else askQuestion(lead, words);
  return "question";
}
