import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dataDir, Problem } from "./db";

/** Resumes are private. They sit next to the database, never in the public folder, and only HQ and their owner can open them. */
const folder = () => join(dataDir() === ":memory:" ? "/tmp" : dataDir(), "resumes");
const path = (userId: string) => {
  if (!/^[0-9a-f-]{36}$/.test(userId)) throw new Problem("That file could not be found.");
  return join(folder(), `${userId}.pdf`);
};
export const RESUME_LIMIT = 4 * 1024 * 1024;

/** Saves a PDF and returns the name to show. */
export async function saveResume(userId: string, file: File) {
  if (file.size > RESUME_LIMIT) throw new Problem("That file is over 4 MB. Please choose a smaller one.");
  const data = Buffer.from(await file.arrayBuffer());
  // The name and type a browser sends can be anything, so look at the file itself.
  if (data.subarray(0, 5).toString("latin1") !== "%PDF-") throw new Problem("Please upload your resume as a PDF.");
  mkdirSync(folder(), { recursive: true, mode: 0o700 });
  writeFileSync(path(userId), data, { mode: 0o600 });
  return file.name.replace(/[^\w .()-]/g, "").trim().slice(0, 80) || "resume.pdf";
}
export function readResume(userId: string) {
  try { return readFileSync(path(userId)); } catch { return null; }
}
export const removeResume = (userId: string) => rmSync(path(userId), { force: true });
