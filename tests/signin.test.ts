import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

process.env.DATA_DIR = ":memory:";
delete process.env.ANTHROPIC_API_KEY;

import { pendingActions, runAgents, setMode } from "@/lib/server/agents";
import { all, db, get, run } from "@/lib/server/db";
import { readResume, saveResume } from "@/lib/server/files";
import { guessSkills, saveProfile, type GithubProfile } from "@/lib/server/github";
import { mailHtml, waitingMessages } from "@/lib/server/messages";
import { settle } from "@/lib/server/oauth";
import * as s from "@/lib/server/store";

const who = (subject: string, email: string, login = "x") => ({ subject, email, login, name: "New Person" });
beforeEach(() => { for (const t of ["identities", "github", "messages", "actions", "notices", "users", "settings", "log"]) db().exec(`DELETE FROM ${t}`); });

test("a first sign-in makes an unfinished account, and the next one finds it", () => {
  const user = settle("github", who("1", "a@x.in"), "dev", null);
  assert.deepEqual([user.status, user.applied, user.role], ["pending", 0, "dev"]);
  assert.equal(settle("github", who("1", "changed@x.in"), "dev", null).id, user.id);
  assert.throws(() => s.setUserStatus("t", user.id, "active"), /not finished/);
});

test("the same email is joined only when it was confirmed, never across roles or into a closed account", () => {
  const user = settle("google", who("g", "a@x.in"), "dev", null);
  assert.equal(settle("github", who("h", "A@x.in"), "dev", null).id, user.id);
  assert.throws(() => settle("google", who("z", "a@x.in"), "scout", null), /role/);
  run("INSERT INTO users (id, role, name, email, password, status, created_at) VALUES ('p', 'scout', 'P', 'p@x.in', 'x', 'active', 0)");
  assert.throws(() => settle("google", who("y", "p@x.in"), "scout", null), /taken/);
  assert.throws(() => settle("google", who("y", ""), "scout", null), /email/);
  run("UPDATE users SET status = 'paused' WHERE id = ?", user.id);
  assert.throws(() => settle("google", who("g", "a@x.in"), "dev", null), /inactive/);
});

test("an account can be connected once, to one person", () => {
  const [a, b] = [settle("google", who("1", "a@x.in"), "dev", null), settle("google", who("2", "b@x.in"), "dev", null)];
  settle("github", who("9", "z@x.in", "octo"), "dev", a);
  assert.ok(s.hasGithub(a.id));
  assert.equal(s.findUser(a.id)!.link, "https://github.com/octo");
  assert.throws(() => settle("github", who("9", "z@x.in"), "dev", b), /used/);
});

test("HQ sees a developer only once they applied, approval sends a mail, and declining deletes their files", async () => {
  setMode("t", "posts", "off");
  const user = settle("github", who("1", "a@x.in"), "dev", null);
  saveProfile(user.id, { login: "octo", total: 4, contributions: 90, merged: 2, languages: [{ name: "Python", percent: 100 }], repos: [] } as unknown as GithubProfile);
  await runAgents();
  assert.equal(pendingActions().length, 0);
  run("UPDATE users SET applied = 1, phone = '9845012345', resume = ? WHERE id = ?", await saveResume(user.id, new File(["%PDF-1.4 hi"], "../../my cv.pdf")), user.id);
  assert.equal(s.findUser(user.id)!.resume, "....my cv.pdf");
  await runAgents();
  assert.match(pendingActions()[0].reason, /octo: 4 public projects/);
  s.setUserStatus("t", user.id, "active");
  assert.match(waitingMessages()[0].subject, /You are in/);
  s.setUserStatus("t", user.id, "declined");
  assert.equal(readResume(user.id), null);
  assert.equal(get("SELECT 1 FROM github"), undefined);
  assert.equal(all("SELECT 1 FROM messages").length, 1);
});

test("only a real PDF of a sensible size is taken", async () => {
  const id = s.id();
  await assert.rejects(saveResume(id, new File(["<html>"], "cv.pdf", { type: "application/pdf" })), /as a PDF/);
  await assert.rejects(saveResume(id, new File([new Uint8Array(5 * 1024 * 1024)], "cv.pdf")), /over 4 MB/);
  await assert.rejects(saveResume("../../etc/passwd", new File(["%PDF-1"], "cv.pdf")), /could not be found/);
});

test("mail cannot carry someone else's code", () => {
  const html = mailHtml({ subject: "<b>Hi</b>", body: "One\n\n<script>x</script>", link: 'javascript:alert(1)' });
  assert.ok(!/<script|<b>Hi|javascript:/.test(html));
  assert.ok(mailHtml({ subject: "a", body: "b", link: "https://x.in/a?b=1&c=2" }).includes("b=1&#38;c=2"));
});

test("skills are guessed from real use", () => {
  const p = { languages: [{ name: "TypeScript", percent: 90 }], repos: [{ name: "shop", about: "Next.js store on Postgres", readme: "", topics: [], fork: false }] } as unknown as GithubProfile;
  assert.deepEqual(guessSkills(p), ["React", "Next.js", "Database"]);
  assert.deepEqual(guessSkills(null), []);
});
