import { count, get, run, setting } from "./db";

/**
 * What the rest of the app may know about the linked WhatsApp number. The connection itself is in wa-link.ts.
 * Linking works like WhatsApp Web. It is free but not an official WhatsApp product, so it sends slowly and only to people who know us.
 */
export interface WaState { status: "off" | "connecting" | "scan" | "online" | "offline"; qr: string; code: string; phone: string; error: string }
interface Shared { state: WaState; send: ((phone: string, text: string) => Promise<void>) | null }
const g = globalThis as unknown as { __wa?: Shared };
export const wa = (g.__wa ??= { state: { status: "off", qr: "", code: "", phone: "", error: "" }, send: null });

export const linkWanted = () => setting("wa-link", "") === "1";
export const linkOnline = () => wa.state.status === "online" && Boolean(wa.send);
/** New numbers look like spam when they send a lot, so this starts low. */
export const DAILY_LIMIT = 40;
export const sentByLink = (now = Date.now()) => count("SELECT COUNT(*) AS n FROM messages WHERE channel = 'WhatsApp, linked' AND sent_at > ?", now - 86_400_000);

export const askedToStop = (key: string) => Boolean(get("SELECT 1 FROM wa_stop WHERE contact_key = ?", key));
export const stopFor = (key: string) => run("INSERT OR IGNORE INTO wa_stop (contact_key, at) VALUES (?, ?)", key, Date.now());
export const startFor = (key: string) => run("DELETE FROM wa_stop WHERE contact_key = ?", key);
