import { currentUser } from "@/lib/server/auth";
import { readResume } from "@/lib/server/files";
import { findUser } from "@/lib/server/store";

/** Only HQ and the person it belongs to. Everyone else gets the same answer as for a file that does not exist. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const hq = await currentUser("hq");
  const allowed = hq?.status === "active" || (await currentUser("dev"))?.id === id;
  const owner = allowed ? findUser(id) : undefined;
  const file = owner?.resume ? readResume(owner.id) : null;
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file), {
    headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${owner!.resume.replace(/"/g, "")}"`, "cache-control": "private, no-store", "content-security-policy": "sandbox", "x-content-type-options": "nosniff" },
  });
}
