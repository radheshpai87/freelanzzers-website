import { execFile } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { dataDir, db } from "./db";

const KEEP = 14;
const NAME = /^freelanzzers-\d{4}-\d\d-\d\d\.db$/;
const folder = () => join(dataDir(), "backups");
export const backups = () => (existsSync(folder()) ? readdirSync(folder()).filter((f) => NAME.test(f)).sort() : []);

/** One full copy a day, next to the database. Copy the folder to another machine as well: this one can break. */
export function backUp(now = Date.now()) {
  if (process.env.DATA_DIR === ":memory:") return;
  const file = join(folder(), `freelanzzers-${new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10)}.db`);
  if (existsSync(file)) return;
  mkdirSync(folder(), { recursive: true, mode: 0o700 });
  db().prepare("VACUUM INTO ?").run(file);
  chmodSync(file, 0o600);
  for (const old of backups().slice(0, -KEEP)) rmSync(join(folder(), old));
}

/** Everything needed to start again on another server: the database as it is now and the resumes. The WhatsApp login is left out, because whoever has it can use the number. */
export async function fullBackup() {
  const work = mkdtempSync(join(tmpdir(), "fz-backup-"));
  try {
    db().prepare("VACUUM INTO ?").run(join(work, "freelanzzers.db"));
    const from = ["-C", work, "freelanzzers.db"];
    if (existsSync(join(dataDir(), "resumes"))) from.push("-C", dataDir(), "resumes");
    await promisify(execFile)("tar", ["-czf", join(work, "all.tar.gz"), ...from]);
    return await readFile(join(work, "all.tar.gz"));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
