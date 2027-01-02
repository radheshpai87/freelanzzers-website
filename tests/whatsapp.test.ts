import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

process.env.DATA_DIR = ":memory:";
for (const k of ["SMTP_URL", "WHATSAPP_TOKEN", "GROQ_API_KEY", "ANTHROPIC_API_KEY"]) delete process.env[k];

import { all, count, db, get, run, setSetting } from "@/lib/server/db";
import { deliver, LINK_PACE } from "@/lib/server/messages";
import * as s from "@/lib/server/store";
import { hear } from "@/lib/server/wa-receive";
import { DAILY_LIMIT, wa } from "@/lib/server/wa-state";

LINK_PACE.pause = () => 0;
const NOON = Date.UTC(2027, 0, 4, 6, 30);
let sent: [string, string][] = [];
beforeEach(() => {
  for (const t of ["wa_seen", "wa_stop", "messages", "tickets", "actions", "projects", "leads", "settings", "log"]) db().exec(`DELETE FROM ${t}`);
  sent = [];
  wa.state.status = "online";
  wa.send = async (phone, text) => void sent.push([phone, text]);
});
let n = 0;
const say = (text: string, phone = "919845012345", more = {}) => hear({ id: `m${++n}`, phone, name: "Ravi", text, at: Date.now(), ...more });
const shop = () => s.addLead("t", { source: "audit", business: "Shop", person: "Ravi", contact: "098450 12345" });
const write = (i: number, to = "9845012345") => run("INSERT INTO messages (id, key, ref, to_contact, name, subject, body, brief, link, created_at) VALUES (?, ?, 'r', ?, 'Ravi', 's', 'Hello', 'b', 'https://x.in/c/1', ?)", `i${i}`, `k${i}`, to, NOON);

test("a stranger's message is not kept unless HQ asked for new enquiries", () => {
  assert.equal(say("How much is billing software?"), "ignored");
  assert.equal(count("SELECT (SELECT COUNT(*) FROM leads) + (SELECT COUNT(*) FROM wa_seen) + (SELECT COUNT(*) FROM log) AS n"), 0);
  setSetting("wa-new-leads", "1");
  assert.equal(say("How much is billing software?"), "lead");
  const lead = get<s.Lead & { contact_key: string }>("SELECT * FROM leads")!;
  assert.deepEqual([lead.source, lead.notes, lead.contact_key], ["whatsapp", "How much is billing software?", "9845012345"]);
});

test("a client's message becomes one question, thanks do not, and a repeat is dropped", () => {
  shop();
  assert.equal(say("Ok thanks 🙏"), "noted");
  assert.equal(say("👍"), "noted");
  assert.equal(say("When is the demo?", undefined, { id: "same" }), "question");
  assert.equal(say("When is the demo?", undefined, { id: "same" }), "ignored");
  assert.equal(say("Morning is better for us"), "question");
  assert.deepEqual(all("SELECT question FROM tickets"), [{ question: "When is the demo?\nMorning is better for us" }]);
  assert.equal(say("old", undefined, { at: Date.now() - 2 * 86_400_000 }), "ignored");
});

test("sends a few at a time, never above the daily limit, and never at night", async () => {
  for (let i = 0; i < DAILY_LIMIT + 10; i++) write(i);
  await deliver(true, Date.UTC(2027, 0, 4, 20));
  assert.equal(sent.length, 0);
  await deliver(true, NOON);
  assert.equal(sent.length, LINK_PACE.perRound);
  assert.deepEqual(sent[0], ["919845012345", "Hello\n\nhttps://x.in/c/1"]);
  run("UPDATE messages SET created_at = ?", Date.now());
  // Whatever the clock says, count what left in the last day.
  const day = Date.now() - ((Date.now() + 5.5 * 3_600_000) % 86_400_000) + 12 * 3_600_000;
  for (let i = 0; i < 20; i++) await deliver(true, day);
  assert.equal(count("SELECT COUNT(*) AS n FROM messages WHERE channel = 'WhatsApp, linked'"), DAILY_LIMIT);
});

test("STOP is respected until they write again", async () => {
  shop();
  assert.equal(say("STOP"), "stopped");
  write(1);
  await deliver(true, NOON);
  assert.equal(sent.length, 0);
  assert.match(get<{ error: string }>("SELECT error FROM messages")!.error, /asked us to stop/);
  say("Please send me the quote again");
  write(2);
  await deliver(true, NOON);
  assert.equal(sent.length, 1);
});

test("without a linked phone messages wait", async () => {
  wa.state.status = "offline";
  write(1);
  await deliver(true, NOON);
  assert.equal(get<{ status: string }>("SELECT status FROM messages")!.status, "waiting");
});

test("a made-up client's number is never written to", async () => {
  write(1, "0000000001");
  write(2, "9800000001");
  run("INSERT INTO users (id, role, name, email, password, status, created_at) VALUES ('d', 'hq', 'D', 'founder@demo.test', 'x', 'active', 0)");
  await deliver(true, NOON);
  run("DELETE FROM users");
  assert.equal(sent.length, 0);
  assert.equal(count("SELECT COUNT(*) AS n FROM messages WHERE status = 'failed'"), 2);
});
