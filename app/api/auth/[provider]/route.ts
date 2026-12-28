import { begin } from "@/lib/server/oauth";

export async function GET(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const role = new URL(request.url).searchParams.get("role");
  if ((provider !== "google" && provider !== "github") || (role !== "scout" && role !== "dev")) return new Response("Not found", { status: 404 });
  return new Response(null, { status: 302, headers: { location: await begin(provider, role), "cache-control": "no-store" } });
}
