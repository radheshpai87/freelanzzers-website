import { randomUUID } from "node:crypto";
import nodemailer, { type Transporter } from "nodemailer";
import { DAY } from "@/lib/rules";
import { all, run } from "./db";
import { askedToStop, DAILY_LIMIT, linkOnline, sentByLink, wa } from "./wa-state";

/**
 * Everything we send to people goes through this list first. When email or WhatsApp is connected it is delivered
 * from here. When it is not, the message waits in HQ's inbox for someone to send with one tap.
 */
export interface Message {
  id: string; key: string; ref: string; to_contact: string; name: string; subject: string; body: string; brief: string; link: string; internal: number;
  status: "waiting" | "sending" | "sent" | "failed" | "dropped"; channel: string; error: string; tries: number; created_at: number; sent_at: number | null;
}
export interface NewMessage {
  /** The same key is never sent twice. */
  key: string;
  /** The lead or bill it is about, so it can be dropped once that is settled. */
  ref: string;
  to: string; name: string; subject: string; body: string;
  /** One line for WhatsApp, which only allows short approved templates. */
  brief: string;
  link: string;
  /** For our own people: scouts, developers and founders. */
  internal?: boolean;
  /** Our own people, but HQ should see it: it waits in the inbox when email is off. */
  show?: boolean;
}

export const mailOn = () => Boolean(process.env.SMTP_URL && process.env.MAIL_FROM);
export const whatsappOn = () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID && process.env.WHATSAPP_TEMPLATE);

export function queue(m: NewMessage, now = Date.now()) {
  return run(
    "INSERT OR IGNORE INTO messages (id, key, ref, to_contact, name, subject, body, brief, link, internal, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    randomUUID(), m.key, m.ref, m.to, m.name, m.subject, m.body, m.brief, m.link, m.internal ? (m.show ? 2 : 1) : 0, now,
  );
}
export const dropMessages = (ref: string) => run("UPDATE messages SET status = 'dropped' WHERE ref = ? AND status IN ('waiting','failed')", ref);
export const messageText = (m: Pick<Message, "body" | "link">) => [m.body, m.link].filter(Boolean).join("\n\n");
export const waitingMessages = () => all<Message>("SELECT * FROM messages WHERE status IN ('waiting','failed') AND internal != 1 ORDER BY created_at DESC LIMIT 100");
export const sentMessages = () => all<Message>("SELECT * FROM messages WHERE status = 'sent' AND internal != 1 ORDER BY sent_at DESC LIMIT 30");

/** 9845012345, 098450 12345 and +91 98450 12345 all become 919845012345. */
export function fullPhone(contact: string) {
  const digits = contact.replace(/\D/g, "").replace(/^0+/, "");
  return digits.length === 10 ? `91${digits}` : digits;
}
/** Numbers that cannot be a client: too short, or from the made-up company, which used real-looking ones at first. */
const notReal = (contact: string) => {
  const phone = fullPhone(contact);
  return phone.length < 11 || phone.length > 15 || (/^91(9800000\d{3}|981000000\d)$/.test(phone) && Boolean(all("SELECT 1 FROM users WHERE email LIKE '%@demo.test' LIMIT 1").length));
};
/** A link that opens the message ready to send. A person still presses send. */
export const byHand = (m: Pick<Message, "to_contact" | "subject" | "body" | "link">) =>
  m.to_contact.includes("@")
    ? `mailto:${encodeURIComponent(m.to_contact)}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(messageText(m))}`
    : `https://wa.me/${fullPhone(m.to_contact)}?text=${encodeURIComponent(messageText(m))}`;

const safe = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** The same words as the plain text, in our colours. Tables and inline styles, because that is what mail programs read. */
export function mailHtml(m: Pick<Message, "subject" | "body" | "link">) {
  const paragraphs = m.body.split(/\n{2,}/).map((p) => `<p style="margin:0 0 18px;font-size:16px;line-height:1.6">${safe(p).replace(/\n/g, "<br>")}</p>`).join("");
  const button = /^https?:\/\//.test(m.link) ? `<p style="margin:28px 0 0"><a href="${safe(m.link)}" style="display:inline-block;background:#17334a;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:14px 26px;border-radius:999px">Open FreeLanZZers</a></p><p style="margin:16px 0 0;font-size:12px;color:#4a6577;word-break:break-all">${safe(m.link)}</p>` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${safe(m.subject)}</title></head><body style="margin:0;background:#dfe9ec;font-family:'Segoe UI',Helvetica,Arial,sans-serif;color:#17334a"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="background:#6fa3b8;border-radius:22px 22px 0 0;padding:22px 32px;font-size:19px;font-weight:700;color:#17334a">FreeLanZZers</td></tr><tr><td style="background:#ffffff;padding:34px 32px 38px;border-radius:0 0 22px 22px"><h1 style="margin:0 0 22px;font-size:25px;line-height:1.2;font-weight:600">${safe(m.subject)}</h1>${paragraphs}${button}</td></tr><tr><td style="padding:20px 32px;font-size:12px;color:#4a6577">FreeLanZZers, Mangaluru and Kannur</td></tr></table></td></tr></table></body></html>`;
}

let mailer: Transporter | undefined;
async function email(m: Message) {
  mailer ??= nodemailer.createTransport(process.env.SMTP_URL!);
  await mailer.sendMail({ from: process.env.MAIL_FROM, to: { name: m.name, address: m.to_contact }, subject: m.subject.replace(/[\r\n]+/g, " "), text: messageText(m), html: mailHtml(m) });
}
async function whatsapp(m: Message) {
  const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();
  const response = await fetch(`https://graph.facebook.com/${process.env.WHATSAPP_VERSION || "v27.0"}/${process.env.WHATSAPP_PHONE_ID}/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` },
    body: JSON.stringify({
      messaging_product: "whatsapp", recipient_type: "individual", to: fullPhone(m.to_contact), type: "template",
      template: {
        name: process.env.WHATSAPP_TEMPLATE, language: { code: process.env.WHATSAPP_LANGUAGE || "en" },
        components: [{ type: "body", parameters: [m.name || "there", m.brief, m.link].map((s) => ({ type: "text", text: oneLine(s) })) }],
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`WhatsApp answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
}

/** From the phone linked in HQ. The pauses are uneven on purpose: a burst of messages gets a number blocked. */
export const LINK_PACE = { perRound: 5, pause: () => 3000 + Math.random() * 4000 };
async function linked(m: Message) {
  await wa.send!(fullPhone(m.to_contact), messageText(m));
}

const hourInIndia = (now: number) => new Date(now + 5.5 * 3_600_000).getUTCHours();

/** Sends what is waiting. Clients only hear from us between 9 and 8 in the evening. */
export async function deliver(clientsToo: boolean, now = Date.now()) {
  // Stopped halfway, so nobody knows whether it went out. A person decides, rather than sending it twice.
  run("UPDATE messages SET status = 'failed', error = 'We cannot tell whether this was sent. Check before you send it again.' WHERE status = 'sending' AND sent_at < ?", now - 600_000);
  const daytime = hourInIndia(now) >= 9 && hourInIndia(now) < 20;
  // Old messages stay for a person, so connecting an account later does not send a pile of stale ones.
  const list = all<Message>("SELECT * FROM messages WHERE status = 'waiting' AND created_at > ? ORDER BY created_at LIMIT 50", now - 3 * DAY);
  let byLink = 0;
  const left = DAILY_LIMIT - sentByLink(now);
  for (const m of list) {
    if (!m.internal && !(clientsToo && daytime)) continue;
    const send = m.to_contact.includes("@") ? (mailOn() ? email : null) : whatsappOn() ? whatsapp : linkOnline() && byLink < Math.min(LINK_PACE.perRound, left) ? linked : null;
    if (!send) continue;
    if (send !== email && notReal(m.to_contact)) {
      run("UPDATE messages SET status = 'failed', error = 'Not sent: this is not a real phone number.' WHERE id = ?", m.id);
      continue;
    }
    if (send !== email && askedToStop(fullPhone(m.to_contact).slice(-10))) {
      run("UPDATE messages SET status = 'failed', error = 'They asked us to stop WhatsApp messages. Call them instead.' WHERE id = ?", m.id);
      continue;
    }
    if (send === linked && byLink++) await new Promise((done) => setTimeout(done, LINK_PACE.pause()));
    if (!run("UPDATE messages SET status = 'sending', sent_at = ?, tries = tries + 1 WHERE id = ? AND status = 'waiting'", now, m.id)) continue;
    try {
      await send(m);
      run("UPDATE messages SET status = 'sent', channel = ?, sent_at = ?, error = '' WHERE id = ?", send === email ? "Email" : send === linked ? "WhatsApp, linked" : "WhatsApp", Date.now(), m.id);
    } catch (error) {
      const text = error instanceof Error ? error.message : "Unknown error";
      console.error("[messages]", text);
      run("UPDATE messages SET status = ?, error = ? WHERE id = ?", m.tries + 1 >= 4 ? "failed" : "waiting", text.slice(0, 300), m.id);
    }
  }
}

/* Mail that HQ writes ------------------------------------------------------- */
export interface Mailing { batch: string; subject: string; body: string; total: number; sent: number; failed: number; created_at: number }
export const mailings = () => all<Mailing>(`SELECT substr(key, 6, 36) AS batch, MIN(subject) AS subject, MIN(body) AS body, COUNT(*) AS total, SUM(status = 'sent') AS sent, SUM(status = 'failed') AS failed, MIN(created_at) AS created_at
  FROM messages WHERE key LIKE 'mail:%' GROUP BY batch ORDER BY created_at DESC LIMIT 40`);
