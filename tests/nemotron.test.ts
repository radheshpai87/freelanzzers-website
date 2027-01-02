import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";

process.env.DATA_DIR = ":memory:";
for (const k of ["GROQ_API_KEY", "GEMINI_API_KEY", "ANTHROPIC_API_KEY"]) delete process.env[k];

import { run, setSetting } from "@/lib/server/db";
import { aiServices, hasAi, object, think } from "@/lib/server/think";

test("Nemotron works among made-up people, and with real ones only after HQ turns it on", async () => {
  let asked = 0;
  const server = createServer((_, res) => { asked++; res.end(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] })); });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  Object.assign(process.env, { NVIDIA_API_KEY: "k", NVIDIA_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}` });
  const ask = () => think("t", {}, object({ ok: { type: "boolean" } }));
  const add = (id: string, email: string) => run("INSERT INTO users (id, role, name, email, password, status, created_at) VALUES (?, 'hq', 'D', ?, 'x', 'active', 0)", id, email);
  assert.equal(await ask(), null);
  add("a", "founder@demo.test");
  assert.deepEqual(await ask(), { ok: true });
  add("b", "someone@example.com");
  assert.equal(await ask(), null);
  assert.equal(hasAi(), false);
  assert.equal(aiServices().find((s) => s.key === "nemotron")!.on, false);
  assert.equal(asked, 1);
  setSetting("nemotron", "1");
  assert.deepEqual(await ask(), { ok: true });
  assert.equal(hasAi(), true);
  setSetting("nemotron", "");
  assert.equal(await ask(), null);
  server.close();
});
