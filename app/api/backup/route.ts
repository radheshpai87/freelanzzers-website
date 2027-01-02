import { currentUser } from "@/lib/server/auth";
import { fullBackup } from "@/lib/server/backup";
import { log, setSetting } from "@/lib/server/db";

/** HQ only. Everyone else gets the same answer as for a page that does not exist. */
export async function GET(request: Request) {
  const hq = await currentUser("hq");
  // Another website must not be able to start this.
  if (hq?.status !== "active" || request.headers.get("sec-fetch-site") === "cross-site") return new Response("Not found", { status: 404 });
  const file = await fullBackup();
  setSetting("backup-downloaded", String(Date.now()));
  log(hq.name, "Downloaded a full backup");
  return new Response(new Uint8Array(file), {
    headers: { "content-type": "application/gzip", "content-disposition": `attachment; filename="freelanzzers-${new Date().toISOString().slice(0, 10)}.tar.gz"`, "cache-control": "private, no-store", "x-content-type-options": "nosniff" },
  });
}
