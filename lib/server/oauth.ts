import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { address, currentUser, limit, NO_PASSWORD, startSession } from "./auth";
import { get, log, Problem, run, tx } from "./db";
import { readProfile, saveProfile } from "./github";
import { id, type User } from "./store";

export type Provider = "google" | "github";
type Member = "scout" | "dev";

const COOKIE = "fz_signin";
/** Lets the tests stand in for Google and GitHub. Ignored once a real domain is set. */
const fake = () => (process.env.NEXT_PUBLIC_ROOT_DOMAIN ? "" : process.env.OAUTH_TEST_URL ?? "");
const PLACES = {
  google: { ask: "https://accounts.google.com/o/oauth2/v2/auth", token: "https://oauth2.googleapis.com/token", api: "https://openidconnect.googleapis.com", scope: "openid email profile" },
  // Public details only. We never ask for access to anyone's code.
  github: { ask: "https://github.com/login/oauth/authorize", token: "https://github.com/login/oauth/access_token", api: "https://api.github.com", scope: "read:user user:email" },
};
const place = (p: Provider) => (fake() ? { ...PLACES[p], ask: `${fake()}/${p}/ask`, token: `${fake()}/${p}/token`, api: `${fake()}/${p}` } : PLACES[p]);
const keys = (p: Provider) => (p === "google" ? [process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET] : [process.env.GITHUB_CLIENT_ID, process.env.GITHUB_CLIENT_SECRET]);
export const providerOn = (p: Provider) => keys(p).every(Boolean);

/** Why someone came back without being signed in. The page shows the words, so nothing from the address is ever printed. */
export const REASONS: Record<string, string> = {
  off: "That way of signing in is not set up yet.",
  busy: "Too many tries. Please wait a few minutes.",
  cancelled: "You did not finish signing in. Nothing was changed.",
  expired: "That took too long. Please try again.",
  failed: "We could not reach them just now. Please try again.",
  email: "That account has no confirmed email address. Confirm it there first, then come back.",
  taken: "You already have an account with this email. Sign in with your password, then connect it under Profile.",
  role: "This email already belongs to another kind of FreeLanZZers account. Use a different one here.",
  inactive: "This account is not active. Please contact FreeLanZZers.",
  used: "That account is already connected to someone else here.",
};
class Stop extends Error {}

/** The address the visitor sees, and whether the portal is a subdomain or a path. */
async function where(role: Member) {
  const h = await headers();
  const host = (h.get("host") ?? "").toLowerCase();
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN;
  if (root) return { origin: `https://${role}.${root}`, base: "" };
  if (!/^[a-z0-9.-]+(:\d+)?$/.test(host)) throw new Stop("failed");
  return { origin: `${h.get("x-forwarded-proto") === "https" ? "https" : "http"}://${host}`, base: host.startsWith(`${role}.`) ? "" : `/${role}` };
}
const secure = async () => (await headers()).get("x-forwarded-proto") === "https" || Boolean(process.env.NEXT_PUBLIC_ROOT_DOMAIN);
const back = async (role: Member, path: string) => { const { origin, base } = await where(role); return `${origin}${base}${path}`; };
const reason = (error: unknown) => {
  if (error instanceof Stop) return error.message;
  if (error instanceof Problem) return "busy";
  console.error("[sign-in]", error instanceof Error ? error.message : error);
  return "failed";
};

/** Someone who is signed in never sees the sign-in page, so they are told where they were. */
async function problemPage(role: Member) {
  const me = await currentUser(role);
  return !me ? "/sign-in" : me.applied ? "/profile" : "/welcome";
}

/** Sends someone to Google or GitHub. */
export async function begin(provider: Provider, role: Member) {
  try {
    limit(`oauth:${await address()}`, 40, 15);
    if (!providerOn(provider)) throw new Stop("off");
    const state = randomBytes(24).toString("base64url");
    const verifier = randomBytes(48).toString("base64url");
    (await cookies()).set(COOKIE, [provider, role, state, verifier].join("|"), { httpOnly: true, sameSite: "lax", secure: await secure(), path: "/api/auth", maxAge: 600 });
    const url = new URL(place(provider).ask);
    url.search = new URLSearchParams({
      client_id: keys(provider)[0]!, redirect_uri: `${(await where(role)).origin}/api/auth/${provider}/callback`, response_type: "code", scope: place(provider).scope, state,
      code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", ...(provider === "google" ? { prompt: "select_account" } : {}),
    }).toString();
    return url.toString();
  } catch (error) {
    return back(role, `${await problemPage(role)}?problem=${reason(error)}`);
  }
}

interface Person { subject: string; login: string; name: string; email: string }
async function read(url: string, token: string) {
  const response = await fetch(url, { headers: { authorization: `Bearer ${token}`, accept: "application/json", "user-agent": "review-bot" }, signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new Error(`Sign-in details: ${response.status}`);
  return response.json();
}
async function person(provider: Provider, token: string): Promise<Person> {
  const { api } = place(provider);
  if (provider === "google") {
    const me = await read(`${api}/v1/userinfo`, token);
    return { subject: String(me.sub ?? ""), login: String(me.email ?? ""), name: String(me.name ?? ""), email: me.email_verified === true ? String(me.email) : "" };
  }
  const [me, emails] = await Promise.all([read(`${api}/user`, token), read(`${api}/user/emails`, token)]);
  const email = (emails as { email: string; primary: boolean; verified: boolean }[]).find((e) => e.primary && e.verified)?.email ?? "";
  return { subject: String(me.id ?? ""), login: String(me.login ?? ""), name: String(me.name || me.login || ""), email };
}

const connect = (provider: Provider, who: Person, userId: string) => {
  run("DELETE FROM identities WHERE provider = ? AND user_id = ?", provider, userId);
  run("INSERT INTO identities (provider, subject, user_id, login, created_at) VALUES (?, ?, ?, ?, ?)", provider, who.subject, userId, who.login, Date.now());
  if (provider === "github") run("UPDATE users SET link = ? WHERE id = ?", `https://github.com/${who.login}`, userId);
};

/**
 * Finds or makes the account behind a Google or GitHub login. An account with the same email is only joined
 * when that email was confirmed before. Otherwise someone could sign up with your address and wait for you.
 */
export function settle(provider: Provider, who: Person, role: Member, me: User | null): User {
  if (!who.subject) throw new Stop("failed");
  return tx(() => {
    const known = get<User>("SELECT u.* FROM identities i JOIN users u ON u.id = i.user_id WHERE i.provider = ? AND i.subject = ?", provider, who.subject);
    if (me) {
      if (known && known.id !== me.id) throw new Stop("used");
      connect(provider, who, me.id);
      log(me.name, `Connected ${provider === "github" ? "GitHub" : "Google"} (${who.login})`);
      return me;
    }
    if (!known && !who.email) throw new Stop("email");
    const found = known ?? get<User>("SELECT * FROM users WHERE email = ?", who.email);
    if (found) {
      if (found.role !== role) throw new Stop("role");
      if (found.status === "paused" || found.status === "declined") throw new Stop("inactive");
      if (!known && !found.email_ok) throw new Stop("taken");
      connect(provider, who, found.id);
      return found;
    }
    const userId = id();
    run("INSERT INTO users (id, role, name, email, password, status, applied, email_ok, created_at) VALUES (?, ?, ?, ?, ?, 'pending', 0, 1, ?)", userId, role, who.name.slice(0, 80), who.email, NO_PASSWORD, Date.now());
    connect(provider, who, userId);
    log(who.name, `Started joining as ${role} with ${provider === "github" ? "GitHub" : "Google"}`);
    return get<User>("SELECT * FROM users WHERE id = ?", userId)!;
  });
}

/** They are back from Google or GitHub. Returns where to go next. */
export async function finish(provider: Provider, query: URLSearchParams) {
  const jar = await cookies();
  const [askedProvider, askedRole, state, verifier] = (jar.get(COOKIE)?.value ?? "").split("|");
  const role: Member = askedRole === "dev" ? "dev" : "scout";
  jar.set(COOKIE, "", { path: "/api/auth", maxAge: 0 });
  try {
    limit(`oauth:${await address()}`, 40, 15);
    const given = Buffer.from(query.get("state") ?? "");
    if (!state || askedProvider !== provider || given.length !== state.length || !timingSafeEqual(given, Buffer.from(state))) throw new Stop("expired");
    const code = query.get("code");
    if (!code) throw new Stop("cancelled");
    const [client_id, client_secret] = keys(provider) as string[];
    const response = await fetch(place(provider).token, {
      method: "POST", headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(12_000),
      body: new URLSearchParams({ client_id, client_secret, code, code_verifier: verifier, grant_type: "authorization_code", redirect_uri: `${(await where(role)).origin}/api/auth/${provider}/callback` }),
    });
    const token = (await response.json().catch(() => null))?.access_token;
    if (!response.ok || typeof token !== "string") throw new Error(`Sign-in code refused: ${response.status}`);

    const me = await currentUser(role);
    const user = settle(provider, await person(provider, token), role, me);
    if (!me) await startSession(user.id);
    if (provider === "github" && role === "dev") {
      // The account is worth more than the project list, so a slow GitHub does not stop anyone.
      await readProfile(token, place("github").api).then((profile) => saveProfile(user.id, profile)).catch((e) => console.error("[github]", e.message));
    }
    return back(role, user.applied ? (me ? "/profile" : "/") : "/welcome");
  } catch (error) {
    return back(role, `${await problemPage(role)}?problem=${reason(error)}`);
  }
}
