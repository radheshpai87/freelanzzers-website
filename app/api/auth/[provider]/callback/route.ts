import { finish } from "@/lib/server/oauth";

export async function GET(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (provider !== "google" && provider !== "github") return new Response("Not found", { status: 404 });
  return new Response(null, { status: 302, headers: { location: await finish(provider, new URL(request.url).searchParams), "cache-control": "no-store" } });
}
