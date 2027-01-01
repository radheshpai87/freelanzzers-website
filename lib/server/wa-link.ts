import { rm } from "node:fs/promises";
import { join } from "node:path";
import makeWASocket, { Browsers, DisconnectReason, fetchLatestBaileysVersion, getContentType, isJidBot, isLidUser, isPnUser, jidDecode, jidNormalizedUser, makeCacheableSignalKeyStore, normalizeMessageContent, useMultiFileAuthState as loadLogin, type WAMessage, type WASocket } from "@whiskeysockets/baileys";
import pino from "pino";
import { dataDir, log, setSetting } from "./db";
import { hear } from "./wa-receive";
import { linkWanted, wa, type WaState } from "./wa-state";

/** The only file that talks to Baileys. The official WhatsApp API is in messages.ts and takes over once its keys are set. */
const quiet = pino({ level: "silent" });
const folder = () => join(/* turbopackIgnore: true */ dataDir(), "wa-login");
const number = (jid?: string | null) => (jid ? (jidDecode(jid)?.user ?? "") : "");
const set = (s: Partial<WaState>) => Object.assign(wa.state, s);

interface Live { sock: WASocket | null; tries: number; timer?: NodeJS.Timeout }
const g = globalThis as unknown as { __waLive?: Live };
const live = (g.__waLive ??= { sock: null, tries: 0 });

function drop() {
  clearTimeout(live.timer);
  const old = live.sock;
  live.sock = null;
  wa.send = null;
  old?.end(undefined);
}
function again(ms: number) {
  clearTimeout(live.timer);
  live.timer = setTimeout(() => void connect().catch((e) => { set({ status: "offline", error: (e as Error).message }); again(30_000); }), ms);
  live.timer.unref();
}
async function forget(error: string) {
  drop();
  await rm(folder(), { recursive: true, force: true });
  set({ status: "connecting", qr: "", code: "", phone: "", error });
  if (linkWanted()) again(500);
}

async function connect() {
  if (!linkWanted()) return;
  drop();
  const { state, saveCreds } = await loadLogin(folder());
  // WhatsApp refuses an old version, so ask for the current one. Without an answer the built-in one is used.
  const latest = await Promise.race([fetchLatestBaileysVersion().catch(() => null), new Promise<null>((done) => setTimeout(() => done(null), 6000))]);
  set({ status: "connecting", qr: "", code: "" });
  const sock = makeWASocket({
    ...(latest?.isLatest ? { version: latest.version } : {}), auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, quiet) }, logger: quiet, browser: Browsers.appropriate("Chrome"),
    markOnlineOnConnect: false, syncFullHistory: false, shouldSyncHistoryMessage: () => false,
    // People only: no groups, status posts or channels.
    shouldIgnoreJid: (jid) => !(isPnUser(jid) || isLidUser(jid)) || Boolean(isJidBot(jid)),
  });
  live.sock = sock;
  sock.ev.on("creds.update", saveCreds);
  sock.ev.on("connection.update", (u) => {
    if (sock !== live.sock) return;
    if (u.qr) set({ status: "scan", qr: u.qr });
    if (u.connection === "open") {
      live.tries = 0;
      set({ status: "online", qr: "", code: "", phone: number(sock.user?.id), error: "" });
      wa.send = (phone, text) => send(sock, phone, text);
      log("WhatsApp", "Connected");
    }
    if (u.connection === "close") {
      wa.send = null;
      const code = (u.lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
      if (code === DisconnectReason.loggedOut) return void forget("This number was logged out. Scan again to link it.");
      if (code === DisconnectReason.connectionReplaced) return set({ status: "offline", qr: "", error: "Another copy of HQ took over this login. Close it, then press Reconnect." });
      if (code === DisconnectReason.restartRequired) return again(0); // normal right after scanning
      live.tries++;
      set({ status: "connecting", qr: "", error: live.tries > 2 ? `Cannot reach WhatsApp (${code ?? "no code"}). Trying again.` : "" });
      again(Math.min(60_000, 2000 * 2 ** Math.min(live.tries - 1, 5)));
    }
  });
  sock.ev.on("messages.upsert", ({ messages }) => {
    for (const m of messages) void incoming(sock, m).catch((e) => console.error("[whatsapp]", (e as Error).message));
  });
}

async function send(sock: WASocket, phone: string, text: string) {
  const found = (await sock.onWhatsApp(phone))?.[0];
  if (!found?.exists) throw new Error("This number is not on WhatsApp.");
  await sock.sendMessage(found.jid, { text });
}

async function incoming(sock: WASocket, m: WAMessage) {
  const from = m.key.remoteJid;
  if (!from || m.key.fromMe || !m.message || !(isPnUser(from) || isLidUser(from)) || isJidBot(from)) return;
  const content = normalizeMessageContent(m.message), type = content && getContentType(content);
  const text = content?.conversation || content?.extendedTextMessage?.text || content?.imageMessage?.caption || (type === "imageMessage" || type === "audioMessage" || type === "documentMessage" || type === "videoMessage" ? `[Sent ${type.replace("Message", "")} on WhatsApp. Open the phone to see it.]` : "");
  if (!text || !m.key.id) return;
  // WhatsApp sometimes names a chat by a private number, so look for the real one.
  const names = [from, m.key.remoteJidAlt].filter(Boolean).map((j) => jidNormalizedUser(j!));
  const lid = names.find((j) => isLidUser(j));
  const real = names.find((j) => isPnUser(j)) ?? (lid ? await sock.signalRepository.lidMapping.getPNForLID(lid).catch(() => null) : null);
  if (!real) return;
  const heard = hear({ id: m.key.id, phone: number(real), name: m.pushName ?? "", text, at: Number(m.messageTimestamp ?? 0) * 1000 || Date.now() });
  if (heard === "question" || heard === "lead") {
    const { runAgents } = await import("./agents");
    // A short pause, because people often send one thought in three messages.
    setTimeout(() => void runAgents().catch((e) => console.error("[agents]", e)), 20_000).unref();
  }
}

/* What HQ can do ----------------------------------------------------------- */

/** Called when the server starts. Does nothing unless a number was linked before. */
export const resumeLink = () => { if (linkWanted() && !live.sock) again(0); };
export async function turnOn() {
  setSetting("wa-link", "1");
  live.tries = 0;
  set({ status: "connecting", error: "" });
  again(0);
}
export async function turnOff() {
  setSetting("wa-link", "");
  await live.sock?.logout().catch(() => {});
  await forget("");
  set({ status: "off" });
}
/** A code to type in WhatsApp, for when HQ is open on the same phone. */
export async function pairWith(phone: string) {
  if (!live.sock || live.sock.authState.creds.registered) return;
  set({ code: await live.sock.requestPairingCode(phone), error: "" });
}
