import { createHmac, timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { runAgents } from "@/lib/server/agents";
import { settle } from "@/lib/server/billing";

/** Razorpay calls this when a client pays. Its signature proves the message is real. */
export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return new Response("Not set up", { status: 503 });
  const raw = await request.text();
  const expected = createHmac("sha256", secret).update(raw).digest();
  const given = Buffer.from(request.headers.get("x-razorpay-signature") ?? "", "hex");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return new Response("Wrong signature", { status: 401 });

  const event = JSON.parse(raw);
  const link = event.payload?.payment_link?.entity;
  if (event.event === "payment_link.paid" && link) {
    settle(link);
    after(runAgents);
  }
  return new Response("ok");
}
