import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { DAY } from "@/lib/rules";
import { count, dataDir, get, log, Problem, run, tx } from "./db";
import { mailOn } from "./messages";
import { emailUser, id, type Role, type User } from "./store";
import { portalUrl, publicUrl } from "@/lib/site";

const derive = promisify(scrypt) as (password: string, salt: Buffer, size: number) => Promise<Buffer>;
const COOKIE = "fz_session";
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function hashPassword(password: string) {
  if (password.length < 10) throw new Problem("Use at least 10 characters for the password.");
  if (password.length > 200) throw new Problem("That password is too long.");
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt, 64)).toString("hex")}`;
}
/** Accounts made with Google or GitHub have no password until they set one. */
export const NO_PASSWORD = "none";
async function matches(password: string, stored: string) {
  const [salt, key] = stored.split(":");
  const expected = Buffer.from(key, "hex");
  return timingSafeEqual(expected, await derive(password.slice(0, 200), Buffer.from(salt, "hex"), 64));
}

/* Slows down guessing. Kept in memory, which is enough for one server. */
const tries = new Map<string, { count: number; until: number }>();
export function limit(key: string, max: number, minutes: number) {
  const now = Date.now();
  if (tries.size > 5000) for (const [k, v] of tries) if (v.until < now) tries.delete(k);
  const entry = tries.get(key);
  if (!entry || entry.until < now) return void tries.set(key, { count: 1, until: now + minutes * 60_000 });
  if (++entry.count > max) throw new Problem("Too many tries. Please wait a few minutes.");
}
export const address = async () => {
  const h = await headers();
  // Anyone can send this header, so it only counts when Cloudflare really is in front.
  return (process.env.BEHIND_CLOUDFLARE === "1" && h.get("cf-connecting-ip")) || h.get("x-forwarded-for")?.split(",").pop()?.trim() || "direct";
};

export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  run("DELETE FROM sessions WHERE expires_at < ?", Date.now());
  run("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)", digest(token), userId, Date.now() + 14 * DAY);
  const h = await headers();
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 14 * 86400,
    secure: h.get("x-forwarded-proto") === "https" || Boolean(process.env.NEXT_PUBLIC_ROOT_DOMAIN),
  });
}

export async function currentUser(role: Role) {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  return get<User>("SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ? AND u.role = ?", digest(token), Date.now(), role) ?? null;
}

/** "" on scout.freelanzzers.in, "/scout" when the portal is opened as a path. */
export const portalBase = async (role: Role) => ((await headers()).get("x-portal") === role ? "" : `/${role}`);

export async function requireUser(role: Role) {
  return (await currentUser(role)) ?? redirect(`${await portalBase(role)}/sign-in`);
}
export async function requireActive(role: Role) {
  const user = await requireUser(role);
  if (user.status !== "active") throw new Problem("Your account has to be approved first.");
  return user;
}

let decoy: Promise<string> | undefined;
export async function signIn(role: Role, email: string, password: string) {
  limit(`ip:${await address()}`, 30, 15);
  limit(`in:${role}:${email.toLowerCase()}`, 8, 15);
  const user = get<User>("SELECT * FROM users WHERE email = ? AND role = ?", email, role);
  // Do the same work for unknown emails, so timing does not reveal who has an account.
  const ok = await matches(password, user && user.password !== NO_PASSWORD ? user.password : (await (decoy ??= hashPassword(randomBytes(16).toString("hex")))));
  if (!user || !ok || user.password === NO_PASSWORD) throw new Problem("That email and password do not match.");
  if (user.status === "paused" || user.status === "declined") throw new Problem("This account is not active. Please contact FreeLanZZers.");
  await startSession(user.id);
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) run("DELETE FROM sessions WHERE token = ?", digest(token));
  jar.delete(COOKIE);
}

export interface SignUp { name: string; email: string; phone: string; city: string; password: string; skills?: string[]; link?: string; about?: string }

export async function signUp(role: Role, input: SignUp, status: User["status"] = "pending") {
  limit(`up:${await address()}`, 6, 60);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) throw new Problem("Enter a valid email address.");
  const password = await hashPassword(input.password);
  const userId = id();
  tx(() => {
    if (get("SELECT 1 FROM users WHERE email = ?", input.email)) throw new Problem("That email already has an account. Sign in, or use another email.");
    if (role === "hq" && count("SELECT COUNT(*) AS n FROM users WHERE role = 'hq'")) throw new Problem("HQ is already set up.");
    run(
      "INSERT INTO users (id, role, name, email, phone, city, password, status, skills, link, about, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      userId, role, input.name, input.email, input.phone, input.city, password, status, JSON.stringify(input.skills ?? []), input.link ?? "", input.about ?? "", Date.now(),
    );
    log(input.name, `Joined as ${role}`);
  });
  await startSession(userId);
  return userId;
}

/** Invites another founder or manager to HQ. They set their own password with a one-time link. */
export async function inviteHq(who: string, name: string, email: string) {
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Problem("Enter a name and a valid email.");
  if (get("SELECT 1 FROM users WHERE email = ?", email)) throw new Problem("That email already has an account.");
  const password = await hashPassword(randomBytes(24).toString("hex"));
  const userId = id();
  run("INSERT INTO users (id, role, name, email, password, status, created_at) VALUES (?, 'hq', ?, ?, ?, 'active', ?)", userId, name, email, password, Date.now());
  log(who, `Invited ${name} to HQ`);
  return resetToken(who, userId);
}

/** Emails a password link. Says nothing about whether the account exists. */
export async function forgot(role: Role, email: string) {
  if (!mailOn()) throw new Problem("Ask HQ for a new password link.");
  limit(`forgot-ip:${await address()}`, 10, 60);
  limit(`forgot:${role}:${email.toLowerCase()}`, 3, 60);
  const user = get<User>("SELECT * FROM users WHERE email = ? AND role = ? AND status IN ('active','pending')", email, role);
  if (!user) return;
  const { token } = resetToken(user.name, user.id);
  const path = portalUrl(role, `/password?token=${token}`);
  emailUser(user, `reset:${id()}`, "Your new password link", "Use this link to set a new password. It works once, for 24 hours. If you did not ask for it, you can ignore this email.", path.startsWith("http") ? path : publicUrl(path));
}

/* Password links. HQ can also make one and send it by hand. */
export function resetToken(who: string, userId: string) {
  const user = get<User>("SELECT * FROM users WHERE id = ?", userId);
  if (!user) throw new Problem("That person could not be found.");
  const token = randomBytes(32).toString("base64url");
  run("DELETE FROM resets WHERE user_id = ? OR expires_at < ?", userId, Date.now());
  run("INSERT INTO resets (token, user_id, expires_at) VALUES (?, ?, ?)", digest(token), userId, Date.now() + DAY);
  log(who, `Made a password link for ${user.name}`);
  return { token, role: user.role };
}
export async function usePasswordLink(role: Role, token: string, password: string) {
  limit(`reset:${await address()}`, 10, 15);
  const hashed = await hashPassword(password);
  const userId = tx(() => {
    const row = get<{ user_id: string }>("SELECT r.user_id FROM resets r JOIN users u ON u.id = r.user_id WHERE r.token = ? AND r.expires_at > ? AND u.role = ?", digest(token), Date.now(), role);
    if (!row) throw new Problem("This link has expired. Ask for a new one.");
    run("UPDATE users SET password = ? WHERE id = ?", hashed, row.user_id);
    run("DELETE FROM resets WHERE user_id = ?", row.user_id);
    run("DELETE FROM sessions WHERE user_id = ?", row.user_id);
    return row.user_id;
  });
  await startSession(userId);
}

/* First visit to HQ needs a code that only someone on the server can read. */
export const hqReady = () => count("SELECT COUNT(*) AS n FROM users WHERE role = 'hq'") > 0;
export function setupCode() {
  if (process.env.HQ_SETUP_CODE) return process.env.HQ_SETUP_CODE;
  const file = join(dataDir(), "setup-code.txt");
  if (!existsSync(file)) {
    writeFileSync(file, randomBytes(9).toString("base64url"), { mode: 0o600 });
    console.log(`[hq] First-time setup code saved in ${file}`);
  }
  return readFileSync(file, "utf8").trim();
}
export function checkSetupCode(code: string) {
  const a = createHash("sha256").update(code.trim()).digest();
  const b = createHash("sha256").update(setupCode()).digest();
  if (!timingSafeEqual(a, b)) throw new Problem("That setup code is not right.");
}
