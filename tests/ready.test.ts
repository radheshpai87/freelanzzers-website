import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";

const dir = mkdtempSync(join(tmpdir(), "fz-test-"));
process.env.DATA_DIR = dir;
for (const k of ["SMTP_URL", "WHATSAPP_TOKEN", "RAZORPAY_KEY_ID"]) delete process.env[k];
after(() => rmSync(dir, { recursive: true, force: true }));

import { fullBackup } from "@/lib/server/backup";
import { run, setSetting } from "@/lib/server/db";
import { readiness } from "@/lib/server/ready";

const ok = (name: RegExp) => readiness().find((c) => name.test(c.name))!.ok;

test("a downloaded backup can be opened again, and leaves the WhatsApp login out", async () => {
  setSetting("company-upi", "shop@bank");
  for (const d of ["resumes", "wa-login"]) { mkdirSync(join(dir, d)); writeFileSync(join(dir, d, "x"), d); }
  const out = join(dir, "out");
  mkdirSync(out);
  writeFileSync(join(out, "a.tar.gz"), await fullBackup());
  const names = execFileSync("tar", ["-tzf", join(out, "a.tar.gz")], { encoding: "utf8" });
  assert.doesNotMatch(names, /wa-login/);
  execFileSync("tar", ["-xzf", join(out, "a.tar.gz"), "-C", out]);
  assert.equal(readFileSync(join(out, "resumes", "x"), "utf8"), "resumes");
  const copy = new DatabaseSync(join(out, "freelanzzers.db"), { readOnly: true });
  assert.deepEqual({ ...copy.prepare("SELECT value FROM settings WHERE key = 'company-upi'").get() }, { value: "shop@bank" });
  copy.close();
});

test("the list follows what is really set", () => {
  assert.equal(ok(/pay us/), true);
  setSetting("company-upi", "");
  assert.equal(ok(/pay us/), false);
  assert.equal(ok(/somewhere else/), false);
  setSetting("backup-downloaded", String(Date.now()));
  assert.equal(ok(/somewhere else/), true);
  assert.equal(ok(/demo people/), true);
  run("INSERT INTO users (id, role, name, email, password, status, created_at) VALUES ('d', 'hq', 'D', 'founder@demo.test', 'x', 'active', 0)");
  assert.equal(ok(/demo people/), false);
});
