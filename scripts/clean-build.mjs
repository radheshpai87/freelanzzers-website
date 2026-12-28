/** The server bundle goes into a Docker image. Local accounts and secrets must never be part of it. */
import { readdirSync, rmSync } from "node:fs";

const out = ".next/standalone";
for (const name of readdirSync(out)) if (name === "data" || name.startsWith(".env")) {
  rmSync(`${out}/${name}`, { recursive: true });
  console.log(`Removed ${name} from the server bundle`);
}
